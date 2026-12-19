<?php

namespace App\Enums;

enum SettingType: string
{
    case Text = 'text';
    case Textarea = 'textarea';
    case Url = 'url';
    case Email = 'email';
    case Boolean = 'boolean';
    /** Несколько телефонов с подписями: в админке — строки редактора способов связи, хранятся JSON-ом (App\Support\PhoneList). */
    case PhoneList = 'phone_list';
    /** Аккаунт Telegram: принимает ник или ссылку t.me, хранится как «@username». */
    case Telegram = 'telegram';
    /** Несколько ссылок, по одной на строке. */
    case UrlList = 'url_list';

    /**
     * Тип поля Backpack, которым редактируется значение.
     */
    public function fieldType(): string
    {
        return match ($this) {
            self::Boolean => 'switch',
            self::UrlList => 'textarea',
            self::PhoneList => 'contact_ways',
            self::Telegram => 'text',
            default => $this->value,
        };
    }
}
