<?php

namespace Tests\Unit;

use App\Support\Telegram;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class TelegramTest extends TestCase
{
    /**
     * @return array<string, array{string}>
     */
    public static function accounts(): array
    {
        return [
            'с собачкой' => ['@pg_church'],
            'без собачки' => ['pg_church'],
            'ссылкой' => ['https://t.me/pg_church'],
            'ссылкой без https и со слешем' => ['t.me/pg_church/'],
            'старым доменом и с пробелами' => [' https://telegram.me/pg_church '],
        ];
    }

    #[DataProvider('accounts')]
    public function test_normalizes_username_and_link(string $input): void
    {
        $this->assertSame('@pg_church', Telegram::username($input));
        $this->assertSame('https://t.me/pg_church', Telegram::href($input));
        $this->assertTrue(Telegram::isValid($input));
    }

    public function test_rejects_what_is_not_a_username(): void
    {
        foreach (['', 'пг_церковь', '@abc', 'https://t.me/+invite', 'https://vk.com/pg_church', 'pg church'] as $value) {
            $this->assertNull(Telegram::username($value), $value);
            $this->assertNull(Telegram::href($value), $value);
        }
    }
}
