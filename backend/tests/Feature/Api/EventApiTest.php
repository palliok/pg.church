<?php

namespace Tests\Feature\Api;

use App\Models\Contact;
use App\Models\Event;
use App\Models\Minister;
use App\Models\Setting;
use App\Models\Song;
use Database\Seeders\SettingSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class EventApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        // Среда, 14 октября 2026 года.
        Carbon::setTestNow('2026-10-14 15:00:00');
    }

    public function test_links_people_and_main_button_are_returned_in_list_and_detail(): void
    {
        $marina = Contact::query()->create(['name' => 'Марина', 'channels' => [['value' => '+7 911 000-45-67']]]);
        $event = Event::query()->create([
            'title' => 'Ретрит',
            'starts_at' => '2026-10-18 11:00',
            'links' => [
                ['text' => 'Регистрация', 'value' => 'https://example.com/reg'],
                ['text' => 'Программа', 'value' => 'https://example.com/plan'],
            ],
            'main_items' => ['link:0', 'contact:'.$marina->id],
            'main_text' => 'Записаться',
            'notice' => 'Осталось 20 мест',
        ]);
        $event->contacts()->attach($marina);
        Event::query()->create(['title' => 'Без ссылок', 'starts_at' => '2026-10-19 11:00']);

        $this->getJson('/api/v1/events')
            ->assertOk()
            ->assertJsonPath('data.0.links', [
                ['type' => 'link', 'text' => 'Программа', 'value' => 'example.com', 'url' => 'https://example.com/plan'],
            ])
            ->assertJsonPath('data.0.contacts', [])
            ->assertJsonPath('data.0.mainButton.text', 'Записаться')
            ->assertJsonPath('data.0.mainButton.items.*.type', ['link', 'person'])
            ->assertJsonPath('data.0.notice', 'Осталось 20 мест')
            ->assertJsonPath('data.1.links', [])
            ->assertJsonPath('data.1.mainButton', null)
            ->assertJsonPath('data.1.notice', null);

        $this->getJson("/api/v1/events/{$event->id}")->assertOk()->assertJsonPath('data.mainButton.items.1.name', 'Марина');

        // Ссылки стёрли — из кнопки они ушли, человек остался.
        $event->update(['links' => []]);
        $this->assertSame(['contact:'.$marina->id], $event->fresh()->main_items);
    }

    public function test_color_chosen_in_admin_is_returned_and_null_when_automatic(): void
    {
        Event::query()->create(['title' => 'Концерт хора', 'starts_at' => '2026-10-18 18:00', 'color' => 'wine']);
        Event::query()->create(['title' => 'Хор', 'starts_at' => '2026-10-19 19:00']);

        $this->getJson('/api/v1/events')
            ->assertOk()
            ->assertJsonPath('data.0.color', 'wine')
            ->assertJsonPath('data.1.color', null);
    }

    public function test_index_lists_upcoming_published_events_in_chronological_order(): void
    {
        Event::query()->create(['title' => 'Прошедшее', 'starts_at' => '2026-10-13 19:00']);
        Event::query()->create(['title' => 'Черновик', 'starts_at' => '2026-10-16 19:00', 'is_published' => false]);
        Event::query()->create(['title' => 'Богослужение', 'starts_at' => '2026-10-18 11:00', 'place' => 'Главный зал', 'has_stream' => true]);
        Event::query()->create(['title' => 'Сегодня утром', 'starts_at' => '2026-10-14 09:00']);

        $response = $this->getJson('/api/v1/events');

        $response->assertOk()
            ->assertJsonPath('data.*.title', ['Сегодня утром', 'Богослужение'])
            ->assertJsonPath('data.1.startsAt', '2026-10-18T11:00:00+03:00')
            ->assertJsonPath('data.1.year', 2026)
            ->assertJsonPath('data.1.month', 10)
            ->assertJsonPath('data.1.day', 18)
            ->assertJsonPath('data.1.mon', 'ОКТ')
            ->assertJsonPath('data.1.dow', 7)
            ->assertJsonPath('data.1.dowLabel', 'Воскресенье')
            ->assertJsonPath('data.1.timeLabel', '11:00')
            ->assertJsonPath('data.1.when', 'Воскресенье · 11:00 · Главный зал')
            ->assertJsonPath('data.1.live', true)
            ->assertJsonMissingPath('data.1.sermon')
            ->assertJsonMissingPath('data.1.hymns');
    }

    public function test_index_filters_by_date_range_and_limit(): void
    {
        Event::query()->create(['title' => 'Сентябрь', 'starts_at' => '2026-09-06 11:00']);
        Event::query()->create(['title' => 'Октябрь', 'starts_at' => '2026-10-18 11:00']);
        Event::query()->create(['title' => 'Ноябрь', 'starts_at' => '2026-11-01 11:00']);

        $this->getJson('/api/v1/events?from=2026-09-01&to=2026-10-18')
            ->assertOk()
            ->assertJsonPath('data.*.title', ['Сентябрь', 'Октябрь']);

        $this->getJson('/api/v1/events?from=2026-09-01&limit=1')
            ->assertOk()
            ->assertJsonPath('data.*.title', ['Сентябрь']);
    }

    public function test_index_includes_multi_day_events_that_have_not_ended(): void
    {
        Event::query()->create(['title' => 'Закончился вчера', 'starts_at' => '2026-10-10', 'ends_at' => '2026-10-13', 'all_day' => true]);
        Event::query()->create(['title' => 'Лагерь', 'starts_at' => '2026-10-12', 'ends_at' => '2026-10-14', 'all_day' => true]);
        Event::query()->create(['title' => 'Ретрит', 'starts_at' => '2026-09-30 19:00', 'ends_at' => '2026-10-16 15:00']);
        Event::query()->create(['title' => 'Богослужение', 'starts_at' => '2026-10-18 11:00']);

        $this->getJson('/api/v1/events')
            ->assertOk()
            ->assertJsonPath('data.*.title', ['Ретрит', 'Лагерь', 'Богослужение']);

        // Месяц в расписании: событие, начавшееся в прошлом месяце, тоже в нём.
        $this->getJson('/api/v1/events?from=2026-10-01&to=2026-10-31')
            ->assertOk()
            ->assertJsonPath('data.*.title', ['Ретрит', 'Закончился вчера', 'Лагерь', 'Богослужение']);
    }

    public function test_index_validates_filters(): void
    {
        $this->getJson('/api/v1/events?from=вчера')->assertUnprocessable()->assertJsonValidationErrors('from');
        $this->getJson('/api/v1/events?limit=0')->assertUnprocessable()->assertJsonValidationErrors('limit');
    }

    public function test_show_returns_event_with_sermon_and_hymns(): void
    {
        $event = Event::query()->create([
            'title' => 'Богослужение',
            'starts_at' => '2026-10-18 11:00',
            'description' => "Первый абзац.\n\nВторой абзац.",
            'is_main' => true,
        ]);
        $event->sermon()->create([
            'minister_id' => Minister::query()->create(['name' => 'Алексей Синичкин', 'role' => 'Старший пастор'])->id,
            'topic' => 'Надежда',
            'scripture_ref' => 'Римлянам 5:1–5',
            'outline' => "Первый пункт\nВторой пункт\n",
            'duration_minutes' => 42,
        ]);
        $joy = Song::query()->create(['number' => 214, 'title' => 'Радость моя']);
        $joy->variants()->createMany([
            ['letter' => 'а', 'is_default' => true, 'key' => 'E'],
            ['letter' => 'б', 'label' => '3 хор', 'key' => 'D'],
        ]);
        $closer = Song::query()->create(['number' => 88, 'title' => 'Ближе к Тебе']);
        $event->hymns()->attach([
            $joy->variants()->where('letter', 'б')->value('id'),
            $closer->variants()->create(['letter' => 'а', 'is_default' => true, 'key' => 'G'])->id,
        ]);

        $response = $this->getJson("/api/v1/events/{$event->id}");

        $response->assertOk()
            ->assertJsonPath('data.main', true)
            ->assertJsonPath('data.desc', ['Первый абзац.', 'Второй абзац.'])
            ->assertJsonPath('data.sermon.name', 'Алексей Синичкин')
            ->assertJsonPath('data.sermon.initial', 'АС')
            ->assertJsonPath('data.sermon.role', 'Старший пастор')
            ->assertJsonPath('data.sermon.ref', 'Римлянам 5:1–5')
            ->assertJsonPath('data.sermon.outline', [['n' => 1, 'text' => 'Первый пункт'], ['n' => 2, 'text' => 'Второй пункт']])
            ->assertJsonPath('data.sermon.durationLabel', 'Слушать 42 мин')
            ->assertJsonPath('data.hymns.*.num', [88, 214])
            // Тональность и буква — выбранного варианта; буква только у неосновного.
            ->assertJsonPath('data.hymns.*.key', ['G', 'D'])
            ->assertJsonPath('data.hymns.*.variant', [null, 'б'])
            ->assertJsonPath('data.hymnIds', [$closer->id, $joy->id])
            ->assertJsonMissingPath('data.hymns.0.variants');
    }

    public function test_event_without_own_address_falls_back_to_church_address(): void
    {
        $this->seed(SettingSeeder::class);
        Setting::query()->where('key', 'church_address')->update(['value' => 'Большая Озёрная, 27']);

        $own = Event::query()->create(['title' => 'Выезд', 'starts_at' => '2026-10-17 10:00', 'address' => 'Лесная, 1']);
        $default = Event::query()->create(['title' => 'Богослужение', 'starts_at' => '2026-10-18 11:00']);

        $this->getJson("/api/v1/events/{$own->id}")->assertJsonPath('data.addr', 'Лесная, 1');
        $this->getJson("/api/v1/events/{$default->id}")->assertJsonPath('data.addr', 'Большая Озёрная, 27');
        $this->getJson('/api/v1/events')->assertJsonPath('data.*.addr', ['Лесная, 1', 'Большая Озёрная, 27']);
    }

    public function test_show_hides_unpublished_and_unknown_events(): void
    {
        $draft = Event::query()->create(['title' => 'Черновик', 'starts_at' => '2026-10-18 11:00', 'is_published' => false]);

        $this->getJson("/api/v1/events/{$draft->id}")->assertNotFound();
        $this->getJson('/api/v1/events/999999')->assertNotFound();
        $this->getJson('/api/v1/events/e28')->assertNotFound();
        $this->getJson('/api/v1/events/99999999999999999999999')->assertNotFound();
    }

    public function test_sermon_endpoint_returns_sermon_or_404(): void
    {
        $withSermon = Event::query()->create(['title' => 'Богослужение', 'starts_at' => '2026-10-18 11:00']);
        $withSermon->sermon()->create(['topic' => 'Надежда', 'verse' => '«А надежда не постыжает»', 'verse_ref' => 'Римлянам 5:5']);
        $withoutSermon = Event::query()->create(['title' => 'Молитва', 'starts_at' => '2026-10-21 19:00']);

        $this->getJson("/api/v1/events/{$withSermon->id}/sermon")
            ->assertOk()
            ->assertJsonPath('data.topic', 'Надежда')
            ->assertJsonPath('data.verseRef', 'Римлянам 5:5')
            ->assertJsonPath('data.name', null)
            ->assertJsonPath('data.outline', [])
            ->assertJsonPath('data.durationLabel', null);

        $this->getJson("/api/v1/events/{$withoutSermon->id}/sermon")->assertNotFound();
    }
}
