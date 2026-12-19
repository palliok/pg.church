<?php

namespace App\Rules;

use App\Enums\ContactWayType;
use App\Support\ContactWay;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Строки редактора способов связи (поле contact_ways): значение подходит к выбранному типу, у ссылок объявления
 * есть текст, строк не больше, чем помещается на сайте. Пустые строки не считаются.
 */
class ContactWayRows implements ValidationRule
{
    /** Как писать значение каждого типа — в сообщении об ошибке. */
    private const array EXAMPLES = [
        'phone' => '+7 921 000-12-34',
        'telegram' => '@ник, t.me/ник или номер',
        'whatsapp' => 'номер или wa.me/…',
        'max' => 'ссылка max.ru/…',
        'vk' => 'vk.com/ник или @ник',
        'email' => 'name@mail.ru',
        'link' => 'https://…',
    ];

    /**
     * @param  string  $label  'text' — текст строки ссылок (обязателен), 'note' — подпись к способу человека
     * @param  bool  $required  нужна хотя бы одна строка
     * @param  ?ContactWayType  $only  у всех строк этот тип, выбора нет (телефоны церкви в настройках)
     */
    public function __construct(private int $max, private string $label, private bool $required = false, private ?ContactWayType $only = null) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $count = 0;

        foreach (array_values(is_array($value) ? $value : []) as $index => $row) {
            $row = is_array($row) ? $row : [];
            $text = trim((string) ($row[$this->label] ?? ''));
            $raw = trim((string) ($row['value'] ?? ''));
            $type = $this->only ?? ContactWayType::tryFrom((string) ($row['type'] ?? ''));
            $line = 'Строка '.($index + 1).' поля :attribute';

            if ($text === '' && $raw === '') {
                continue;
            }

            $error = match (true) {
                $raw === '' => $line.($this->only === ContactWayType::Phone ? ': нет номера.' : ': нет телефона, ника или ссылки.'),
                $this->label === 'text' && $text === '' => $line.': нет текста — его видно на сайте, например «Анкета для записи».',
                mb_strlen($text) > 60 => $line.': текст длиннее 60 знаков.',
                ContactWay::parseAs($type?->value, $raw) === null => $line.' — «'.mb_strimwidth($raw, 0, 60, '…').'» — '.($type === null
                    ? 'не похоже на телефон, ник, почту или ссылку.'
                    : 'не подходит для типа «'.$type->label().'» (пример: '.self::EXAMPLES[$type->value].').'),
                ++$count > $this->max => 'В поле :attribute не больше '.$this->max.' строк.',
                default => null,
            };

            if ($error !== null) {
                $fail($error);

                return;
            }
        }

        if ($this->required && $count === 0) {
            $fail('Добавьте в поле :attribute хотя бы один телефон, ник или ссылку.');
        }
    }
}
