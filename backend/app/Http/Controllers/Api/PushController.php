<?php

namespace App\Http\Controllers\Api;

use App\Enums\PushTopic;
use App\Http\Controllers\Controller;
use App\Models\PushSubscription;
use App\Services\Push\WebPush;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\Rule;

/**
 * Подписка браузера на push-уведомления. Единственный пишущий адрес без ключа: подписывается
 * любой посетитель сайта. Поэтому — throttle на маршруте, адрес подписки только у известных
 * push-сервисов (сервер не станет слать запросы куда попало) и проверка ключей шифрования.
 */
class PushController extends Controller
{
    /**
     * Открытый ключ VAPID для PushManager.subscribe(); null — уведомления на сервере не настроены.
     */
    public function show(): JsonResponse
    {
        return response()->json(['data' => ['publicKey' => WebPush::configured()?->publicKey()]]);
    }

    /**
     * Подписаться или поменять темы: {endpoint, keys: {p256dh, auth}, lang, topics: ["live", …]}.
     */
    public function store(Request $request): JsonResponse
    {
        abort_if(WebPush::configured() === null, 503, 'Уведомления пока не настроены.');

        $data = $request->validate([
            'endpoint' => ['required', 'string', 'max:1000', 'url:https', $this->knownPushService(...)],
            'keys.p256dh' => ['required', 'string', 'max:100', fn (string $attribute, mixed $value, Closure $fail) => WebPush::isValidBrowserKey((string) $value) ? null : $fail('Неверный ключ подписки.')],
            'keys.auth' => ['required', 'string', 'max:50', fn (string $attribute, mixed $value, Closure $fail) => strlen(WebPush::decode((string) $value)) === 16 ? null : $fail('Неверный ключ подписки.')],
            'lang' => ['nullable', Rule::in(['ru', 'en', 'ky'])],
            'topics' => ['required', 'array', 'min:1', 'max:3'],
            'topics.*' => ['required', 'distinct', Rule::enum(PushTopic::class)],
        ]);

        $subscription = PushSubscription::query()->updateOrCreate(['endpoint' => $data['endpoint']], [
            'public_key' => $data['keys']['p256dh'],
            'auth_token' => $data['keys']['auth'],
            'lang' => $data['lang'] ?? 'ru',
            'topics' => array_values($data['topics']),
        ]);

        return response()->json(['data' => ['topics' => $subscription->topics]]);
    }

    /**
     * Отписаться: {endpoint}.
     */
    public function destroy(Request $request): JsonResponse
    {
        $endpoint = $request->validate(['endpoint' => ['required', 'string', 'max:1000']])['endpoint'];

        PushSubscription::query()->where('endpoint', $endpoint)->delete();

        return response()->json(['data' => null]);
    }

    /**
     * Адрес подписки — у push-сервиса из church.push.hosts (сам домен или его поддомен).
     */
    private function knownPushService(string $attribute, mixed $value, Closure $fail): void
    {
        $host = strtolower((string) parse_url((string) $value, PHP_URL_HOST));
        $port = parse_url((string) $value, PHP_URL_PORT);

        foreach (config('church.push.hosts') as $allowed) {
            if (($host === $allowed || str_ends_with($host, '.'.$allowed)) && in_array($port, [null, 443], true)) {
                return;
            }
        }

        // Если в логе видно настоящий браузер — его push-сервис можно добавить в PUSH_HOSTS.
        Log::notice('Push: подписка с неизвестного push-сервиса отклонена', ['host' => $host]);
        $fail('Этот браузер не поддерживается.');
    }
}
