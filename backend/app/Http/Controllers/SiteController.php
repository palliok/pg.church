<?php

namespace App\Http\Controllers;

use App\Models\Event;
use App\Models\Song;
use App\Services\Site\LinkPreview;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/**
 * Адреса домена сайта, которые отдаёт бэк, а не собранный фронт: nginx сайта проксирует их сюда
 * (deploy/nginx-site.conf). Превью ссылок для ботов мессенджеров, карта сайта и robots.txt.
 */
class SiteController extends Controller
{
    /**
     * Страница с заголовком, описанием и картинкой для превью ссылки: /site/preview/schedule/12 — превью /schedule/12.
     */
    public function preview(Request $request, LinkPreview $preview, string $path = ''): Response
    {
        $announcement = $request->query('a');
        $announcementId = is_string($announcement) && preg_match('/^[0-9]{1,18}$/', $announcement) ? (int) $announcement : null;

        return response()->view('site.preview', ['page' => $preview->for($path, $announcementId)]);
    }

    /**
     * Карта сайта для поисковиков: постоянные страницы, песни, события с месяца назад и проповеди.
     */
    public function sitemap(): Response
    {
        $site = config('church.site_url');

        $urls = [
            ['loc' => $site.'/', 'lastmod' => null],
            ...array_map(fn (string $path) => ['loc' => $site.'/'.$path, 'lastmod' => null], array_keys(LinkPreview::PAGES)),
            ...Song::query()->orderBy('number')->get(['id', 'updated_at'])
                ->map(fn (Song $song) => ['loc' => $site.'/songs/'.$song->id, 'lastmod' => $song->updated_at]),
            ...Event::query()->published()->where('starts_at', '>=', today()->subMonth())->orderBy('starts_at')->get(['id', 'updated_at'])
                ->map(fn (Event $event) => ['loc' => $site.'/schedule/'.$event->id, 'lastmod' => $event->updated_at]),
            ...Event::query()->published()->whereHas('sermon')->with('sermon:id,event_id,updated_at')->orderByDesc('starts_at')->get(['id'])
                ->map(fn (Event $event) => ['loc' => $site.'/schedule/'.$event->id.'/sermon', 'lastmod' => $event->sermon->updated_at]),
        ];

        return response()->view('site.sitemap', ['urls' => $urls])->header('Content-Type', 'application/xml; charset=UTF-8');
    }

    public function robots(): Response
    {
        $robots = "User-agent: *\nAllow: /\n\nSitemap: ".config('church.site_url')."/sitemap.xml\n";

        return response($robots)->header('Content-Type', 'text/plain; charset=UTF-8');
    }
}
