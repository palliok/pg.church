<?php

namespace App\Rules;

use App\Support\ContactWay;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * В основной кнопке — только строки из «Ссылок и телефонов» («link:N») и люди, выбранные в «Людях» («contact:ID»).
 */
class MainButtonItems implements ValidationRule
{
    /**
     * @param  mixed  $links  строки редактора «Ссылки и телефоны», как их прислала форма
     * @param  array<int|string>|null  $contactIds
     */
    public function __construct(private mixed $links, private ?array $contactIds) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $links = ContactWay::rows($this->links, 'text');
        $contactIds = array_map('strval', $this->contactIds ?? []);

        foreach (is_array($value) ? $value : [] as $item) {
            $exists = match (true) {
                (bool) preg_match('/^link:(\d+)$/', (string) $item, $match) => isset($links[(int) $match[1]]),
                (bool) preg_match('/^contact:(\d+)$/', (string) $item, $match) => in_array($match[1], $contactIds, true),
                default => false,
            };

            if (! $exists) {
                $fail('В поле :attribute отмечено то, чего уже нет в «Ссылках и телефонах» или «Людях».');

                return;
            }
        }
    }
}
