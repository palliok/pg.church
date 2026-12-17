<?php

namespace App\Models;

use App\Enums\AnnouncementWhen;
use App\Models\Concerns\HasContactWays;
use App\Support\RuDate;
use Backpack\CRUD\app\Models\Traits\CrudTrait;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;
use Throwable;

#[Fillable([
    'title', 'body', 'important', 'is_main', 'when_type', 'event_date', 'event_date_end', 'deadline', 'weekday', 'weekly_time',
    'when_note', 'event_id', 'place', 'links', 'main_text', 'main_items',
    'published_at', 'visible_until', 'is_published', 'send_push', 'push_times',
])]
class Announcement extends Model
{
    use CrudTrait, HasContactWays;

    /** Не больше стольких уведомлений в назначенное время, кроме уведомления при публикации. */
    public const int PUSH_TIMES_MAX = 5;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'important' => 'boolean',
            'is_main' => 'boolean',
            'when_type' => AnnouncementWhen::class,
            'event_date' => 'date',
            'event_date_end' => 'date',
            'deadline' => 'date',
            'weekday' => 'integer',
            'links' => 'array',
            'published_at' => 'datetime',
            'visible_until' => 'date',
            'is_published' => 'boolean',
            'send_push' => 'boolean',
            'push_sent_at' => 'datetime',
        ];
    }

    /**
     * Поля дат другого типа «когда» обнуляются, чтобы после смены типа в базе не оставались старые даты.
     * Со связанным событием дата, время и место берутся из него: свои «когда» и место не хранятся,
     * остаётся только уточнение («После служения»).
     */
    protected static function booted(): void
    {
        // На главной — только одно объявление: выбрали это — с прежнего выбор снимается.
        static::saved(function (Announcement $announcement) {
            if ($announcement->is_main && ($announcement->wasRecentlyCreated || $announcement->wasChanged('is_main'))) {
                static::query()->whereKeyNot($announcement->getKey())->where('is_main', true)->update(['is_main' => false]);
            }
        });

        static::saving(function (Announcement $announcement) {
            $announcement->published_at ??= now();

            if ($announcement->event_id) {
                $announcement->when_type = AnnouncementWhen::None;

                $announcement->place = null;
            }

            $type = $announcement->when_type ?? AnnouncementWhen::None;

            if ($type !== AnnouncementWhen::Date) {
                $announcement->event_date = null;
                $announcement->event_date_end = null;
            }

            if ($type !== AnnouncementWhen::Until) {
                $announcement->deadline = null;
            }

            if ($type !== AnnouncementWhen::Weekly) {
                $announcement->weekday = null;
                $announcement->weekly_time = null;
            }

            if ($announcement->event_date_end && $announcement->event_date && $announcement->event_date_end->lte($announcement->event_date)) {
                $announcement->event_date_end = null;
            }
        });
    }

    /**
     * Событие из расписания, к которому относится объявление.
     *
     * @return BelongsTo<Event, $this>
     */
    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    /**
     * Опубликованные объявления, срок показа которых не истёк (последний день включительно).
     * Без «Показывать до» объявление снимается само после своей даты: последнего дня события,
     * срока «до» или дня связанного события. Регулярные и без даты висят, пока их не снимут.
     *
     * @param  Builder<Announcement>  $query
     */
    public function scopeVisible(Builder $query): void
    {
        $today = today();

        $query->where('is_published', true)
            ->where('published_at', '<=', now())
            ->where(fn (Builder $query) => $query
                ->whereDate('visible_until', '>=', $today)
                ->orWhere(fn (Builder $query) => $query
                    ->whereNull('visible_until')
                    ->where(fn (Builder $query) => $query
                        ->where(fn (Builder $query) => $query->where('when_type', AnnouncementWhen::Date)
                            ->whereRaw('coalesce(event_date_end, event_date) >= ?', [$today->toDateString()]))
                        ->orWhere(fn (Builder $query) => $query->where('when_type', AnnouncementWhen::Until)
                            ->whereDate('deadline', '>=', $today))
                        ->orWhere('when_type', AnnouncementWhen::Weekly)
                        ->orWhere(fn (Builder $query) => $query->where('when_type', AnnouncementWhen::None)
                            ->where(fn (Builder $query) => $query->whereNull('event_id')
                                ->orWhereHas('event', fn (Builder $query) => $query->whereRaw('coalesce(ends_at, starts_at) >= ?', [$today])))))));
    }

    /**
     * Связанное событие для сайта: опубликованное и ещё не закончившееся. Прошедшее занятие
     * у регулярного объявления не показывается — плитка снова становится «каждую неделю».
     */
    public function upcomingEvent(): ?Event
    {
        $event = $this->event;

        return $event?->is_published && $event->endsAtOrDefault()->gte(today()) ? $event : null;
    }

    /**
     * Когда ещё уведомить подписчиков, кроме публикации, — по времени церкви.
     *
     * @return list<Carbon>
     */
    public function pushSchedule(): array
    {
        return array_map(fn (string $time) => Carbon::parse($time), $this->push_times);
    }

    /**
     * Дата и время из формы: «2026-12-04T19:00» (datetime-local) или «2026-12-04 19:00»; null — не они.
     */
    public static function parsePushTime(string $value): ?Carbon
    {
        if (! preg_match('/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?$/', trim($value))) {
            return null;
        }

        try {
            return Carbon::parse(trim($value))->startOfMinute();
        } catch (Throwable) {
            return null;
        }
    }

    /**
     * Моменты уведомлений ['2026-12-04 19:00', …] по порядку и без повторов. Форма присылает строки datetime-local
     * или пустую строку, когда их нет.
     */
    protected function pushTimes(): Attribute
    {
        return Attribute::make(
            get: fn (?string $value) => json_decode($value ?? '[]', true) ?: [],
            set: function (mixed $value) {
                $rows = is_string($value) ? (json_decode($value, true) ?? []) : (array) $value;
                $times = collect($rows)->filter(fn (mixed $time) => is_string($time))
                    ->map(fn (string $time) => self::parsePushTime($time)?->format('Y-m-d H:i'))
                    ->filter()->unique()->sort()->take(self::PUSH_TIMES_MAX)->values()->all();

                return ['push_times' => $times === [] ? null : json_encode($times)];
            },
        );
    }

    /**
     * Срок «Когда» одной строкой для списка в админке: «15.11–21.11», «до 04.11», «каждую пт, 19:00».
     */
    protected function whenSummary(): Attribute
    {
        return Attribute::get(fn () => match ($this->when_type ?? AnnouncementWhen::None) {
            AnnouncementWhen::Date => $this->event_date?->format('d.m').($this->event_date_end ? '–'.$this->event_date_end->format('d.m') : ''),
            AnnouncementWhen::Until => 'до '.$this->deadline?->format('d.m'),
            AnnouncementWhen::Weekly => 'каждую неделю, '.mb_strtolower(RuDate::WEEKDAYS_SHORT[$this->weekday] ?? '').' '.$this->weekly_time,
            AnnouncementWhen::None => $this->event_id ? 'по событию' : '—',
        });
    }
}
