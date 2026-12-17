<?php

namespace App\Console\Commands;

use App\Models\Announcement;
use App\Models\Event;
use App\Services\Push\PushSender;
use App\Support\EventReminder;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

#[Signature('push:send')]
#[Description('Разослать push-уведомления об объявлениях и напоминания о событиях')]
class SendPushNotifications extends Command
{
    /**
     * Срок, прошедший больше стольких минут назад, уже не отправляется: сервер стоял или срок задали задним числом —
     * опоздавшее уведомление пришло бы невпопад.
     */
    private const int GRACE = 30;

    /**
     * Запускается планировщиком каждую минуту. push_sent_at — когда ушло последнее уведомление: сроки не позже него
     * считаются отправленными. Отметка ставится до отправки: если рассылка оборвётся, лучше недослать,
     * чем прислать то же самое второй раз.
     */
    public function handle(PushSender $sender): int
    {
        $now = now();

        foreach ($this->dueAnnouncements($now) as $announcement) {
            Announcement::query()->whereKey($announcement->id)->update(['push_sent_at' => $now]);
            $this->line("Объявление «{$announcement->title}»: ".$sender->announcement($announcement));
        }

        foreach ($this->dueEvents($now) as $event) {
            Event::query()->whereKey($event->id)->update(['push_sent_at' => $now]);
            $this->line("Событие «{$event->title}»: ".$sender->eventReminder($event));
        }

        return self::SUCCESS;
    }

    /**
     * Показанные на сайте объявления, о которых пора уведомить: только что опубликованное (если о нём ещё
     * не уведомляли) или с наставшим моментом из назначенных.
     *
     * @return Collection<int, Announcement>
     */
    private function dueAnnouncements(Carbon $now): Collection
    {
        return Announcement::query()->visible()
            ->where(fn ($query) => $query->where('send_push', true)->whereNull('push_sent_at')->orWhereNotNull('push_times'))
            ->orderBy('published_at')->get()
            ->filter(fn (Announcement $announcement) => ($announcement->send_push && $announcement->push_sent_at === null)
                || $this->isDue($announcement->pushSchedule(), $announcement->push_sent_at, $now));
    }

    /**
     * Опубликованные события с наставшим сроком напоминания, которые ещё не начались.
     *
     * @return Collection<int, Event>
     */
    private function dueEvents(Carbon $now): Collection
    {
        return Event::query()->published()->whereNotNull('push_reminders')
            ->whereBetween('starts_at', [$now->copy()->subDay(), $now->copy()->addDays(EventReminder::MAX_DAYS + 1)])
            ->orderBy('starts_at')->get()
            ->filter(fn (Event $event) => $now->lt($event->pushDeadline()) && $this->isDue($event->pushSchedule(), $event->push_sent_at, $now));
    }

    /**
     * Настал ли срок, о котором ещё не уведомляли: позже последней отправки и не раньше, чем GRACE минут назад.
     * Сроки, совпавшие или настававшие между запусками, уходят одним уведомлением.
     *
     * @param  list<Carbon>  $times
     */
    private function isDue(array $times, ?Carbon $sentAt, Carbon $now): bool
    {
        $after = $now->copy()->subMinutes(self::GRACE);

        if ($sentAt?->gt($after)) {
            $after = $sentAt;
        }

        foreach ($times as $time) {
            if ($time->gt($after) && $time->lte($now)) {
                return true;
            }
        }

        return false;
    }
}
