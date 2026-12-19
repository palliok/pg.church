<?php

namespace App\Models;

use App\Enums\SettingType;
use App\Services\Push\PushSender;
use App\Support\PhoneList;
use App\Support\StreamLinks;
use App\Support\Telegram;
use Backpack\CRUD\app\Models\Traits\CrudTrait;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;

#[Fillable(['key', 'group', 'label', 'type', 'value', 'hint', 'sort'])]
class Setting extends Model
{
    use CrudTrait;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'type' => SettingType::class,
        ];
    }

    /**
     * Телефоны хранятся JSON-ом в едином виде «+7 (911) 123-45-67», аккаунт Telegram — «@username», как бы их ни ввели.
     * Появилась первая ссылка на трансляцию (из админки или от Telegram-бота) — подписчикам
     * уходит «В эфире». Рассылка — после ответа, чтобы бот и админка не ждали push-сервисы.
     */
    protected static function booted(): void
    {
        static::saving(function (self $setting) {
            if ($setting->type === SettingType::PhoneList) {
                $setting->value = PhoneList::serialize($setting->value);
            }

            if ($setting->type === SettingType::Telegram) {
                $setting->value = Telegram::username($setting->value);
            }
        });

        static::saved(function (self $setting) {
            if ($setting->key === 'stream_links'
                && StreamLinks::parse($setting->getOriginal('value')) === []
                && StreamLinks::parse($setting->value) !== []) {
                dispatch(fn () => app(PushSender::class)->live())->afterResponse();
            }
        });
    }

    /**
     * Все настройки в виде «ключ => значение»; булевы приведены к bool.
     *
     * @return Collection<string, string|bool|null>
     */
    public static function values(): Collection
    {
        return static::query()->get()->mapWithKeys(fn (self $setting) => [
            $setting->key => $setting->type === SettingType::Boolean
                ? filter_var($setting->value, FILTER_VALIDATE_BOOLEAN)
                : $setting->value,
        ]);
    }
}
