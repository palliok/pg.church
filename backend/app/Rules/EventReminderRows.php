<?php

namespace App\Rules;

use App\Support\EventReminder;
use Closure;
use Illuminate\Contracts\Validation\DataAwareRule;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Support\Carbon;
use Throwable;

/**
 * Строки напоминаний о событии (поле push_schedule): срок понятен, строк не больше EventReminder::MAX,
 * и напоминание не позже начала события — такое не уйдёт. Пустые строки не считаются.
 */
class EventReminderRows implements DataAwareRule, ValidationRule
{
    /** @var array<string, mixed> */
    private array $data = [];

    /**
     * @param  array<string, mixed>  $data
     */
    public function setData(array $data): static
    {
        $this->data = $data;

        return $this;
    }

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $startsAt = $this->startsAt();
        $allDay = filter_var($this->data['all_day'] ?? false, FILTER_VALIDATE_BOOLEAN);
        $count = 0;

        foreach (array_values(is_array($value) ? $value : []) as $index => $row) {
            $row = is_array($row) ? $row : [];
            $line = 'Строка '.($index + 1).' поля :attribute';

            if (EventReminder::isBlank($row)) {
                continue;
            }

            $problem = EventReminder::problem($row);
            $remindAt = $problem === null && $startsAt ? EventReminder::remindAt(EventReminder::fromRow($row), $startsAt, $allDay) : null;

            $error = match (true) {
                $problem !== null => $line.': '.$problem,
                ++$count > EventReminder::MAX => 'В поле :attribute не больше '.EventReminder::MAX.' напоминаний.',
                ! $allDay && $remindAt?->gte($startsAt) => $line.': это позже начала события, такое напоминание не уйдёт.',
                default => null,
            };

            if ($error !== null) {
                $fail($error);

                return;
            }
        }
    }

    /**
     * Начало события из той же формы; null — его нет или оно с ошибкой (о ней скажет своё поле).
     */
    private function startsAt(): ?Carbon
    {
        try {
            return filled($this->data['starts_at'] ?? null) ? Carbon::parse($this->data['starts_at']) : null;
        } catch (Throwable) {
            return null;
        }
    }
}
