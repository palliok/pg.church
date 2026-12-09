<?php

namespace App\Support;

/**
 * Аккаунты Telegram. В админке ник пишут по-разному — «@ник», «ник», ссылкой t.me/ник, —
 * хранится он в едином виде «@ник», а на сайт уходит ещё и ссылкой.
 */
final class Telegram
{
    public const array INPUT_ATTRIBUTES = ['placeholder' => '@username', 'spellcheck' => 'false', 'autocapitalize' => 'off'];

    /**
     * Ник в едином виде: «https://t.me/pg_church/», «pg_church» → «@pg_church». Не ник — null.
     */
    public static function username(?string $value): ?string
    {
        $name = preg_replace('#^(https?://)?(www\.)?(t|telegram)\.me/|^@#i', '', trim((string) $value));
        $name = rtrim((string) $name, '/');

        // Ник в Telegram — 5–32 латинских буквы, цифры и «_» (старые бывают и из 4).
        return preg_match('/^[A-Za-z0-9_]{4,32}$/', $name) ? '@'.$name : null;
    }

    /**
     * Ссылка на аккаунт: «https://t.me/pg_church».
     */
    public static function href(?string $value): ?string
    {
        $username = self::username($value);

        return $username === null ? null : 'https://t.me/'.substr($username, 1);
    }

    /**
     * Можно ли понять, какой это аккаунт.
     */
    public static function isValid(string $value): bool
    {
        return self::username($value) !== null;
    }
}
