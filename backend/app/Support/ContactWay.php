<?php

namespace App\Support;

use App\Enums\ContactWayType;

/**
 * Способ связи в админке — строка редактора: тип и значение, как получится: «+7 921 000-12-34», «@ник», «vk.com/ник»,
 * «t.me/ник». Тип редактор подбирает по значению сам, а сотрудник может уточнить: номер — для WhatsApp или Telegram,
 * ник — во ВКонтакте. Хранятся как {type, value} в едином виде, на сайт уходят с готовой ссылкой:
 * tel:, https://t.me/…, https://wa.me/…, mailto:.
 */
final class ContactWay
{
    /**
     * Способ связи по значению; не похоже ни на что — null. hint — выбранный тип: с ним номер становится
     * WhatsApp или Telegram, а ник без «@» — Telegram или ВКонтакте.
     *
     * @return array{type: string, value: string}|null
     */
    public static function parse(string $value, ?ContactWayType $hint = null): ?array
    {
        $value = trim($value);

        if ($value === '') {
            return null;
        }

        if (filter_var($value, FILTER_VALIDATE_EMAIL)) {
            return self::way(ContactWayType::Email, $value);
        }

        $url = self::url($value);

        if ($url !== null) {
            return self::fromUrl($url);
        }

        if (str_starts_with($value, '@')) {
            return $hint === ContactWayType::Vk ? self::vk(substr($value, 1)) : self::telegram($value);
        }

        if (Phone::isValid($value)) {
            $type = in_array($hint, [ContactWayType::Telegram, ContactWayType::Whatsapp], true) ? $hint : ContactWayType::Phone;

            return self::way($type, Phone::format($value));
        }

        return match ($hint) {
            ContactWayType::Telegram => self::telegram($value),
            ContactWayType::Vk => self::vk($value),
            default => null,
        };
    }

    /**
     * Значение выбранного типа: не подходит к нему — null. Без типа он определяется по значению.
     * Обычной ссылкой можно дать любой адрес, даже t.me/… или vk.com/….
     *
     * @return array{type: string, value: string}|null
     */
    public static function parseAs(?string $type, string $value): ?array
    {
        $type = ContactWayType::tryFrom((string) $type);
        $way = self::parse($value, $type);

        if ($type === null || $way === null || $way['type'] === $type->value) {
            return $way;
        }

        $url = $type === ContactWayType::Link ? self::url(trim($value)) : null;

        return $url !== null && StreamLinks::isUrl($url) ? self::way(ContactWayType::Link, $url) : null;
    }

    /**
     * Строки редактора способов связи в виде для базы: у ссылок объявления — [{text, type, value}],
     * у человека — [{type, value, note}] ($label — 'text' или 'note'). Пустые и неразобранные строки
     * пропускаются, у ссылок — ещё и без текста: форма такие не пропустит, но и из сидера они не попадут в базу.
     *
     * @return list<array<string, ?string>>
     */
    public static function rows(mixed $rows, string $label): array
    {
        $result = [];

        foreach (is_array($rows) ? $rows : [] as $row) {
            if (! is_array($row)) {
                continue;
            }

            $text = trim((string) ($row[$label] ?? ''));
            $way = self::parseAs($row['type'] ?? null, (string) ($row['value'] ?? ''));

            if ($way === null || ($label === 'text' && $text === '')) {
                continue;
            }

            $result[] = $label === 'text' ? ['text' => $text, ...$way] : [...$way, 'note' => $text === '' ? null : $text];
        }

        return $result;
    }

    /**
     * Способ для сайта: тип, что показать (номер, ник, адрес; у Max и ссылок-приглашений — null) и ссылка.
     *
     * @param  array{type: string, value: string}  $way
     * @return array{type: string, value: ?string, url: string}|null
     */
    public static function present(array $way): ?array
    {
        $type = ContactWayType::tryFrom($way['type'] ?? '');
        $value = (string) ($way['value'] ?? '');
        $digits = self::phoneDigits($value);

        [$shown, $url] = match ($type) {
            ContactWayType::Phone => [$value, Phone::tel($value)],
            ContactWayType::Telegram => match (true) {
                $digits !== null => [$value, 'https://t.me/+'.$digits],
                str_starts_with($value, '@') => [$value, 'https://t.me/'.substr($value, 1)],
                default => [null, $value],
            },
            ContactWayType::Whatsapp => $digits !== null ? [$value, 'https://wa.me/'.$digits] : [null, $value],
            ContactWayType::Vk => [preg_replace('#^https?://(www\.|m\.)?#i', '', $value), $value],
            ContactWayType::Email => [$value, 'mailto:'.$value],
            ContactWayType::Link => [preg_replace('#^www\.#i', '', (string) parse_url($value, PHP_URL_HOST)), $value],
            ContactWayType::Max, null => [null, $value],
        };

        if ($type === null || $url === null || $url === '') {
            return null;
        }

        return ['type' => $type->value, 'value' => $shown, 'url' => $url];
    }

    /**
     * Адрес сайта с https:// или без; не похоже на адрес — null.
     */
    private static function url(string $value): ?string
    {
        if (! preg_match('#^(https?://)?([\w-]+\.)+[a-z]{2,}([/?\#]\S*)?$#iu', $value)) {
            return null;
        }

        return preg_match('#^https?://#i', $value) ? $value : 'https://'.$value;
    }

    /**
     * Ссылка: Telegram, WhatsApp, Max и ВКонтакте узнаются по домену, остальное — обычная ссылка.
     *
     * @return array{type: string, value: string}|null
     */
    private static function fromUrl(string $url): ?array
    {
        if (! StreamLinks::isUrl($url)) {
            return null;
        }

        $host = preg_replace('/^(www|m)\./', '', mb_strtolower((string) parse_url($url, PHP_URL_HOST)));
        $path = trim((string) parse_url($url, PHP_URL_PATH), '/');

        return match ($host) {
            't.me', 'telegram.me' => preg_match('/^\+?\d{10,15}$/', $path) && Phone::isValid('+'.ltrim($path, '+'))
                ? self::way(ContactWayType::Telegram, Phone::format('+'.ltrim($path, '+')))
                : self::telegram($url) ?? self::way(ContactWayType::Telegram, $url),
            'wa.me', 'api.whatsapp.com', 'whatsapp.com', 'chat.whatsapp.com' => preg_match('/^\d{10,15}$/', $path) && Phone::isValid('+'.$path)
                ? self::way(ContactWayType::Whatsapp, Phone::format('+'.$path))
                : self::way(ContactWayType::Whatsapp, $url),
            'max.ru' => self::way(ContactWayType::Max, $url),
            'vk.com', 'vk.ru' => $path === '' ? null : self::way(ContactWayType::Vk, 'https://vk.com/'.$path),
            default => self::way(ContactWayType::Link, $url),
        };
    }

    /**
     * Ник Telegram («@ник», «ник» или ссылка на него) в едином виде «@ник».
     *
     * @return array{type: string, value: string}|null
     */
    private static function telegram(string $value): ?array
    {
        $username = Telegram::username($value);

        return $username === null ? null : self::way(ContactWayType::Telegram, $username);
    }

    /**
     * Страница ВКонтакте по короткому имени или id: «anna», «id123».
     *
     * @return array{type: string, value: string}|null
     */
    private static function vk(string $name): ?array
    {
        return preg_match('/^[A-Za-z0-9_.]{2,32}$/', $name) ? self::way(ContactWayType::Vk, 'https://vk.com/'.$name) : null;
    }

    /**
     * Цифры номера с кодом страны для ссылок мессенджеров («79210001234»); не номер — null.
     */
    private static function phoneDigits(string $value): ?string
    {
        return Phone::isValid($value) ? substr((string) Phone::tel($value), strlen('tel:+')) : null;
    }

    /**
     * @return array{type: string, value: string}
     */
    private static function way(ContactWayType $type, string $value): array
    {
        return ['type' => $type->value, 'value' => $value];
    }
}
