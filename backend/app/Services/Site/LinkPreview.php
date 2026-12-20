<?php

namespace App\Services\Site;

use App\Models\Announcement;
use App\Models\Event;
use App\Models\Song;
use App\Support\ChordPro;
use App\Support\RuDate;
use App\Support\Text;
use Illuminate\Support\Str;

/**
 * Заголовок, описание и картинка страницы сайта для превью ссылки в мессенджерах и соцсетях.
 * Их боты не выполняют JavaScript и видят только index.html, одинаковый у всех страниц,
 * поэтому nginx сайта отправляет их сюда (deploy/nginx-site.conf).
 */
class LinkPreview
{
    public const string SITE_NAME = 'Поклонная гора';

    /** Главная и всё, о чём нечего сказать отдельно. Совпадают с <title> и description в frontend/index.html. */
    public const string DEFAULT_TITLE = 'Поклонная гора — церковь';

    public const string DEFAULT_DESCRIPTION = 'Протестантская церковь в Санкт-Петербурге: расписание богослужений, сборник песен, объявления и пожертвования.';

    /** Картинка превью — frontend/public/og-image.jpg. */
    public const string IMAGE = '/og-image.jpg';

    public const int IMAGE_WIDTH = 1200;

    public const int IMAGE_HEIGHT = 630;

    /** Постоянные страницы сайта (адрес без языка) — они же попадают в карту сайта. */
    public const array PAGES = [
        'schedule' => ['Расписание', 'Богослужения, встречи и события церкви «Поклонная гора». Расписание можно добавить в свой календарь.'],
        'songs' => ['Сборник песен', 'Песни церкви «Поклонная гора» со словами и аккордами: поиск по номеру и строке, смена тональности.'],
        'announcements' => ['Объявления', 'Объявления церкви «Поклонная гора»: встречи, события и новости общины.'],
        'about' => ['О церкви', 'Кто мы, во что верим и как нас найти: церковь «Поклонная гора» в Санкт-Петербурге.'],
        'about/history' => ['История', 'История церкви «Поклонная гора»: от первого крещения баптистов Петербурга у Шуваловского озера в 1864 году до наших дней.'],
        'about/beliefs' => ['Во что мы верим', 'Во что верит церковь «Поклонная гора»: Библия, Иисус Христос, спасение по благодати и церковь.'],
        'donate' => ['Пожертвование', 'Как поддержать служение церкви «Поклонная гора»: реквизиты и QR-код для перевода.'],
        'contacts' => ['Контакты', 'Церковь «Поклонная гора» в Санкт-Петербурге: ближайшее богослужение, соцсети, телефоны, адрес и маршрут.'],
        'story/jesus' => ['Кто такой Иисус?', 'История, которая изменила мир — в картинках.'],
    ];

    /**
     * Превью страницы по её адресу на сайте. Ссылка «Поделиться» у объявления — адрес страницы с ?a=<id>:
     * тогда превью — само объявление, если оно ещё на сайте.
     *
     * @return array{title: string, documentTitle: string, description: string, url: string, image: string, imageWidth: int, imageHeight: int}
     */
    public function for(string $path, ?int $announcementId = null): array
    {
        $path = trim($path, '/');
        $url = config('church.site_url').'/'.$path;
        // Языковой префикс меняет только язык интерфейса: содержимое в базе одно, на русском.
        $page = $this->page(preg_replace('#^(?:en|ky)(?:/|$)#', '', $path));

        $announcement = $announcementId ? Announcement::query()->visible()->with('event')->find($announcementId) : null;

        if ($announcement) {
            $event = $announcement->upcomingEvent();
            $page = [$announcement->title, $this->sentences($event ? $this->when($event) : null, $announcement->body)];
            $url .= '?a='.$announcement->id;
        }

        [$title, $description] = $page ?? [null, null];

        return [
            'title' => $title ?? self::DEFAULT_TITLE,
            'documentTitle' => $title ? $title.' — '.self::SITE_NAME : self::DEFAULT_TITLE,
            'description' => Str::limit($description ?: self::DEFAULT_DESCRIPTION, 200, '…', preserveWords: true),
            'url' => $url,
            'image' => config('church.site_url').self::IMAGE,
            'imageWidth' => self::IMAGE_WIDTH,
            'imageHeight' => self::IMAGE_HEIGHT,
        ];
    }

    /**
     * Заголовок и описание страницы; null — страница неизвестна или скрыта, превью как у главной.
     *
     * @return array{0: string, 1: ?string}|null
     */
    private function page(string $path): ?array
    {
        if (isset(self::PAGES[$path])) {
            return self::PAGES[$path];
        }

        // Числа — в пределах bigint, как в маршрутах API.
        if (preg_match('#^schedule/([0-9]{1,18})(/sermon)?$#', $path, $match)) {
            return isset($match[2]) ? $this->sermon((int) $match[1]) : $this->event((int) $match[1]);
        }

        if (preg_match('#^songs/([0-9]{1,18})$#', $path, $match)) {
            return $this->song((int) $match[1]);
        }

        return null;
    }

    /**
     * «Воскресенье, 21 декабря · 11:00 · Главный зал. Первый абзац описания».
     *
     * @return array{0: string, 1: string}|null
     */
    private function event(int $id): ?array
    {
        $event = Event::query()->published()->find($id);

        return $event ? [$event->title, $this->sentences($this->when($event), Text::blocks($event->description)[0] ?? null)] : null;
    }

    /**
     * «Проповедь · Алексей Синичкин · Римлянам 5:1–5. Вступление».
     *
     * @return array{0: string, 1: string}|null
     */
    private function sermon(int $eventId): ?array
    {
        $event = Event::query()->published()->with('sermon.minister')->find($eventId);
        $sermon = $event?->sermon;

        if (! $sermon) {
            return null;
        }

        $about = implode(' · ', array_filter(['Проповедь', $sermon->minister?->name, $sermon->scripture_ref]));

        return [$sermon->topic ?: $event->title, $this->sentences($about, Text::blocks($sermon->intro)[0] ?? null)];
    }

    /**
     * «№ 214. Свят, свят, свят Господь Вседержитель, / Вся земля полна славы Твоей» — две первые строки основного варианта.
     *
     * @return array{0: string, 1: string}|null
     */
    private function song(int $id): ?array
    {
        $song = Song::query()->with(['variants' => fn ($query) => $query->defaultFirst()])->find($id);

        if (! $song) {
            return null;
        }

        $lines = Text::lines(ChordPro::plainText($song->variants->first()?->chordpro));
        $opening = implode(' / ', array_slice($lines, 0, 2));

        // Песня продолжается — многоточие вместо запятой или точки с запятой в конце строки.
        if (count($lines) > 2) {
            $opening = preg_replace('/[\s,;:.—–-]+$/u', '', $opening).'…';
        }

        return [$song->title, $this->sentences('№ '.$song->number, $opening)];
    }

    /**
     * Когда и где проходит событие одной строкой; у многодневного — первый и последний день.
     */
    private function when(Event $event): string
    {
        $start = $event->starts_at;
        $end = $event->ends_at;

        $date = $end && ! $end->isSameDay($start)
            ? RuDate::dayAndMonth($start).' — '.RuDate::dayAndMonth($end)
            : RuDate::weekday($start).', '.RuDate::dayAndMonth($start);

        return implode(' · ', array_filter([$date, $event->all_day ? null : $start->format('H:i'), $event->place]));
    }

    /**
     * Части описания через точку, пустые пропускаются; переводы строк — пробелами.
     */
    private function sentences(?string ...$parts): string
    {
        $parts = array_map(fn (?string $part) => trim(preg_replace('/\s+/u', ' ', (string) $part)), $parts);

        return implode('. ', array_filter($parts, fn (string $part) => $part !== ''));
    }
}
