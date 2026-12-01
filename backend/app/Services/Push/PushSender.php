<?php

namespace App\Services\Push;

use App\Enums\PushTopic;
use App\Models\Announcement;
use App\Models\Event;
use App\Models\PushSubscription;
use App\Models\Setting;
use Illuminate\Http\Client\Pool;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

/**
 * Рассылка push-уведомлений подписчикам темы. Сообщение — JSON для service worker сайта
 * (frontend/public/sw.js): тип, тексты из базы по-русски и путь страницы без языкового префикса.
 * Заголовки на en/ky и время события по языку подписчика собирает уже service worker.
 */
class PushSender
{
    /** Сколько запросов к push-сервисам идёт одновременно. */
    private const int CONCURRENCY = 50;

    /** Повторное «В эфире» не раньше, чем через столько минут: бот может снять и снова поставить ссылку. */
    private const int LIVE_COOLDOWN = 30;

    /**
     * Началась трансляция.
     */
    public function live(): int
    {
        if (! Cache::add('push:live', true, now()->addMinutes(self::LIVE_COOLDOWN))) {
            return 0;
        }

        $text = Setting::query()->where('key', 'stream_text')->value('value');

        return $this->broadcast(PushTopic::Live, [
            'type' => 'live',
            'body' => $text ?: null,
            'path' => '/',
            'tag' => 'live',
        ], ttl: self::LIVE_COOLDOWN * 60);
    }

    /**
     * Опубликовано объявление. Ведёт на страницу объявлений с ним открытым.
     */
    public function announcement(Announcement $announcement): int
    {
        return $this->broadcast(PushTopic::Announcements, [
            'type' => 'announcement',
            'title' => $announcement->title,
            'body' => $announcement->body ? Str::limit(Str::squish($announcement->body), 180) : null,
            'path' => '/announcements?a='.$announcement->id,
            'tag' => 'announcement-'.$announcement->id,
        ], ttl: 3 * 24 * 3600);
    }

    /**
     * Напоминание о событии. Время начала — по Москве, подпись «сегодня в 19:00» соберёт service worker.
     * Не доставленное до начала события напоминание push-сервис выбросит.
     */
    public function eventReminder(Event $event): int
    {
        $ttl = $event->all_day ? (int) now()->diffInSeconds($event->starts_at->copy()->endOfDay()) : (int) now()->diffInSeconds($event->starts_at);

        return $this->broadcast(PushTopic::Events, [
            'type' => 'event',
            'title' => $event->title,
            'startsAt' => $event->starts_at->toIso8601String(),
            'allDay' => $event->all_day,
            'place' => $event->place,
            'path' => '/schedule/'.$event->id,
            'tag' => 'event-'.$event->id,
        ], ttl: max(60, $ttl));
    }

    /**
     * Отправить сообщение всем, кто выбрал тему. Подписки, которые push-сервис больше не знает (404, 410), удаляются.
     *
     * @param  array<string, mixed>  $message
     * @return int сколько подписчиков push-сервисы приняли
     */
    public function broadcast(PushTopic $topic, array $message, int $ttl): int
    {
        $webPush = WebPush::configured();

        if ($webPush === null) {
            Log::warning('Push-уведомления не отправлены: нет ключей VAPID (php artisan push:keys).');

            return 0;
        }

        $delivered = 0;

        PushSubscription::query()->wantsTopic($topic)->orderBy('id')
            ->chunkById(self::CONCURRENCY, function (Collection $subscriptions) use ($webPush, $message, $ttl, &$delivered) {
                $delivered += $this->sendChunk($webPush, $subscriptions, $message, $ttl);
            });

        Log::info('Push-уведомление разослано', ['type' => $message['type'], 'tag' => $message['tag'] ?? null, 'delivered' => $delivered]);

        return $delivered;
    }

    /**
     * @param  Collection<int, PushSubscription>  $subscriptions
     * @param  array<string, mixed>  $message
     */
    private function sendChunk(WebPush $webPush, Collection $subscriptions, array $message, int $ttl): int
    {
        $requests = [];

        foreach ($subscriptions as $subscription) {
            try {
                $requests[$subscription->id] = [
                    'endpoint' => $subscription->endpoint,
                    'authorization' => $webPush->authorization($subscription->endpoint),
                    'body' => $webPush->encrypt(
                        json_encode([...$message, 'lang' => $subscription->lang], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                        $subscription->public_key,
                        $subscription->auth_token,
                    ),
                ];
            } catch (Throwable $e) {
                // Ключи подписки испорчены — доставить по ней ничего не получится.
                Log::notice('Push: удалена подписка с неверными ключами', ['id' => $subscription->id, 'error' => $e->getMessage()]);
                $subscription->delete();
            }
        }

        if ($requests === []) {
            return 0;
        }

        $responses = Http::pool(fn (Pool $pool) => collect($requests)->map(fn (array $request, int $id) => $pool->as((string) $id)
            ->timeout(15)
            ->withHeaders([
                'Authorization' => $request['authorization'],
                'Content-Encoding' => 'aes128gcm',
                'TTL' => (string) $ttl,
                'Urgency' => 'high',
            ])
            ->withBody($request['body'], 'application/octet-stream')
            ->post($request['endpoint']))->all(), self::CONCURRENCY);

        $delivered = 0;
        $gone = [];

        foreach ($responses as $id => $response) {
            if ($response instanceof Response && $response->successful()) {
                $delivered++;
            } elseif ($response instanceof Response && in_array($response->status(), [404, 410], true)) {
                $gone[] = (int) $id;
            } else {
                Log::notice('Push: push-сервис не принял сообщение', [
                    'id' => $id,
                    'status' => $response instanceof Response ? $response->status() : null,
                    'error' => $response instanceof Throwable ? $response->getMessage() : Str::limit((string) $response?->body(), 200),
                ]);
            }
        }

        if ($gone !== []) {
            PushSubscription::query()->whereKey($gone)->delete();
        }

        return $delivered;
    }
}
