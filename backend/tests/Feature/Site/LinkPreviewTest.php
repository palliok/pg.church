<?php

namespace Tests\Feature\Site;

use App\Models\Announcement;
use App\Models\Event;
use App\Models\Minister;
use App\Models\Song;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class LinkPreviewTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        // Среда, 14 октября 2026 года.
        Carbon::setTestNow('2026-10-14 15:00:00');
        config(['church.site_url' => 'https://pg.church']);
    }

    public function test_event_preview_shows_date_time_place_and_first_paragraph(): void
    {
        $event = Event::query()->create([
            'title' => 'Рождественский концерт',
            'starts_at' => '2026-10-18 18:00',
            'place' => 'Главный зал',
            'description' => "Поёт хор церкви.\nВход свободный.\n\nПосле концерта — чай.",
        ]);

        $this->get("/site/preview/schedule/{$event->id}")
            ->assertOk()
            ->assertSee('<title>Рождественский концерт — Поклонная гора</title>', false)
            ->assertSee('<meta property="og:title" content="Рождественский концерт">', false)
            ->assertSee('<meta property="og:description" content="Воскресенье, 18 октября · 18:00 · Главный зал. Поёт хор церкви. Вход свободный.">', false)
            ->assertSee('<meta property="og:url" content="https://pg.church/schedule/'.$event->id.'">', false)
            ->assertSee('<meta property="og:image" content="https://pg.church/og-image.jpg">', false);
    }

    public function test_multi_day_event_preview_shows_first_and_last_day(): void
    {
        $camp = Event::query()->create(['title' => 'Лагерь', 'starts_at' => '2026-10-23', 'ends_at' => '2026-10-25', 'all_day' => true]);

        $this->get("/site/preview/schedule/{$camp->id}")
            ->assertOk()
            ->assertSee('<meta property="og:description" content="23 октября — 25 октября">', false);
    }

    public function test_sermon_preview_shows_topic_preacher_and_scripture(): void
    {
        $event = Event::query()->create(['title' => 'Богослужение', 'starts_at' => '2026-10-11 11:00']);
        $event->sermon()->create([
            'topic' => 'Надежда, которая не разочаровывает',
            'minister_id' => Minister::query()->create(['name' => 'Алексей Синичкин'])->id,
            'scripture_ref' => 'Римлянам 5:1–5',
            'intro' => "О том, на чём держится надежда.\n\nВторой абзац.",
        ]);

        $this->get("/site/preview/schedule/{$event->id}/sermon")
            ->assertOk()
            ->assertSee('<meta property="og:title" content="Надежда, которая не разочаровывает">', false)
            ->assertSee('<meta property="og:description" content="Проповедь · Алексей Синичкин · Римлянам 5:1–5. О том, на чём держится надежда.">', false);
    }

    public function test_song_preview_shows_number_and_opening_lines_of_default_variant(): void
    {
        $song = Song::query()->create(['number' => 60, 'title' => 'Свят, свят, свят']);
        $song->variants()->createMany([
            ['letter' => 'а', 'chordpro' => 'Другой вариант текста'],
            ['letter' => 'б', 'is_default' => true, 'chordpro' => "Куплет 1\n[E]Свят Господь Вседержитель,\nВся [A]земля полна славы Твоей;\nТебе поём хвалу."],
        ]);

        $this->get("/site/preview/songs/{$song->id}")
            ->assertOk()
            ->assertSee('<meta property="og:title" content="Свят, свят, свят">', false)
            ->assertSee('<meta property="og:description" content="№ 60. Свят Господь Вседержитель, / Вся земля полна славы Твоей…">', false);
    }

    public function test_shared_announcement_link_previews_the_announcement_with_its_event(): void
    {
        $event = Event::query()->create(['title' => 'Встреча волонтёров', 'starts_at' => '2026-10-16 19:00', 'place' => 'Малый зал']);
        $announcement = Announcement::query()->create([
            'title' => 'Ищем волонтёров на Рождество',
            'body' => "Нужны люди\nна кухню и парковку.",
            'event_id' => $event->id,
            'published_at' => now()->subDay(),
        ]);

        $this->get("/site/preview/announcements?a={$announcement->id}")
            ->assertOk()
            ->assertSee('<meta property="og:title" content="Ищем волонтёров на Рождество">', false)
            ->assertSee('<meta property="og:description" content="Пятница, 16 октября · 19:00 · Малый зал. Нужны люди на кухню и парковку.">', false)
            ->assertSee('<meta property="og:url" content="https://pg.church/announcements?a='.$announcement->id.'">', false);
    }

    public function test_hidden_announcement_link_previews_the_page_itself(): void
    {
        $draft = Announcement::query()->create(['title' => 'Черновик', 'is_published' => false]);

        $this->get("/site/preview/announcements?a={$draft->id}")
            ->assertOk()
            ->assertSee('<meta property="og:title" content="Объявления">', false)
            ->assertSee('<meta property="og:url" content="https://pg.church/announcements">', false)
            ->assertDontSee('Черновик');
    }

    public function test_language_prefix_keeps_the_address_and_previews_the_same_page(): void
    {
        $this->get('/site/preview/en/about/beliefs')
            ->assertOk()
            ->assertSee('<meta property="og:title" content="Во что мы верим">', false)
            ->assertSee('<meta property="og:url" content="https://pg.church/en/about/beliefs">', false);
    }

    public function test_home_unknown_hidden_and_missing_pages_get_the_site_preview(): void
    {
        $draft = Event::query()->create(['title' => 'Черновик события', 'starts_at' => '2026-10-18 11:00', 'is_published' => false]);

        foreach (['', "schedule/{$draft->id}", 'songs/999', 'schedule/99999999999999999999', 'unknown/page'] as $path) {
            $this->get("/site/preview/{$path}")
                ->assertOk()
                ->assertSee('<title>Поклонная гора — церковь</title>', false)
                ->assertSee('<meta property="og:title" content="Поклонная гора — церковь">', false)
                ->assertDontSee('Черновик события');
        }
    }

    public function test_escapes_titles_and_descriptions_from_the_admin(): void
    {
        $event = Event::query()->create([
            'title' => 'Вечер "хвалы" <script>alert(1)</script>',
            'starts_at' => '2026-10-18 18:00',
            'description' => '<img src=x onerror=alert(2)>',
        ]);

        $response = $this->get("/site/preview/schedule/{$event->id}");

        $response->assertOk()
            ->assertSee('&lt;script&gt;', false)
            ->assertSee('&lt;img src=x onerror=alert(2)&gt;', false);
        $this->assertStringNotContainsString('<script>alert(1)</script>', $response->getContent());
        $this->assertStringNotContainsString('<img src=x', $response->getContent());
        $this->assertStringNotContainsString('"хвалы"', $response->getContent());
    }

    public function test_preview_starts_no_session(): void
    {
        $this->get('/site/preview/schedule')
            ->assertOk()
            ->assertCookieMissing(config('session.cookie'))
            ->assertCookieMissing('XSRF-TOKEN');
    }
}
