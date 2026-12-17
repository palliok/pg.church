<?php

namespace Tests\Unit;

use App\Support\ContactWay;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class ContactWayTest extends TestCase
{
    /**
     * Строка редактора [выбранный тип (null — не выбран), значение] => [тип, что показать на сайте, ссылка].
     *
     * @return array<string, array{?string, string, string, ?string, string}>
     */
    public static function rows(): array
    {
        return [
            'телефон как попало' => [null, '8 921 000 12 34', 'phone', '+7 (921) 000-12-34', 'tel:+79210001234'],
            'телефон другой страны' => ['phone', '+996 555 123 456', 'phone', '+996 555 123 456', 'tel:+996555123456'],
            'ник Telegram' => [null, '@anna_pg', 'telegram', '@anna_pg', 'https://t.me/anna_pg'],
            'ник Telegram без @' => ['telegram', 'anna_pg', 'telegram', '@anna_pg', 'https://t.me/anna_pg'],
            'ссылка на Telegram' => [null, 't.me/anna_pg', 'telegram', '@anna_pg', 'https://t.me/anna_pg'],
            'Telegram по номеру' => ['telegram', '+7 921 000-12-34', 'telegram', '+7 (921) 000-12-34', 'https://t.me/+79210001234'],
            'приглашение в чат Telegram' => [null, 'https://t.me/+AbCdEf123', 'telegram', null, 'https://t.me/+AbCdEf123'],
            'WhatsApp по номеру' => ['whatsapp', '89210001234', 'whatsapp', '+7 (921) 000-12-34', 'https://wa.me/79210001234'],
            'WhatsApp ссылкой' => [null, 'https://wa.me/79210001234', 'whatsapp', '+7 (921) 000-12-34', 'https://wa.me/79210001234'],
            'Max' => ['max', 'https://max.ru/u/f9LHodD0cOI', 'max', null, 'https://max.ru/u/f9LHodD0cOI'],
            'ВКонтакте ссылкой' => [null, 'vk.com/anna.pg', 'vk', 'vk.com/anna.pg', 'https://vk.com/anna.pg'],
            'ВКонтакте ником' => ['vk', '@anna', 'vk', 'vk.com/anna', 'https://vk.com/anna'],
            'почта' => ['email', 'anna@example.com', 'email', 'anna@example.com', 'mailto:anna@example.com'],
            'ссылка без https' => ['link', 'forms.yandex.ru/u/123', 'link', 'forms.yandex.ru', 'https://forms.yandex.ru/u/123'],
            'Telegram обычной ссылкой' => ['link', 'https://t.me/district_pg', 'link', 't.me', 'https://t.me/district_pg'],
        ];
    }

    #[DataProvider('rows')]
    public function test_recognizes_way_and_builds_link(?string $chosen, string $value, string $type, ?string $shown, string $url): void
    {
        $way = ContactWay::parseAs($chosen, $value);

        $this->assertSame(['type' => $type, 'value' => $shown, 'url' => $url], ContactWay::present($way));
        // Сохранённое значение при повторном разборе не меняется: строку можно пересохранять.
        $this->assertSame($way, ContactWay::parseAs($way['type'], $way['value']));
    }

    public function test_rejects_value_that_does_not_fit_type(): void
    {
        $rejected = [
            [null, ''], [null, 'позвоните Анне'], [null, '12345'], [null, '@abc'], [null, 'javascript:alert(1)'], [null, 'vk.com/'],
            ['phone', '@anna_pg'], ['telegram', 'пг'], ['whatsapp', '@anna_pg'], ['max', '89210001234'], ['email', 'anna'], ['link', '+7 921 000-12-34'],
        ];

        foreach ($rejected as [$type, $value]) {
            $this->assertNull(ContactWay::parseAs($type, $value), "{$type}: {$value}");
        }
    }

    public function test_editor_rows_skip_blank_ones_and_links_need_text(): void
    {
        $this->assertSame(
            [['text' => 'Запись', 'type' => 'phone', 'value' => '+7 (921) 000-12-34']],
            ContactWay::rows([
                ['text' => ' Запись ', 'type' => 'phone', 'value' => '+7 921 000-12-34'],
                ['text' => '', 'type' => 'phone', 'value' => '+7 911 000-45-67'],
                ['text' => '', 'type' => 'link', 'value' => ''],
                'не строка',
            ], 'text'),
        );

        $this->assertSame([
            ['type' => 'phone', 'value' => '+7 (812) 000-00-11', 'note' => 'офис'],
            ['type' => 'whatsapp', 'value' => '+7 (921) 000-12-34', 'note' => null],
        ], ContactWay::rows([
            ['type' => 'phone', 'value' => '+7 812 000-00-11', 'note' => 'офис'],
            ['type' => 'whatsapp', 'value' => '+7 921 000-12-34', 'note' => ' '],
        ], 'note'));
    }
}
