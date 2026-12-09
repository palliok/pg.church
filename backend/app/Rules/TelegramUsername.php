<?php

namespace App\Rules;

use App\Support\Telegram;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Аккаунт Telegram: ник или ссылка t.me (см. Telegram::username()).
 */
class TelegramUsername implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value) || ! Telegram::isValid($value)) {
            $fail('Поле :attribute — не аккаунт Telegram. Напишите ник (@username — латиница, цифры и «_») или ссылку t.me/username.');
        }
    }
}
