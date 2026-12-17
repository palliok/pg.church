<?php

namespace App\Enums;

/**
 * Способ связи: у человека из справочника «Контакты» и в строках «Ссылки и телефоны» объявлений и событий.
 */
enum ContactWayType: string
{
    case Phone = 'phone';
    case Telegram = 'telegram';
    case Whatsapp = 'whatsapp';
    case Max = 'max';
    case Vk = 'vk';
    case Email = 'email';
    case Link = 'link';

    public function label(): string
    {
        return match ($this) {
            self::Phone => 'Телефон',
            self::Telegram => 'Telegram',
            self::Whatsapp => 'WhatsApp',
            self::Max => 'Max',
            self::Vk => 'ВКонтакте',
            self::Email => 'Почта',
            self::Link => 'Ссылка',
        };
    }
}
