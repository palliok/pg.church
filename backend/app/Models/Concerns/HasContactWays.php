<?php

namespace App\Models\Concerns;

use App\Models\Contact;
use App\Support\ContactWay;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

/**
 * Ссылки и телефоны, люди из справочника «Контакты» и основная кнопка — общее у объявлений и событий.
 * Основная кнопка — своя надпись (main_text) и что в ней лежит (main_items): «link:N» — строка ссылок с нуля,
 * «contact:ID» — человек. Одно — кнопка срабатывает сразу, несколько — открывает список.
 */
trait HasContactWays
{
    /**
     * Ссылки — строки редактора [{text, type, value}]: значения приводятся к единому виду, пустые строки отбрасываются.
     * Основная кнопка не ссылается на строки ссылок, которых больше нет. Людей проверяет форма:
     * связь с ними сохраняется уже после записи, а отвязанного человека сайт просто не покажет.
     */
    public static function bootHasContactWays(): void
    {
        static::saving(function (self $model) {
            if ($model->isDirty('links')) {
                $model->links = ContactWay::rows($model->links, 'text');
            }

            $links = $model->links ?? [];

            $model->main_items = array_filter($model->main_items, fn (string $item) => ! preg_match('/^link:(\d+)$/', $item, $match)
                || isset($links[(int) $match[1]]));
            $model->main_text = trim((string) $model->main_text) ?: null;
        });
    }

    /**
     * Люди из справочника. Значения не копируются: поменяли номер в справочнике — он поменялся везде.
     *
     * @return BelongsToMany<Contact, $this>
     */
    public function contacts(): BelongsToMany
    {
        return $this->belongsToMany(Contact::class)->orderBy('name');
    }

    /**
     * Что лежит в основной кнопке: список «link:N» и «contact:ID». Форма присылает массив или пустую строку,
     * когда ничего не отмечено.
     */
    protected function mainItems(): Attribute
    {
        return Attribute::make(
            get: fn (?string $value) => json_decode($value ?? '[]', true) ?: [],
            set: function (mixed $value) {
                $items = is_string($value) ? (json_decode($value, true) ?? []) : (array) $value;
                $items = array_values(array_unique(array_filter($items, fn (mixed $item) => is_string($item)
                    && preg_match('/^(link|contact):\d+$/', $item))));

                return ['main_items' => $items === [] ? null : json_encode($items)];
            },
        );
    }
}
