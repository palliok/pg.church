<?php

namespace App\Enums;

use Illuminate\Support\Carbon;

/**
 * Когда напомнить подписчикам о событии из расписания.
 */
enum PushReminder: string
{
    case Hour = 'hour';
    case ThreeHours = '3hours';
    case Morning = 'morning';
    case Evening = 'evening';

    /** Во сколько напоминание «утром в день события». */
    public const string MORNING = '09:00';

    /** Во сколько напоминание «накануне вечером». */
    public const string EVENING = '19:00';

    public function label(): string
    {
        return match ($this) {
            self::Hour => 'За час',
            self::ThreeHours => 'За 3 часа',
            self::Morning => 'Утром в день события, в '.self::MORNING,
            self::Evening => 'Накануне вечером, в '.self::EVENING,
        };
    }

    /**
     * Момент отправки. У события на весь день времени нет, поэтому «за час» и «за 3 часа» — утром того же дня.
     */
    public function remindAt(Carbon $startsAt, bool $allDay = false): Carbon
    {
        $day = $startsAt->copy()->startOfDay();

        return match (true) {
            $this === self::Evening => $day->subDay()->setTimeFromTimeString(self::EVENING),
            $this === self::Morning, $allDay => $day->setTimeFromTimeString(self::MORNING),
            $this === self::Hour => $startsAt->copy()->subHour(),
            $this === self::ThreeHours => $startsAt->copy()->subHours(3),
        };
    }

    /**
     * @return array<string, string>
     */
    public static function options(): array
    {
        return array_column(
            array_map(fn (self $type) => ['value' => $type->value, 'label' => $type->label()], self::cases()),
            'label',
            'value',
        );
    }
}
