<?php

namespace Tests\Feature\Site;

use App\Models\Event;
use App\Models\Song;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class SitemapTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        // Среда, 14 октября 2026 года.
        Carbon::setTestNow('2026-10-14 15:00:00');
        config(['church.site_url' => 'https://pg.church']);
    }

    public function test_sitemap_lists_pages_songs_recent_events_and_all_sermons(): void
    {
        $song = Song::query()->create(['number' => 60, 'title' => 'Свят, свят, свят']);
        $upcoming = Event::query()->create(['title' => 'Богослужение', 'starts_at' => '2026-10-18 11:00']);
        $lastMonth = Event::query()->create(['title' => 'Месяц назад', 'starts_at' => '2026-09-20 11:00']);
        $old = Event::query()->create(['title' => 'Давно', 'starts_at' => '2026-08-02 11:00']);
        $old->sermon()->create(['topic' => 'Старая проповедь']);
        $draft = Event::query()->create(['title' => 'Черновик', 'starts_at' => '2026-10-20 11:00', 'is_published' => false]);
        $draft->sermon()->create(['topic' => 'Неопубликованная']);

        $response = $this->get('/site/sitemap.xml');

        $response->assertOk()
            ->assertHeader('Content-Type', 'application/xml; charset=UTF-8');
        $this->assertStringStartsWith('<?xml version="1.0" encoding="UTF-8"?>', $response->getContent());
        $response->assertSeeInOrder([
            '<loc>https://pg.church/</loc>',
            '<loc>https://pg.church/schedule</loc>',
            '<loc>https://pg.church/about/beliefs</loc>',
            "<loc>https://pg.church/songs/{$song->id}</loc>",
            '<lastmod>2026-10-14</lastmod>',
            "<loc>https://pg.church/schedule/{$lastMonth->id}</loc>",
            "<loc>https://pg.church/schedule/{$upcoming->id}</loc>",
            "<loc>https://pg.church/schedule/{$old->id}/sermon</loc>",
        ], false);
        $response->assertDontSee("<loc>https://pg.church/schedule/{$old->id}</loc>", false)
            ->assertDontSee("https://pg.church/schedule/{$draft->id}", false);
    }

    public function test_robots_allows_everything_and_points_to_the_sitemap(): void
    {
        $this->get('/site/robots.txt')
            ->assertOk()
            ->assertHeader('Content-Type', 'text/plain; charset=UTF-8')
            ->assertContent("User-agent: *\nAllow: /\n\nSitemap: https://pg.church/sitemap.xml\n");
    }
}
