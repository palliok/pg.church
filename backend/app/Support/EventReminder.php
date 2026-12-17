<?php

namespace App\Support;

use Illuminate\Support\Carbon;

/**
 * Напоминание о событии — срок относительно начала, поэтому при переносе события оно переезжает вместе с ним.
 * Хранится так: ['minutes' => 90] — за полтора часа до начала, ['days' => 1, 'time' => '19:00'] — накануне в 19:00,
 * ['days' => 0, 'time' => '09:00'] — в день события в 09:00.
 *
 * Строка формы (поле push_schedule) — amount, unit и time: unit — minutes, hours, days или day (в день события).
 */
final class EventReminder
{
    /** Не больше стольких напоминаний у одного события. */
    public const int MAX = 5;

    /** «За N минут или часов» — не дальше недели, дальше — днями. */
    public const int MAX_MINUTES = 7 * 24 * 60;

    /** «За N дней» — не больше месяца. */
    public const int MAX_DAYS = 30;

    /** У события на весь день нет времени: напоминание «за N минут или часов» уходит утром в его день. */
    public const string ALL_DAY_TIME = '09:00';

    /**
     * Строка без срока: её не заполнили или стёрли.
     *
     * @param  array<string, mixed>  $row
     */
    public static function isBlank(array $row): bool
    {
        $unit = (string) ($row['unit'] ?? '');

        return trim((string) ($row['amount'] ?? '')) === ''
            && ($unit !== 'day' || trim((string) ($row['time'] ?? '')) === '');
    }

    /**
     * Что не так со строкой формы; null — всё в порядке.
     *
     * @param  array<string, mixed>  $row
     */
    public static function problem(array $row): ?string
    {
        $unit = (string) ($row['unit'] ?? '');
        $amount = $unit === 'day' ? 0 : filter_var(trim((string) ($row['amount'] ?? '')), FILTER_VALIDATE_INT);
        $time = trim((string) ($row['time'] ?? ''));

        return match (true) {
            ! in_array($unit, ['minutes', 'hours', 'days', 'day'], true) => 'непонятный срок.',
            $amount === false || $amount < 0 => 'за сколько — нужно целое число.',
            $unit === 'minutes' && ($amount < 1 || $amount > self::MAX_MINUTES) => 'минут — от 1 до '.self::MAX_MINUTES.'.',
            $unit === 'hours' && ($amount < 1 || $amount * 60 > self::MAX_MINUTES) => 'часов — от 1 до '.(self::MAX_MINUTES / 60).'.',
            $unit === 'days' && $amount > self::MAX_DAYS => 'дней — не больше '.self::MAX_DAYS.'.',
            in_array($unit, ['days', 'day'], true) && ! preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $time) => 'укажите время, например 19:00.',
            default => null,
        };
    }

    /**
     * Строка формы — в вид для хранения; null — строка пустая или с ошибкой.
     *
     * @param  array<string, mixed>  $row
     * @return array{minutes: int}|array{days: int, time: string}|null
     */
    public static function fromRow(array $row): ?array
    {
        if (self::isBlank($row) || self::problem($row) !== null) {
            return null;
        }

        $amount = (int) ($row['amount'] ?? 0);

        return match ($row['unit']) {
            'minutes' => ['minutes' => $amount],
            'hours' => ['minutes' => $amount * 60],
            'days' => ['days' => $amount, 'time' => trim($row['time'])],
            'day' => ['days' => 0, 'time' => trim($row['time'])],
        };
    }

    /**
     * Сохранённое напоминание — в строку формы: ровные часы показываются часами, «за 0 дней» — «в день события».
     *
     * @param  array{minutes?: int, days?: int, time?: string}  $reminder
     * @return array{amount: int|string, unit: string, time: string}
     */
    public static function toRow(array $reminder): array
    {
        if (isset($reminder['days'])) {
            return ['amount' => $reminder['days'] ?: '', 'unit' => $reminder['days'] ? 'days' : 'day', 'time' => $reminder['time'] ?? ''];
        }

        $minutes = (int) ($reminder['minutes'] ?? 0);

        return $minutes % 60 === 0
            ? ['amount' => intdiv($minutes, 60), 'unit' => 'hours', 'time' => '']
            : ['amount' => $minutes, 'unit' => 'minutes', 'time' => ''];
    }

    /**
     * Строки формы (или уже сохранённые напоминания) — список для хранения: без пустых, ошибочных и повторов;
     * null — напоминать не нужно.
     *
     * @return list<array{minutes: int}|array{days: int, time: string}>|null
     */
    public static function normalize(mixed $rows): ?array
    {
        $rows = is_string($rows) ? (json_decode($rows, true) ?? []) : $rows;
        $reminders = [];

        foreach (is_array($rows) ? $rows : [] as $row) {
            $row = is_array($row) && ! isset($row['unit']) ? self::toRow($row) : $row;
            $reminder = is_array($row) ? self::fromRow($row) : null;

            if ($reminder !== null && ! in_array($reminder, $reminders, true)) {
                $reminders[] = $reminder;
            }
        }

        return array_slice($reminders, 0, self::MAX) ?: null;
    }

    /**
     * Когда отправить напоминание о событии с таким началом.
     *
     * @param  array{minutes?: int, days?: int, time?: string}  $reminder
     */
    public static function remindAt(array $reminder, Carbon $startsAt, bool $allDay = false): Carbon
    {
        $day = $startsAt->copy()->startOfDay();

        return match (true) {
            isset($reminder['days']) => $day->subDays($reminder['days'])->setTimeFromTimeString($reminder['time']),
            $allDay => $day->setTimeFromTimeString(self::ALL_DAY_TIME),
            default => $startsAt->copy()->subMinutes($reminder['minutes']),
        };
    }
}
