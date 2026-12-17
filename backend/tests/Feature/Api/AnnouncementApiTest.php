<?php

namespace Tests\Feature\Api;

use App\Enums\AnnouncementWhen;
use App\Models\Announcement;
use App\Models\Contact;
use App\Models\Event;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AnnouncementApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_returns_announcement_in_frontend_format(): void
    {
        $this->travelTo('2026-11-03 12:00');
        $marina = Contact::query()->create(['name' => 'Марина', 'role' => 'детское служение', 'channels' => [
            ['value' => '8 911 000-45-67'],
            ['type' => 'whatsapp', 'value' => '8 911 000-45-67'],
        ]]);

        $announcement = Announcement::query()->create([
            'title' => 'Запись в детский лагерь',
            'body' => 'Мест: 30.',
            'important' => true,
            'when_type' => 'date',
            'event_date' => '2026-11-15',
            'event_date_end' => '2026-11-21',
            'when_note' => 'С 10:00',
            'place' => 'База «Сосновый бор»',
            'links' => [
                ['text' => 'Анкета', 'value' => 'https://forms.yandex.ru/'],
                ['text' => 'Запись по телефону', 'value' => '8 921 000-12-34'],
            ],
            'main_items' => ['link:0'],
            'published_at' => '2026-11-01 10:00',
        ]);
        $announcement->contacts()->attach($marina);

        $this->getJson('/api/v1/announcements')
            ->assertOk()
            ->assertExactJson(['data' => [[
                'id' => $announcement->id,
                'title' => 'Запись в детский лагерь',
                'body' => 'Мест: 30.',
                'important' => true,
                'isMain' => false,
                'publishedAt' => '2026-11-01T10:00:00+03:00',
                'eventDate' => '2026-11-15',
                'eventDateEnd' => '2026-11-21',
                'deadline' => null,
                'weekly' => null,
                'event' => null,
                'details' => [
                    ['type' => 'when', 'text' => 'С 10:00'],
                    ['type' => 'where', 'text' => 'База «Сосновый бор»'],
                ],
                'links' => [
                    ['type' => 'phone', 'text' => 'Запись по телефону', 'value' => '+7 (921) 000-12-34', 'url' => 'tel:+79210001234'],
                ],
                'contacts' => [[
                    'type' => 'person', 'id' => $marina->id, 'name' => 'Марина', 'role' => 'детское служение', 'ways' => [
                        ['type' => 'phone', 'text' => null, 'value' => '+7 (911) 000-45-67', 'url' => 'tel:+79110004567'],
                        ['type' => 'whatsapp', 'text' => null, 'value' => '+7 (911) 000-45-67', 'url' => 'https://wa.me/79110004567'],
                    ],
                ]],
                // Своей надписи нет — у кнопки с одной ссылкой её текст.
                'mainButton' => [
                    'text' => 'Анкета',
                    'items' => [['type' => 'link', 'text' => 'Анкета', 'value' => 'forms.yandex.ru', 'url' => 'https://forms.yandex.ru/']],
                ],
            ]]]);
    }

    public function test_main_button_holds_links_and_people_which_are_not_repeated_below(): void
    {
        $andrey = Contact::query()->create(['name' => 'Андрей', 'channels' => [['value' => '8 952 226-55-92']]]);
        $nikolay = Contact::query()->create(['name' => 'Николай', 'channels' => [['value' => '8 951 682-13-81'], ['value' => '@nikolay_pg']]]);
        $oleg = Contact::query()->create(['name' => 'Олег', 'channels' => [['value' => '8 905 000-78-90']]]);
        $meeting = Announcement::query()->create([
            'title' => 'Встреча района',
            'links' => [['text' => 'Анкета', 'value' => 'https://forms.yandex.ru/'], ['text' => 'Чат', 'value' => 't.me/district_pg']],
            'main_text' => 'Регистрация', 'main_items' => ['contact:'.$nikolay->id, 'link:0', 'contact:'.$andrey->id],
            'published_at' => now()->subDay(),
        ]);
        $meeting->contacts()->attach([$andrey->id, $nikolay->id, $oleg->id]);
        $call = Announcement::query()->create(['title' => 'Волонтёры', 'main_items' => ['contact:'.$oleg->id]]);
        $call->contacts()->attach($oleg);

        $this->getJson('/api/v1/announcements')
            ->assertOk()
            // Одна персона в кнопке без своей надписи — кнопка с её именем.
            ->assertJsonPath('data.0.mainButton.text', 'Олег')
            ->assertJsonPath('data.0.mainButton.items.*.id', [$oleg->id])
            ->assertJsonPath('data.0.contacts', [])
            ->assertJsonPath('data.1.mainButton.text', 'Регистрация')
            ->assertJsonPath('data.1.mainButton.items.*.type', ['person', 'link', 'person'])
            ->assertJsonPath('data.1.mainButton.items.0.ways.1', ['type' => 'telegram', 'text' => null, 'value' => '@nikolay_pg', 'url' => 'https://t.me/nikolay_pg'])
            ->assertJsonPath('data.1.links', [['type' => 'telegram', 'text' => 'Чат', 'value' => '@district_pg', 'url' => 'https://t.me/district_pg']])
            ->assertJsonPath('data.1.contacts.*.name', ['Олег']);
    }

    public function test_person_removed_from_directory_drops_out_of_button(): void
    {
        $anna = Contact::query()->create(['name' => 'Анна', 'channels' => [['value' => '+7 921 000-12-34']]]);
        $announcement = Announcement::query()->create(['title' => 'Сбор вещей', 'main_items' => ['contact:'.$anna->id]]);
        $announcement->contacts()->attach($anna);

        $anna->delete();

        $this->getJson('/api/v1/announcements')
            ->assertOk()
            ->assertJsonPath('data.0.contacts', [])
            ->assertJsonPath('data.0.mainButton', null);
    }

    public function test_linked_event_replaces_own_day_and_place(): void
    {
        $this->travelTo('2026-11-03 12:00');

        $event = Event::query()->create(['title' => 'Молодёжная встреча', 'starts_at' => '2026-11-06 19:00', 'place' => 'Молодёжный зал']);
        Announcement::query()->create([
            'title' => 'Изучение Библии', 'when_type' => 'weekly', 'weekday' => 5, 'weekly_time' => '19:00',
            'when_note' => 'После служения', 'place' => 'Малый зал', 'event_id' => $event->id,
        ]);

        $this->getJson('/api/v1/announcements')
            ->assertOk()
            ->assertJsonPath('data.0.weekly', null)
            ->assertJsonPath('data.0.eventDate', null)
            ->assertJsonPath('data.0.event.id', $event->id)
            ->assertJsonPath('data.0.event.title', 'Молодёжная встреча')
            ->assertJsonPath('data.0.details', [['type' => 'when', 'text' => 'После служения']])
            ->assertJsonPath('data.0.contacts', []);
    }

    public function test_returns_only_visible_announcements_newest_first(): void
    {
        $this->travelTo('2026-11-03 12:00');

        $past = Event::query()->create(['title' => 'Прошло', 'starts_at' => '2026-11-02 11:00']);
        $upcoming = Event::query()->create(['title' => 'Будет', 'starts_at' => '2026-11-08 11:00']);
        $hidden = Event::query()->create(['title' => 'Скрыто', 'starts_at' => '2026-11-08 11:00', 'is_published' => false]);

        $visible = fn (string $title, int $daysAgo, array $fields = []) => Announcement::query()->create([
            'title' => $title, 'published_at' => now()->subDays($daysAgo), ...$fields,
        ]);

        $visible('Без даты', 1);
        $visible('Последний день события сегодня', 2, ['when_type' => 'date', 'event_date' => '2026-11-01', 'event_date_end' => '2026-11-03']);
        $visible('Срок сегодня', 3, ['when_type' => 'until', 'deadline' => '2026-11-03']);
        $visible('Каждую неделю', 4, ['when_type' => 'weekly', 'weekday' => 3, 'weekly_time' => '19:30']);
        $visible('Событие впереди', 5, ['event_id' => $upcoming->id]);
        $visible('Событие скрыто', 6, ['event_id' => $hidden->id]);
        $visible('Продлено вручную', 7, ['when_type' => 'until', 'deadline' => '2026-10-30', 'visible_until' => '2026-11-03']);

        $visible('Событие прошло', 1, ['when_type' => 'date', 'event_date' => '2026-11-02']);
        $visible('Срок прошёл', 1, ['when_type' => 'until', 'deadline' => '2026-11-02']);
        $visible('Связанное событие прошло', 1, ['event_id' => $past->id]);
        $visible('Снято вручную', 1, ['visible_until' => '2026-11-02']);
        $visible('Черновик', 1, ['is_published' => false]);
        $visible('Отложено', -1);

        $response = $this->getJson('/api/v1/announcements')->assertOk();

        $this->assertSame([
            'Без даты', 'Последний день события сегодня', 'Срок сегодня', 'Каждую неделю',
            'Событие впереди', 'Событие скрыто', 'Продлено вручную',
        ], array_column($response->json('data'), 'title'));
        $response->assertJsonPath('data.5.event', null);
    }

    public function test_announcement_without_date_expires_after_deleted_event_day(): void
    {
        $this->travelTo('2026-11-03 12:00');

        $event = Event::query()->create(['title' => 'Богослужение', 'starts_at' => '2026-11-08 11:00']);
        $announcement = Announcement::query()->create(['title' => 'Собрание', 'event_id' => $event->id]);

        // Событие пропало из календаря при синхронизации.
        $event->delete();

        $announcement->refresh();
        $this->assertNull($announcement->event_id);
        $this->assertSame('2026-11-08', $announcement->visible_until->toDateString());

        $this->travelTo('2026-11-09 12:00');
        $this->getJson('/api/v1/announcements')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_admin_creates_announcement(): void
    {
        $this->actingAs(User::factory()->create(), backpack_guard_name());
        $anna = Contact::query()->create(['name' => 'Анна', 'channels' => [['value' => '+7 921 000-12-34']]]);

        $this->post('/admin/announcement', [
            'title' => 'Молитвенная неделя',
            'when_type' => 'weekly',
            'weekday' => '3',
            'weekly_time' => '19:30',
            // Даты другого типа, оставшиеся в форме после переключения, не проверяются и не сохраняются.
            'event_date' => '2026-11-15',
            'event_date_end' => '2026-11-01',
            'deadline' => '2026-11-20',
            // Пустая строка редактора не считается; номер отмечен для WhatsApp.
            'links' => [
                ['text' => 'Чат', 'type' => 'telegram', 'value' => 'https://t.me/chat'],
                ['text' => '', 'type' => 'phone', 'value' => ''],
                ['text' => 'Запись', 'type' => 'whatsapp', 'value' => '8 911 000-45-67'],
            ],
            'contacts' => [(string) $anna->id],
            'main_items' => ['link:1', 'contact:'.$anna->id],
            'main_text' => ' Записаться ',
            'published_at' => '2026-11-03 10:00',
            'is_published' => '1',
        ])->assertRedirect()->assertSessionHasNoErrors();

        $announcement = Announcement::query()->sole();
        $this->assertSame(3, $announcement->weekday);
        $this->assertNull($announcement->event_date);
        $this->assertNull($announcement->deadline);
        $this->assertSame([
            ['text' => 'Чат', 'type' => 'telegram', 'value' => '@chat'],
            ['text' => 'Запись', 'type' => 'whatsapp', 'value' => '+7 (911) 000-45-67'],
        ], $announcement->links);
        $this->assertSame([$anna->id], $announcement->contacts->modelKeys());
        $this->assertSame(['link:1', 'contact:'.$anna->id], $announcement->main_items);
        $this->assertSame('Записаться', $announcement->main_text);
    }

    public function test_admin_keeps_only_note_with_linked_event(): void
    {
        // В списке событий админки — только будущие.
        $this->travelTo('2026-11-03 12:00');
        $this->actingAs(User::factory()->create(), backpack_guard_name());
        $event = Event::query()->create(['title' => 'Богослужение', 'starts_at' => '2026-11-08 11:00']);

        // Свои «когда» и место остались в скрытой части формы: с событием они не проверяются и не сохраняются.
        $this->post('/admin/announcement', [
            'title' => 'Членское собрание', 'event_id' => (string) $event->id,
            'when_type' => 'until', 'deadline' => '', 'when_note' => 'После служения', 'place' => 'Главный зал',
            'published_at' => '2026-11-03 10:00', 'is_published' => '1',
        ])->assertRedirect()->assertSessionHasNoErrors();

        $announcement = Announcement::query()->sole();
        $this->assertSame(AnnouncementWhen::None, $announcement->when_type);
        $this->assertNull($announcement->deadline);
        $this->assertNull($announcement->place);
        $this->assertSame('После служения', $announcement->when_note);
    }

    public function test_only_one_announcement_is_main(): void
    {
        $this->actingAs(User::factory()->create(), backpack_guard_name());

        $first = Announcement::query()->create(['title' => 'Лагерь', 'is_main' => true, 'published_at' => '2026-11-01 10:00']);
        $second = Announcement::query()->create(['title' => 'Пикник', 'published_at' => '2026-11-02 10:00']);

        $this->put("/admin/announcement/{$second->id}", [
            'id' => $second->id,
            'title' => 'Пикник',
            'when_type' => 'none',
            'published_at' => '2026-11-02 10:00',
            'is_published' => '1',
            'is_main' => '1',
        ])->assertRedirect()->assertSessionHasNoErrors();

        $this->assertFalse($first->fresh()->is_main);
        $this->assertTrue($second->fresh()->is_main);

        $this->getJson('/api/v1/announcements')
            ->assertJsonPath('data.*.title', ['Пикник', 'Лагерь'])
            ->assertJsonPath('data.*.isMain', [true, false]);
    }

    public function test_admin_main_button_holds_only_what_is_in_the_form(): void
    {
        $this->actingAs(User::factory()->create(), backpack_guard_name());
        $anna = Contact::query()->create(['name' => 'Анна', 'channels' => [['value' => '+7 921 000-12-34']]]);
        $form = [
            'title' => 'Запись', 'when_type' => 'none', 'published_at' => '2026-11-03 10:00',
            'links' => [['text' => 'Анкета', 'type' => 'link', 'value' => 'https://forms.yandex.ru/']],
        ];

        // Человек отмечен в кнопке, но не выбран в «Людях»; ссылки 2 нет.
        foreach (['contact:'.$anna->id, 'link:1'] as $item) {
            $this->post('/admin/announcement', [...$form, 'main_items' => [$item]])
                ->assertSessionHasErrors(['main_items' => 'В поле «Основная кнопка: что в ней» отмечено то, чего уже нет в «Ссылках и телефонах» или «Людях».']);
        }

        // В кнопке несколько вариантов — без надписи непонятно, что она делает.
        $this->post('/admin/announcement', [...$form, 'contacts' => [(string) $anna->id], 'main_items' => ['link:0', 'contact:'.$anna->id]])
            ->assertSessionHasErrors(['main_text' => 'Поле «Основная кнопка: надпись» обязательно для заполнения.']);

        $this->assertDatabaseCount('announcements', 0);
    }

    public function test_admin_rejects_incomplete_announcement(): void
    {
        $this->actingAs(User::factory()->create(), backpack_guard_name());

        $this->post('/admin/announcement', [
            'title' => 'Сбор вещей',
            'when_type' => 'until',
            'links' => [
                ['text' => 'Анкета', 'type' => 'link', 'value' => 'https://forms.yandex.ru/'],
                ['text' => 'Написать', 'type' => 'link', 'value' => 'javascript:alert(1)'],
            ],
            'published_at' => '2026-11-03 10:00',
        ])->assertSessionHasErrors([
            'deadline',
            'links' => 'Строка 2 поля «Ссылки и телефоны» — «javascript:alert(1)» — не подходит для типа «Ссылка» (пример: https://…).',
        ]);

        $this->assertDatabaseCount('announcements', 0);
    }
}
