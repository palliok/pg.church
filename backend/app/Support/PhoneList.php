<?php

namespace App\Support;

/**
 * Несколько телефонов с подписями в одной настройке (телефоны церкви). Хранятся JSON-ом строк редактора
 * способов связи [{type: phone, value, note}], на сайт уходят способами связи {type, text, value, url}.
 */
final class PhoneList
{
    /**
     * Строки в виде для базы: только телефоны в принятом виде, пустые и не номера отброшены.
     * Принимает строки из формы или JSON из базы.
     *
     * @return list<array{type: string, value: string, note: ?string}>
     */
    public static function rows(mixed $value): array
    {
        $rows = is_string($value) ? json_decode($value, true) : $value;

        // Тип у всех строк — телефон: ник или ссылка в такой строке не подходит к нему и отбрасывается.
        $rows = array_map(
            fn (mixed $row) => is_array($row) ? ['type' => 'phone', 'value' => $row['value'] ?? '', 'note' => $row['note'] ?? null] : $row,
            is_array($rows) ? $rows : [],
        );

        return ContactWay::rows($rows, 'note');
    }

    /**
     * Значение настройки: JSON строк или null, если телефонов нет.
     */
    public static function serialize(mixed $value): ?string
    {
        $rows = self::rows($value);

        return $rows === [] ? null : json_encode($rows, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    /**
     * Телефоны для сайта: [{type: phone, text, value, url}], text — подпись («офис») или null.
     *
     * @return list<array{type: string, text: ?string, value: string, url: ?string}>
     */
    public static function ways(?string $value): array
    {
        return array_map(
            fn (array $row) => ['type' => 'phone', 'text' => $row['note'], 'value' => $row['value'], 'url' => Phone::tel($row['value'])],
            self::rows($value),
        );
    }

    /**
     * Одной строкой для списка в админке: «+7 (911) 123-43-43 (офис), +7 (812) 000-00-00».
     */
    public static function summary(?string $value): string
    {
        return implode(', ', array_map(
            fn (array $row) => $row['note'] === null ? $row['value'] : $row['value'].' ('.$row['note'].')',
            self::rows($value),
        ));
    }
}
