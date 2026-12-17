<?php

namespace App\Rules;

use App\Models\Announcement;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Support\Carbon;

/**
 * Моменты уведомлений объявления (поле push_schedule): дата и время из формы, не больше Announcement::PUSH_TIMES_MAX.
 * Пустые строки не считаются.
 */
class PushTimeRows implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $count = 0;

        foreach (array_values(is_array($value) ? $value : []) as $index => $time) {
            $time = is_string($time) ? trim($time) : '';

            if ($time === '') {
                continue;
            }

            $error = match (true) {
                ! Announcement::parsePushTime($time) instanceof Carbon => 'Строка '.($index + 1).' поля :attribute: укажите дату и время.',
                ++$count > Announcement::PUSH_TIMES_MAX => 'В поле :attribute не больше '.Announcement::PUSH_TIMES_MAX.' уведомлений.',
                default => null,
            };

            if ($error !== null) {
                $fail($error);

                return;
            }
        }
    }
}
