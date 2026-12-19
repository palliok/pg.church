<?php

namespace App\Enums;

/**
 * Цвет карточки события на сайте — в расписании, на главной и на афише события.
 * Не выбран (null) — сайт решает сам: богослужение тёмное, главное событие винное, остальное светлое.
 * Праздничные сами не выбираются — только вручную: хвоя со звездой, а на афише и главной — ночная картинка.
 * «Сочельник» — пастухи со стадом в поле, «Рождество» — хлев с яслями.
 */
enum EventColor: string
{
    case Dark = 'dark';
    case Wine = 'wine';
    case Light = 'light';
    case ChristmasEve = 'christmas-eve';
    case Christmas = 'christmas';

    public function label(): string
    {
        return match ($this) {
            self::Dark => 'Тёмный',
            self::Wine => 'Винный',
            self::Light => 'Светлый',
            self::ChristmasEve => 'Сочельник',
            self::Christmas => 'Рождество',
        };
    }

    /**
     * @return array<string, string>
     */
    public static function options(): array
    {
        return array_column(
            array_map(fn (self $color) => ['value' => $color->value, 'label' => $color->label()], self::cases()),
            'label',
            'value',
        );
    }
}
