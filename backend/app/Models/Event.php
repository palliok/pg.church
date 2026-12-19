<?php

namespace App\Models;

use App\Enums\AnnouncementWhen;
use App\Enums\EventColor;
use App\Models\Concerns\HasContactWays;
use App\Support\EventReminder;
use Backpack\CRUD\app\Models\Traits\CrudTrait;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;

#[Fillable([
    'title', 'tag', 'notice', 'color', 'starts_at', 'ends_at', 'all_day', 'place', 'address', 'description',
    'is_main', 'has_stream', 'stream_url', 'links', 'main_text', 'main_items', 'is_published', 'calendar_source_id', 'external_uid',
    'push_reminders',
])]
class Event extends Model
{
    use CrudTrait, HasContactWays;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'all_day' => 'boolean',
            'color' => EventColor::class,
            'is_main' => 'boolean',
            'has_stream' => 'boolean',
            'is_published' => 'boolean',
            'links' => 'array',
            'push_sent_at' => 'datetime',
        ];
    }

    /**
     * Удалённое событие (например, пропавшее из календаря при синхронизации) обнуляет связь у объявлений.
     * Объявлениям без своей даты срок показа ставится по дню события, иначе они висели бы бессрочно.
     */
    protected static function booted(): void
    {
        static::deleting(function (Event $event) {
            $event->announcements()
                ->where('when_type', AnnouncementWhen::None)
                ->whereNull('visible_until')
                ->update(['visible_until' => ($event->ends_at ?? $event->starts_at)->toDateString()]);
        });
    }

    /**
     * @return HasMany<Announcement, $this>
     */
    public function announcements(): HasMany
    {
        return $this->hasMany(Announcement::class);
    }

    /**
     * @return HasOne<Sermon, $this>
     */
    public function sermon(): HasOne
    {
        return $this->hasOne(Sermon::class);
    }

    /**
     * Гимны служения — варианты текста песен.
     *
     * @return BelongsToMany<SongVariant, $this>
     */
    public function hymns(): BelongsToMany
    {
        return $this->belongsToMany(SongVariant::class);
    }

    /**
     * Календарь, из которого событие загружено (null — заведено в админке).
     *
     * @return BelongsTo<CalendarSource, $this>
     */
    public function calendarSource(): BelongsTo
    {
        return $this->belongsTo(CalendarSource::class);
    }

    /**
     * Окончание для календарей: если оно не указано, событие длится
     * church.event_duration минут. У событий на весь день — последний день.
     */
    public function endsAtOrDefault(): Carbon
    {
        if ($this->all_day) {
            return ($this->ends_at ?? $this->starts_at)->copy()->startOfDay();
        }

        return $this->ends_at?->copy() ?? $this->starts_at->copy()->addMinutes(config('church.event_duration'));
    }

    /**
     * Когда напомнить подписчикам — по строкам напоминаний; пусто — напоминать не нужно.
     * Перенесли событие — сроки переехали вместе с ним, и напоминания уйдут заново.
     *
     * @return list<Carbon>
     */
    public function pushSchedule(): array
    {
        return array_map(fn (array $reminder) => EventReminder::remindAt($reminder, $this->starts_at, $this->all_day), $this->push_reminders);
    }

    /**
     * До какого момента напоминание ещё имеет смысл: до начала, у события на весь день — до конца его первого дня.
     */
    public function pushDeadline(): Carbon
    {
        return $this->all_day ? $this->starts_at->copy()->endOfDay() : $this->starts_at->copy();
    }

    /**
     * @param  Builder<Event>  $query
     */
    public function scopePublished(Builder $query): void
    {
        $query->where('is_published', true);
    }

    /**
     * Напоминания [{minutes} | {days, time}] (App\Support\EventReminder). Форма присылает строки
     * {amount, unit, time} или пустую строку, когда напоминаний нет: они приводятся к виду для хранения.
     */
    protected function pushReminders(): Attribute
    {
        return Attribute::make(
            get: fn (?string $value) => json_decode($value ?? '[]', true) ?: [],
            set: fn (mixed $value) => ['push_reminders' => ($reminders = EventReminder::normalize($value)) ? json_encode($reminders) : null],
        );
    }

    /**
     * «29.06.2025 11:00 · Богослужение» — подпись в выпадающих списках админки.
     */
    protected function displayName(): Attribute
    {
        return Attribute::get(fn () => $this->starts_at?->format('d.m.Y H:i').' · '.$this->title);
    }
}
