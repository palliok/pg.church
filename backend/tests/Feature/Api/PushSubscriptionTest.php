<?php

namespace Tests\Feature\Api;

use App\Models\PushSubscription;
use App\Services\Push\WebPush;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\PushBrowser;
use Tests\TestCase;

class PushSubscriptionTest extends TestCase
{
    use RefreshDatabase;

    private const string ENDPOINT = 'https://fcm.googleapis.com/fcm/send/abc:def';

    private string $publicKey;

    protected function setUp(): void
    {
        parent::setUp();

        $keys = WebPush::generateKeys();
        $this->publicKey = $keys['publicKey'];
        config(['church.push.public_key' => $keys['publicKey'], 'church.push.private_key' => $keys['privateKey']]);
    }

    public function test_returns_public_key_or_null_when_not_configured(): void
    {
        $this->getJson('/api/v1/push')->assertOk()->assertExactJson(['data' => ['publicKey' => $this->publicKey]]);

        config(['church.push.private_key' => null]);

        $this->getJson('/api/v1/push')->assertOk()->assertExactJson(['data' => ['publicKey' => null]]);
        $this->postJson('/api/v1/push/subscriptions', (new PushBrowser)->subscription(self::ENDPOINT))->assertStatus(503);
    }

    public function test_browser_subscribes_and_changes_topics(): void
    {
        $browser = new PushBrowser;

        $this->postJson('/api/v1/push/subscriptions', $browser->subscription(self::ENDPOINT, ['live', 'events'], 'ky'))
            ->assertOk()
            ->assertExactJson(['data' => ['topics' => ['live', 'events']]]);

        $this->postJson('/api/v1/push/subscriptions', $browser->subscription(self::ENDPOINT, ['announcements']))
            ->assertOk()
            ->assertExactJson(['data' => ['topics' => ['announcements']]]);

        $subscription = PushSubscription::query()->sole();
        $this->assertSame(self::ENDPOINT, $subscription->endpoint);
        $this->assertSame($browser->publicKey, $subscription->public_key);
        $this->assertSame($browser->auth, $subscription->auth_token);
        $this->assertSame('ru', $subscription->lang);
        $this->assertSame(['announcements'], $subscription->topics);
    }

    public function test_browser_unsubscribes(): void
    {
        $this->postJson('/api/v1/push/subscriptions', (new PushBrowser)->subscription(self::ENDPOINT))->assertOk();

        $this->deleteJson('/api/v1/push/subscriptions', ['endpoint' => self::ENDPOINT])
            ->assertOk()
            ->assertExactJson(['data' => null]);

        $this->assertDatabaseCount('push_subscriptions', 0);
    }

    /**
     * @return array<string, array{string}>
     */
    public static function foreignEndpoints(): array
    {
        return [
            'чужой домен' => ['https://example.com/push/1'],
            'домен, похожий на push-сервис' => ['https://fcm.googleapis.com.example.com/push/1'],
            'без https' => ['http://fcm.googleapis.com/fcm/send/1'],
            'другой порт' => ['https://fcm.googleapis.com:8443/fcm/send/1'],
            'адрес внутри сети' => ['https://127.0.0.1/push'],
        ];
    }

    #[DataProvider('foreignEndpoints')]
    public function test_accepts_only_known_push_services(string $endpoint): void
    {
        $this->postJson('/api/v1/push/subscriptions', (new PushBrowser)->subscription($endpoint))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('endpoint');

        $this->assertDatabaseCount('push_subscriptions', 0);
    }

    public function test_accepts_push_services_of_main_browsers(): void
    {
        foreach ([
            'https://fcm.googleapis.com/fcm/send/1',
            'https://updates.push.services.mozilla.com/wpush/v2/1',
            'https://web.push.apple.com/QGk1',
            'https://wns2-par02p.notify.windows.com/w/?token=1',
        ] as $endpoint) {
            $this->postJson('/api/v1/push/subscriptions', (new PushBrowser)->subscription($endpoint))->assertOk();
        }

        $this->assertDatabaseCount('push_subscriptions', 4);
    }

    public function test_rejects_broken_keys_and_unknown_topics(): void
    {
        $subscription = (new PushBrowser)->subscription(self::ENDPOINT);

        $this->postJson('/api/v1/push/subscriptions', [...$subscription, 'keys' => ['p256dh' => 'abc', 'auth' => 'short']])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['keys.p256dh', 'keys.auth']);

        $this->postJson('/api/v1/push/subscriptions', [...$subscription, 'topics' => ['spam']])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('topics.0');

        $this->postJson('/api/v1/push/subscriptions', [...$subscription, 'topics' => []])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('topics');

        $this->assertDatabaseCount('push_subscriptions', 0);
    }
}
