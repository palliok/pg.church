<?php

namespace Tests\Feature\Console;

use App\Models\Announcement;
use App\Models\Event;
use App\Models\PushSubscription;
use App\Models\Setting;
use App\Models\User;
use App\Services\Push\WebPush;
use Database\Seeders\SettingSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\Support\PushBrowser;
use Tests\TestCase;

class PushNotificationsTest extends TestCase
{
    use RefreshDatabase;

    private string $publicKey;

    /** @var array<string, PushBrowser> браузеры по адресу подписки */
    private array $browsers = [];

    /** @var array<string, int> ответ push-сервиса по адресу подписки, если не 201 */
    private array $statuses = [];

    protected function setUp(): void
    {
        parent::setUp();

        $keys = WebPush::generateKeys();
        $this->publicKey = $keys['publicKey'];
        config([
            'church.push.public_key' => $keys['publicKey'],
            'church.push.private_key' => $keys['privateKey'],
            'church.push.subject' => 'https://pg.church',
        ]);

        Http::fake(fn (Request $request) => Http::response(null, $this->statuses[$request->url()] ?? 201));
    }

    public function test_announcement_is_sent_once_to_subscribers_of_announcements(): void
    {
        $this->travelTo('2026-11-30 12:00');
        $this->subscribe('https://fcm.googleapis.com/fcm/send/reader', ['announcements'], 'en');
        $this->subscribe('https://fcm.googleapis.com/fcm/send/viewer', ['live']);

        $announcement = Announcement::query()->create([
            'title' => 'Сбор на ремонт',
            'body' => "Собираем\n\nдо пятницы.",
            'send_push' => true,
            'published_at' => '2026-11-30 11:00',
        ]);
        Announcement::query()->create(['title' => 'Без уведомления', 'published_at' => '2026-11-30 11:00']);

        $this->artisan('push:send')->assertSuccessful();
        $this->artisan('push:send')->assertSuccessful();

        Http::assertSentCount(1);
        $request = Http::recorded()[0][0];
        $this->assertSame('https://fcm.googleapis.com/fcm/send/reader', $request->url());
        $this->assertSame('aes128gcm', $request->header('Content-Encoding')[0]);
        $this->assertSame((string) (3 * 24 * 3600), $request->header('TTL')[0]);
        $this->assertSame('https://fcm.googleapis.com', PushBrowser::vapidClaims($request->header('Authorization')[0], $this->publicKey)['aud'] ?? null);
        $this->assertSame([
            'type' => 'announcement',
            'title' => 'Сбор на ремонт',
            'body' => 'Собираем до пятницы.',
            'path' => '/announcements?a='.$announcement->id,
            'tag' => 'announcement-'.$announcement->id,
            'lang' => 'en',
        ], $this->message($request));
        $this->assertNotNull($announcement->fresh()->push_sent_at);
    }

    public function test_announcement_waits_for_its_publication(): void
    {
        $this->travelTo('2026-11-30 12:00');
        $this->subscribe('https://fcm.googleapis.com/fcm/send/reader', ['announcements']);
        Announcement::query()->create(['title' => 'Завтра', 'send_push' => true, 'published_at' => '2026-12-01 09:00']);
        Announcement::query()->create(['title' => 'Черновик', 'send_push' => true, 'is_published' => false, 'published_at' => '2026-11-30 11:00']);

        $this->artisan('push:send');
        Http::assertNothingSent();

        $this->travelTo('2026-12-01 09:00');
        $this->artisan('push:send');

        Http::assertSentCount(1);
        $this->assertSame('Завтра', $this->message(Http::recorded()[0][0])['title']);
    }

    public function test_event_reminder_is_sent_at_chosen_time(): void
    {
        $this->subscribe('https://updates.push.services.mozilla.com/wpush/v2/events', ['events']);
        $this->subscribe('https://fcm.googleapis.com/fcm/send/viewer', ['live', 'announcements']);
        $event = Event::query()->create([
            'title' => 'Молодёжная встреча', 'starts_at' => '2026-12-04 19:00', 'place' => 'Малый зал', 'push_reminders' => [['minutes' => 60]],
        ]);
        Event::query()->create(['title' => 'Без напоминания', 'starts_at' => '2026-12-04 19:00']);
        Event::query()->create(['title' => 'Скрытое', 'starts_at' => '2026-12-04 19:00', 'push_reminders' => [['minutes' => 60]], 'is_published' => false]);

        $this->travelTo('2026-12-04 17:59');
        $this->artisan('push:send');
        Http::assertNothingSent();

        $this->travelTo('2026-12-04 18:00');
        $this->artisan('push:send');
        $this->artisan('push:send');

        Http::assertSentCount(1);
        $request = Http::recorded()[0][0];
        $this->assertSame('3600', $request->header('TTL')[0]);
        $this->assertSame([
            'type' => 'event',
            'title' => 'Молодёжная встреча',
            'startsAt' => '2026-12-04T19:00:00+03:00',
            'allDay' => false,
            'place' => 'Малый зал',
            'path' => '/schedule/'.$event->id,
            'tag' => 'event-'.$event->id,
            'lang' => 'ru',
        ], $this->message($request));
    }

    public function test_moved_event_is_reminded_again_and_started_one_is_not(): void
    {
        $this->subscribe('https://fcm.googleapis.com/fcm/send/events', ['events']);
        $event = Event::query()->create(['title' => 'Собрание', 'starts_at' => '2026-12-04 19:00', 'push_reminders' => [['days' => 1, 'time' => '19:00']]]);

        $this->travelTo('2026-12-03 19:00');
        $this->artisan('push:send');
        Http::assertSentCount(1);

        $event->fresh()->update(['starts_at' => '2026-12-05 19:00']);
        $this->travelTo('2026-12-04 19:00');
        $this->artisan('push:send');
        Http::assertSentCount(2);

        // Напоминание «за 3 часа» о событии, заведённом уже после начала, не уходит.
        Event::query()->create(['title' => 'Опоздали', 'starts_at' => '2026-12-04 18:00', 'push_reminders' => [['minutes' => 180]]]);
        $this->artisan('push:send');
        Http::assertSentCount(2);
    }

    public function test_all_day_event_is_reminded_in_the_morning(): void
    {
        $this->subscribe('https://fcm.googleapis.com/fcm/send/events', ['events']);
        Event::query()->create(['title' => 'Субботник', 'starts_at' => '2026-12-05 00:00', 'all_day' => true, 'push_reminders' => [['minutes' => 60]]]);

        $this->travelTo('2026-12-05 08:59');
        $this->artisan('push:send');
        Http::assertNothingSent();

        $this->travelTo('2026-12-05 09:00');
        $this->artisan('push:send');
        Http::assertSentCount(1);
    }

    public function test_event_is_reminded_at_each_chosen_time_once(): void
    {
        $this->subscribe('https://fcm.googleapis.com/fcm/send/events', ['events']);
        Event::query()->create(['title' => 'Собрание', 'starts_at' => '2026-12-04 19:00', 'push_reminders' => [
            ['days' => 1, 'time' => '19:00'], ['minutes' => 90], ['minutes' => 60], ['days' => 0, 'time' => '18:00'],
        ]]);

        $sent = [];
        foreach (['2026-12-03 18:59', '2026-12-03 19:00', '2026-12-03 19:01', '2026-12-04 17:30', '2026-12-04 18:00', '2026-12-04 18:01'] as $time) {
            $this->travelTo($time);
            $this->artisan('push:send');
            $sent[$time] = count(Http::recorded());
        }

        // «За час» и «в день события в 18:00» совпали — одно уведомление.
        $this->assertSame([
            '2026-12-03 18:59' => 0, '2026-12-03 19:00' => 1, '2026-12-03 19:01' => 1,
            '2026-12-04 17:30' => 2, '2026-12-04 18:00' => 3, '2026-12-04 18:01' => 3,
        ], $sent);
    }

    public function test_overdue_reminder_is_sent_only_shortly_after_its_time(): void
    {
        $this->subscribe('https://fcm.googleapis.com/fcm/send/events', ['events']);

        // Событие завели днём: утреннее напоминание давно прошло и не уходит.
        $this->travelTo('2026-12-04 12:00');
        Event::query()->create(['title' => 'Собрание', 'starts_at' => '2026-12-04 19:00', 'push_reminders' => [
            ['days' => 0, 'time' => '09:00'], ['minutes' => 60],
        ]]);
        $this->artisan('push:send');
        Http::assertNothingSent();

        // Планировщик простоял 20 минут — напоминание «за час» всё равно уходит.
        $this->travelTo('2026-12-04 18:20');
        $this->artisan('push:send');
        Http::assertSentCount(1);
    }

    public function test_announcement_is_sent_again_at_chosen_times_while_visible(): void
    {
        $this->travelTo('2026-11-30 12:00');
        $this->subscribe('https://fcm.googleapis.com/fcm/send/reader', ['announcements']);
        Announcement::query()->create([
            'title' => 'Сбор на ремонт', 'send_push' => true, 'published_at' => '2026-11-30 11:00',
            'push_times' => ['2026-12-02 09:00', '2026-12-01 19:00'],
        ]);
        Announcement::query()->create([
            'title' => 'Только вечером', 'published_at' => '2026-11-30 11:00', 'visible_until' => '2026-12-01',
            'push_times' => ['2026-12-01 19:00', '2026-12-02 09:00'],
        ]);

        $titles = [];
        foreach (['2026-11-30 12:00', '2026-12-01 18:59', '2026-12-01 19:00', '2026-12-01 19:01', '2026-12-02 09:00'] as $time) {
            $this->travelTo($time);
            $this->artisan('push:send');
            $titles[$time] = Http::recorded()->map(fn (array $pair) => $this->message($pair[0])['title'])->all();
        }

        $this->assertSame([
            '2026-11-30 12:00' => ['Сбор на ремонт'],
            '2026-12-01 18:59' => ['Сбор на ремонт'],
            '2026-12-01 19:00' => ['Сбор на ремонт', 'Сбор на ремонт', 'Только вечером'],
            '2026-12-01 19:01' => ['Сбор на ремонт', 'Сбор на ремонт', 'Только вечером'],
            // «Только вечером» уже снято с сайта — о нём больше не напоминают.
            '2026-12-02 09:00' => ['Сбор на ремонт', 'Сбор на ремонт', 'Только вечером', 'Сбор на ремонт'],
        ], $titles);
    }

    public function test_subscriptions_unknown_to_push_service_are_deleted(): void
    {
        $this->statuses = [
            'https://fcm.googleapis.com/fcm/send/gone' => 410,
            'https://fcm.googleapis.com/fcm/send/busy' => 503,
        ];
        $this->travelTo('2026-11-30 12:00');
        foreach (['gone', 'busy', 'ok'] as $name) {
            $this->subscribe('https://fcm.googleapis.com/fcm/send/'.$name, ['announcements']);
        }
        Announcement::query()->create(['title' => 'Важно', 'send_push' => true, 'published_at' => '2026-11-30 11:00']);

        $this->artisan('push:send')->expectsOutputToContain('«Важно»: 1')->assertSuccessful();

        $this->assertEqualsCanonicalizing(
            ['https://fcm.googleapis.com/fcm/send/busy', 'https://fcm.googleapis.com/fcm/send/ok'],
            PushSubscription::query()->pluck('endpoint')->all(),
        );
    }

    public function test_live_is_sent_when_first_stream_link_appears(): void
    {
        $this->seed(SettingSeeder::class);
        config(['church.stream_token' => 'bot-token']);
        $this->subscribe('https://fcm.googleapis.com/fcm/send/viewer', ['live']);
        $this->subscribe('https://fcm.googleapis.com/fcm/send/reader', ['announcements']);

        $this->withToken('bot-token')->postJson('/api/v1/stream', ['url' => 'https://www.youtube.com/watch?v=one'])->assertOk();
        // Вторая площадка к уже идущему эфиру — не новый эфир.
        $this->withToken('bot-token')->postJson('/api/v1/stream', ['url' => 'https://rutube.ru/live/video/r/'])->assertOk();

        Http::assertSentCount(1);
        $request = Http::recorded()[0][0];
        $this->assertSame('https://fcm.googleapis.com/fcm/send/viewer', $request->url());
        $this->assertSame([
            'type' => 'live',
            'body' => 'Идёт воскресное богослужение — присоединяйся онлайн',
            'path' => '/',
            'tag' => 'live',
            'lang' => 'ru',
        ], $this->message($request));

        // Бот снял и сразу снова поставил ссылку — повторного уведомления нет.
        $this->withToken('bot-token')->deleteJson('/api/v1/stream')->assertOk();
        $this->withToken('bot-token')->postJson('/api/v1/stream', ['url' => 'https://www.youtube.com/watch?v=two'])->assertOk();
        Http::assertSentCount(1);
    }

    public function test_live_is_sent_when_staff_adds_stream_link_in_admin(): void
    {
        $this->seed(SettingSeeder::class);
        $this->subscribe('https://fcm.googleapis.com/fcm/send/viewer', ['live']);
        $this->actingAs(User::factory()->create(), backpack_guard_name());
        $links = Setting::query()->where('key', 'stream_links')->sole();

        $this->put("/admin/setting/{$links->id}", ['id' => $links->id, 'value' => 'https://youtu.be/abc'])->assertSessionHasNoErrors();

        Http::assertSentCount(1);
        $this->assertSame('live', $this->message(Http::recorded()[0][0])['type']);
    }

    public function test_staff_sets_notification_times_in_admin(): void
    {
        $this->actingAs(User::factory()->create(), backpack_guard_name());

        $this->get('/admin/announcement/create')->assertOk()->assertSee('Подписаны на объявления: 0');
        $this->get('/admin/event/create')->assertOk()->assertSee('накануне вечером');

        $this->post('/admin/announcement', [
            'title' => 'Сбор на ремонт', 'when_type' => 'none', 'main_choice' => 'none',
            'published_at' => '2026-11-30 10:00', 'is_published' => '1', 'send_push' => '1',
            'push_times' => ['2026-12-02T09:00', '', '2026-12-01T19:00', '2026-12-02T09:00'],
        ])->assertSessionHasNoErrors()->assertRedirect();
        $announcement = Announcement::query()->sole();
        $this->assertTrue($announcement->send_push);
        $this->assertSame(['2026-12-01 19:00', '2026-12-02 09:00'], $announcement->push_times);

        $this->post('/admin/event', [
            'title' => 'Молодёжная встреча', 'starts_at' => '2026-12-04T19:00', 'main_choice' => 'none', 'is_published' => '1',
            'push_reminders' => [
                ['amount' => '', 'unit' => 'day', 'time' => '09:00'],
                ['amount' => '90', 'unit' => 'minutes', 'time' => ''],
                ['amount' => '', 'unit' => 'hours', 'time' => ''],
                ['amount' => '2', 'unit' => 'days', 'time' => '19:00'],
            ],
        ])->assertSessionHasNoErrors()->assertRedirect();
        $event = Event::query()->sole();
        $this->assertSame([['days' => 0, 'time' => '09:00'], ['minutes' => 90], ['days' => 2, 'time' => '19:00']], $event->push_reminders);
        $this->assertSame(
            ['2026-12-04 09:00', '2026-12-04 17:30', '2026-12-02 19:00'],
            array_map(fn ($time) => $time->format('Y-m-d H:i'), $event->pushSchedule()),
        );

        // Сохранённые сроки возвращаются в форму строками.
        $this->get("/admin/event/{$event->id}/edit")->assertOk()
            ->assertSee('{"amount":"","unit":"day","time":"09:00"},{"amount":90,"unit":"minutes","time":""}', false);
    }

    public function test_admin_rejects_notification_times_that_cannot_be_sent(): void
    {
        $this->actingAs(User::factory()->create(), backpack_guard_name());
        $event = fn (array $reminders, bool $allDay = false) => $this->post('/admin/event', [
            'title' => 'Собрание', 'starts_at' => '2026-12-04T19:00', 'all_day' => $allDay ? '1' : '0',
            'main_choice' => 'none', 'push_reminders' => $reminders,
        ]);

        $event([['amount' => '2', 'unit' => 'weeks', 'time' => '']])->assertSessionHasErrors('push_reminders');
        $event([['amount' => '1', 'unit' => 'days', 'time' => '']])->assertSessionHasErrors('push_reminders');
        $event([['amount' => '0', 'unit' => 'hours', 'time' => '']])->assertSessionHasErrors('push_reminders');
        $event([['amount' => '', 'unit' => 'day', 'time' => '20:00']])->assertSessionHasErrors('push_reminders');
        $event(array_fill(0, 6, ['amount' => '1', 'unit' => 'hours', 'time' => '']))->assertSessionHasErrors('push_reminders');
        // У события на весь день времени начала нет: вечером в его день — можно.
        $event([['amount' => '', 'unit' => 'day', 'time' => '20:00']], allDay: true)->assertSessionHasNoErrors();

        $this->post('/admin/announcement', [
            'title' => 'Сбор', 'when_type' => 'none', 'main_choice' => 'none', 'published_at' => '2026-11-30 10:00',
            'push_times' => ['завтра вечером'],
        ])->assertSessionHasErrors('push_times');
    }

    /**
     * @param  list<string>  $topics
     */
    private function subscribe(string $endpoint, array $topics, string $lang = 'ru'): void
    {
        $this->browsers[$endpoint] = new PushBrowser;
        $this->postJson('/api/v1/push/subscriptions', $this->browsers[$endpoint]->subscription($endpoint, $topics, $lang))->assertOk();
    }

    /**
     * @return array<string, mixed>
     */
    private function message(Request $request): array
    {
        return $this->browsers[$request->url()]->decrypt($request->body());
    }
}
