<?php

namespace Tests\Feature\Admin;

use App\Enums\EventColor;
use App\Enums\PostType;
use App\Models\Announcement;
use App\Models\CalendarSource;
use App\Models\Contact;
use App\Models\DonationAccount;
use App\Models\DutyShift;
use App\Models\Event;
use App\Models\Minister;
use App\Models\Place;
use App\Models\Post;
use App\Models\Sermon;
use App\Models\Setting;
use App\Models\Song;
use App\Models\SongCategory;
use App\Models\SongVariant;
use App\Models\Story;
use App\Models\StoryPanel;
use App\Models\Tag;
use App\Models\User;
use Database\Seeders\DemoContentSeeder;
use Database\Seeders\DonationAccountSeeder;
use Database\Seeders\SettingSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class AdminPanelTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = User::factory()->create(['email' => 'admin@example.com']);
    }

    /**
     * @return array<string, array{string, class-string, bool}>
     */
    public static function crudPanels(): array
    {
        return [
            'event' => ['event', Event::class, true],
            'calendar-source' => ['calendar-source', CalendarSource::class, true],
            'sermon' => ['sermon', Sermon::class, true],
            'minister' => ['minister', Minister::class, true],
            'duty-shift' => ['duty-shift', DutyShift::class, true],
            'song' => ['song', Song::class, true],
            'song-variant' => ['song-variant', SongVariant::class, true],
            'song-category' => ['song-category', SongCategory::class, true],
            'post' => ['post', Post::class, true],
            'tag' => ['tag', Tag::class, true],
            'story' => ['story', Story::class, true],
            'story-panel' => ['story-panel', StoryPanel::class, true],
            'announcement' => ['announcement', Announcement::class, true],
            'place' => ['place', Place::class, true],
            'contact' => ['contact', Contact::class, true],
            'donation-account' => ['donation-account', DonationAccount::class, true],
            'setting' => ['setting', Setting::class, false],
            'user' => ['user', User::class, true],
        ];
    }

    public function test_guest_is_redirected_to_login(): void
    {
        $this->get('/admin/event')->assertRedirect('/admin/login');
        $this->get('/')->assertRedirect('/admin');
        $this->get('/admin/login')->assertOk();
    }

    public function test_registration_is_closed(): void
    {
        $this->get('/admin/register')->assertForbidden();

        $this->post('/admin/register', [
            'name' => 'Посторонний', 'email' => 'intruder@example.com',
            'password' => 'password123', 'password_confirmation' => 'password123',
        ])->assertForbidden();

        $this->assertDatabaseMissing('users', ['email' => 'intruder@example.com']);
    }

    public function test_admin_can_log_in_with_email_and_password(): void
    {
        $this->post('/admin/login', ['email' => 'admin@example.com', 'password' => 'wrong'])
            ->assertSessionHasErrors('email');

        $this->post('/admin/login', ['email' => 'admin@example.com', 'password' => 'password'])
            ->assertRedirect('/admin/dashboard');

        $this->assertAuthenticatedAs($this->admin, backpack_guard_name());
    }

    #[DataProvider('crudPanels')]
    public function test_crud_pages_render(string $route, string $model, bool $canCreate): void
    {
        $this->seed([SettingSeeder::class, DonationAccountSeeder::class, DemoContentSeeder::class]);
        // Песен в демо-наполнении нет — они загружаются из сборника; здесь хватит одной.
        $category = SongCategory::query()->create(['name' => 'Гимны']);
        Song::query()->create(['number' => 214, 'title' => 'Свят, свят, свят', 'song_category_id' => $category->id])
            ->variants()->create(['letter' => 'а', 'is_default' => true, 'key' => 'E', 'chordpro' => '[E]Свят, свят, свят Гос[A]подь']);
        CalendarSource::query()->create(['name' => 'Календарь служений', 'url' => 'https://calendar.google.com/calendar/ical/secret/basic.ics']);
        Place::query()->create(['name' => 'Главный зал']);
        Contact::query()->create(['name' => 'Андрей', 'channels' => [['value' => '89522265592']]]);
        $this->actingAsAdmin();

        $this->get("/admin/{$route}")->assertOk();

        // Таблица списка подгружается отдельным запросом; заодно проверяем поиск на PostgreSQL.
        foreach (['', 'свят', '214', '2026-10-18'] as $term) {
            $this->postJson("/admin/{$route}/search", [
                'draw' => 1, 'start' => 0, 'length' => 25, 'search' => ['value' => $term],
            ])->assertOk()->assertJsonStructure(['data', 'recordsTotal', 'recordsFiltered']);
        }

        $this->get("/admin/{$route}/{$model::query()->firstOrFail()->getKey()}/edit")->assertOk();
        $this->get("/admin/{$route}/create")->assertStatus($canCreate ? 200 : 405);
    }

    public function test_dashboard_renders_with_menu(): void
    {
        $this->actingAsAdmin();

        $this->get('/admin/dashboard')
            ->assertOk()
            ->assertSee('Сборник песен')
            ->assertSee('Настройки сайта');
    }

    public function test_admin_creates_event_with_hymns(): void
    {
        $this->actingAsAdmin();
        $song = Song::query()->create(['number' => 214, 'title' => 'Радость моя']);
        $song->variants()->create(['letter' => 'а', 'is_default' => true]);
        $variant = $song->variants()->create(['letter' => 'б', 'label' => '3 хор']);

        // В списке гимнов — варианты с буквой и подписью.
        $this->get('/admin/event/create')->assertOk()->assertSee('214б · Радость моя · 3 хор');

        $this->post('/admin/event', [
            'title' => 'Богослужение',
            'starts_at' => '2026-10-18T11:00',
            'place' => 'Главный зал',
            'hymns' => [$variant->id],
            'is_main' => '1',
            'has_stream' => '0',
            'is_published' => '1',
        ])->assertSessionHasNoErrors()->assertRedirect();

        $event = Event::query()->sole();

        $this->assertSame('2026-10-18 11:00', $event->starts_at->format('Y-m-d H:i'));
        $this->assertTrue($event->is_main);
        $this->assertFalse($event->has_stream);
        $this->assertTrue($event->is_published);
        $this->assertSame([$variant->id], $event->hymns->modelKeys());

        // Сообщения об ошибках — на русском и с подписью поля вместо его имени.
        $this->post('/admin/event', ['title' => '', 'starts_at' => 'когда-нибудь'])
            ->assertSessionHasErrors([
                'title' => 'Поле «Название» обязательно для заполнения.',
                'starts_at' => 'Поле «Дата и время начала» должно быть датой.',
            ]);
    }

    public function test_admin_chooses_event_color_or_leaves_it_automatic(): void
    {
        $this->actingAsAdmin();

        $this->get('/admin/event/create')->assertOk()
            ->assertSee('event-color-swatch is-wine', false)
            ->assertSee('Автоматически');

        $this->post('/admin/event', ['title' => 'Концерт хора', 'starts_at' => '2026-10-18T18:00', 'color' => 'wine'])
            ->assertSessionHasNoErrors();
        $this->post('/admin/event', ['title' => 'Хор', 'starts_at' => '2026-10-19T19:00', 'color' => ''])
            ->assertSessionHasNoErrors();
        // Самое длинное значение помещается в колонку.
        $this->post('/admin/event', ['title' => 'Сочельник', 'starts_at' => '2026-12-24T18:00', 'color' => 'christmas-eve'])
            ->assertSessionHasNoErrors();
        $this->assertSame(EventColor::ChristmasEve, Event::query()->where('title', 'Сочельник')->sole()->color);

        $concert = Event::query()->where('title', 'Концерт хора')->sole();
        $this->assertSame(EventColor::Wine, $concert->color);
        $this->assertNull(Event::query()->where('title', 'Хор')->sole()->color);

        // Форма правки показывает выбранный цвет.
        $this->get("/admin/event/{$concert->id}/edit")->assertOk()
            ->assertSee('<input type="hidden" value="wine" name="color" />', false);

        $this->post('/admin/event', ['title' => 'Пикник', 'starts_at' => '2026-10-20T12:00', 'color' => 'green'])
            ->assertSessionHasErrors('color');
    }

    public function test_places_are_suggested_and_people_are_chosen_in_event_and_announcement_forms(): void
    {
        $this->actingAsAdmin();
        Place::query()->create(['name' => 'Лагерь «Сосновый бор»', 'address' => 'Ленинградская обл., пос. Сосново']);
        Contact::query()->create(['name' => 'Мамы в молитве', 'role' => 'сестринское служение', 'channels' => [['value' => '8 981 725 88 09']]]);
        Contact::query()->create(['name' => 'Андрей', 'channels' => [['value' => '8 952 226 55 92']]]);

        $this->get('/admin/event/create')->assertOk()
            ->assertSee('list="directory-places"', false)
            ->assertSee('<option value="Лагерь «Сосновый бор»" label="Ленинградская обл., пос. Сосново"></option>', false)
            ->assertSee('data-contact-ways', false)
            ->assertSee('data-main-button-items', false);

        // Одинаковые имена различаются подписью или первым номером.
        $this->get('/admin/announcement/create')->assertOk()
            ->assertSee('Мамы в молитве · сестринское служение')
            ->assertSee('Андрей · +7 (952) 226-55-92');
    }

    public function test_directory_place_names_are_unique_and_contact_ways_are_recognized(): void
    {
        $this->actingAsAdmin();
        $place = Place::query()->create(['name' => 'Чайная']);

        $this->post('/admin/place', ['name' => 'Чайная'])
            ->assertSessionHasErrors(['name' => 'Такое значение поля «Название» уже используется.']);
        $this->put("/admin/place/{$place->id}", ['id' => $place->id, 'name' => 'Чайная', 'address' => 'ул. Пример, 1'])
            ->assertSessionHasNoErrors();
        $this->assertSame('ул. Пример, 1', $place->fresh()->address);

        $phone = ['type' => 'phone', 'value' => '89522265592', 'note' => ''];

        $this->post('/admin/contact', ['name' => 'Андрей', 'channels' => [$phone, ['type' => 'phone', 'value' => 'позвоните мне', 'note' => '']]])
            ->assertSessionHasErrors(['channels' => 'Строка 2 поля «Как связаться» — «позвоните мне» — не подходит для типа «Телефон» (пример: +7 921 000-12-34).']);
        // Max по номеру не найти — только ссылкой.
        $this->post('/admin/contact', ['name' => 'Андрей', 'channels' => [['type' => 'max', 'value' => '89522265592', 'note' => '']]])
            ->assertSessionHasErrors('channels');
        $this->post('/admin/contact', ['name' => 'Андрей', 'channels' => [['type' => 'phone', 'value' => '', 'note' => '']]])
            ->assertSessionHasErrors(['channels' => 'Добавьте в поле «Как связаться» хотя бы один телефон, ник или ссылку.']);
        $this->post('/admin/contact', ['name' => 'Андрей', 'role' => 'служение района', 'channels' => [
            $phone,
            ['type' => 'whatsapp', 'value' => '+7 812 000-00-11', 'note' => ' рабочий '],
            ['type' => 'telegram', 'value' => 'andrey_pg', 'note' => ''],
            ['type' => 'vk', 'value' => '@andrey.pg', 'note' => ''],
        ]])->assertSessionHasNoErrors();

        // Тип — как выбрал сотрудник, значения — в едином виде.
        $contact = Contact::query()->sole();
        $this->assertSame([
            ['type' => 'phone', 'value' => '+7 (952) 226-55-92', 'note' => null],
            ['type' => 'whatsapp', 'value' => '+7 (812) 000-00-11', 'note' => 'рабочий'],
            ['type' => 'telegram', 'value' => '@andrey_pg', 'note' => null],
            ['type' => 'vk', 'value' => 'https://vk.com/andrey.pg', 'note' => null],
        ], $contact->channels);
    }

    public function test_copied_event_keeps_its_people(): void
    {
        $this->actingAsAdmin();
        $anna = Contact::query()->create(['name' => 'Анна', 'channels' => [['value' => '+7 921 000-12-34']]]);
        $event = Event::query()->create(['title' => 'Лагерь', 'starts_at' => '2026-10-18 11:00', 'main_items' => ['contact:'.$anna->id]]);
        $event->contacts()->attach($anna);

        $this->post("/admin/event/{$event->id}/copy")->assertRedirect();

        $copy = Event::query()->whereKeyNot($event->id)->sole();
        $this->assertSame([$anna->id], $copy->contacts->modelKeys());
        $this->assertSame(['contact:'.$anna->id], $copy->main_items);
    }

    public function test_song_number_must_be_unique_but_can_stay_on_update(): void
    {
        $this->actingAsAdmin();
        $song = Song::query()->create(['number' => 60, 'title' => 'Свят, свят, свят']);

        $this->post('/admin/song', ['number' => 60, 'title' => 'Дубль'])->assertSessionHasErrors('number');
        $this->assertSame(1, Song::query()->count());

        $this->put("/admin/song/{$song->id}", ['id' => $song->id, 'number' => 60, 'title' => 'Свят, свят, свят!'])
            ->assertSessionHasNoErrors()->assertRedirect();

        $this->assertSame('Свят, свят, свят!', $song->fresh()->title);
    }

    public function test_new_song_is_stored_with_first_variant_as_chordpro(): void
    {
        $this->actingAsAdmin();

        $this->post('/admin/song', [
            'number' => 12,
            'title' => 'Свят',
            'label' => '3 хор',
            'key' => 'Am',
            'capo' => '3',
            'lyricist' => 'Иван Проханов',
            'chordpro' => "Куплет 1\r\nAm      E\r\nСвят, свят\r\n\r\nПрипев\r\n[Dm]Тебе по[E]ём",
        ])->assertSessionHasNoErrors()->assertRedirect();

        $variant = Song::query()->sole()->variants()->sole();

        $this->assertSame('а', $variant->letter);
        $this->assertTrue($variant->is_default);
        $this->assertSame('3 хор', $variant->label);
        $this->assertSame('Am', $variant->key);
        $this->assertSame(3, $variant->capo);
        $this->assertSame('Иван Проханов', $variant->lyricist);
        $this->assertNull($variant->composer);
        $this->assertSame("Куплет 1\n[Am]Свят, св[E]ят\n\nПрипев\n[Dm]Тебе по[E]ём", $variant->chordpro);
        $this->assertSame("Свят, свят\n\nТебе поём", $variant->lyrics);

        // Форма варианта показывает сохранённый ChordPro, форма песни — список вариантов.
        $this->get("/admin/song-variant/{$variant->id}/edit")->assertOk()->assertSee('[Am]Свят, св[E]ят', false);
        $this->get("/admin/song/{$variant->song_id}/edit")->assertOk()->assertSee('12а')->assertSee('3 хор');
    }

    public function test_tempo_and_time_are_taken_from_text_unless_filled_in(): void
    {
        $this->actingAsAdmin();
        $song = Song::query()->create(['number' => 61, 'title' => 'Псалом 61']);
        $text = "{tempo: 87}\n{time: 6/8}\n\nКуплет 1\n[Bbm]В Тебе моя душа";

        $this->post('/admin/song-variant', ['song_id' => $song->id, 'letter' => 'а', 'chordpro' => $text])
            ->assertSessionHasNoErrors();
        $this->post('/admin/song-variant', ['song_id' => $song->id, 'letter' => 'б', 'tempo' => '72', 'time' => '3/4', 'chordpro' => $text])
            ->assertSessionHasNoErrors();

        $variants = $song->variants()->orderBy('letter')->get();

        $this->assertSame([87, '6/8'], [$variants[0]->tempo, $variants[0]->time]);
        $this->assertSame([72, '3/4'], [$variants[1]->tempo, $variants[1]->time]);
        // Директивы в текст песни не попадают.
        $this->assertSame('В Тебе моя душа', $variants[0]->lyrics);
    }

    public function test_marking_variant_as_default_unmarks_previous_one(): void
    {
        $this->actingAsAdmin();
        $song = Song::query()->create(['number' => 60, 'title' => 'Свят, свят, свят']);
        $first = $song->variants()->create(['letter' => 'а', 'is_default' => true]);

        $this->post('/admin/song-variant', ['song_id' => $song->id, 'letter' => 'а', 'is_default' => '1'])
            ->assertSessionHasErrors('letter');
        $this->post('/admin/song-variant', ['song_id' => $song->id, 'letter' => 'в', 'capo' => '13', 'time' => '6/8 swing'])
            ->assertSessionHasErrors(['capo', 'time']);

        $this->post('/admin/song-variant', ['song_id' => $song->id, 'letter' => 'б', 'label' => 'PG music', 'is_default' => '1'])
            ->assertSessionHasNoErrors()->assertRedirect();

        $this->assertFalse($first->fresh()->is_default);
        $this->assertSame(['б', 'а'], $song->variants()->defaultFirst()->pluck('letter')->all());

        // Та же буква у другой песни — не повтор.
        $other = Song::query()->create(['number' => 61, 'title' => 'Ты верен']);
        $this->post('/admin/song-variant', ['song_id' => $other->id, 'letter' => 'а', 'is_default' => '0'])
            ->assertSessionHasNoErrors();
    }

    public function test_event_can_have_only_one_sermon(): void
    {
        $this->actingAsAdmin();
        $event = Event::query()->create(['title' => 'Богослужение', 'starts_at' => '2026-10-18 11:00']);

        $this->post('/admin/sermon', ['event_id' => $event->id, 'topic' => 'Надежда'])
            ->assertSessionHasNoErrors()->assertRedirect();
        $this->post('/admin/sermon', ['event_id' => $event->id, 'topic' => 'Вторая'])
            ->assertSessionHasErrors('event_id');

        $sermon = Sermon::query()->sole();

        $this->put("/admin/sermon/{$sermon->id}", ['id' => $sermon->id, 'event_id' => $event->id, 'topic' => 'Надежда, которая не разочаровывает'])
            ->assertSessionHasNoErrors();

        $this->assertSame('Надежда, которая не разочаровывает', $sermon->fresh()->topic);
    }

    public function test_post_cover_is_uploaded_to_public_disk(): void
    {
        Storage::fake('public');
        $this->actingAsAdmin();
        $tag = Tag::query()->create(['name' => 'Вера']);

        $this->post('/admin/post', [
            'type' => 'news',
            'title' => 'Выезд молодёжи',
            'body' => '<p>Текст</p>',
            'image' => UploadedFile::fake()->create('cover.jpg', 120, 'image/jpeg'),
            'tags' => [$tag->id],
            'published_at' => '2026-10-14T12:00',
        ])->assertSessionHasNoErrors()->assertRedirect();

        $post = Post::query()->sole();

        $this->assertSame(PostType::News, $post->type);
        // Сырое значение из базы: внутри запроса админки Backpack отдаёт имя файла без каталога.
        $image = DB::table('posts')->value('image');
        $this->assertStringStartsWith('posts/', $image);
        Storage::disk('public')->assertExists($image);
        $this->assertSame([$tag->id], $post->tags->modelKeys());

        $this->post('/admin/post', ['type' => 'video', 'title' => 'Что-то', 'image' => UploadedFile::fake()->create('virus.exe', 10)])
            ->assertSessionHasErrors(['type', 'image']);
    }

    public function test_donation_account_requisites_are_validated(): void
    {
        $this->actingAsAdmin();

        $valid = [
            'title' => 'На строительство',
            'recipient' => 'МРО Церковь',
            'inn' => '7802038805',
            'kpp' => '780201001',
            'bank_name' => 'ПАО СБЕРБАНК',
            'account' => '40703810555000000365',
            'correspondent_account' => '30101810500000000653',
            'bic' => '044030653',
            'payment_purpose' => 'Пожертвование',
            'sort' => 0,
            'is_published' => '1',
        ];

        $this->post('/admin/donation-account', [
            ...$valid, 'recipient' => '', 'inn' => '78020388', 'kpp' => '78020100A',
            'account' => '4070381055500000036', 'correspondent_account' => '', 'bic' => '04403065 3',
        ])->assertSessionHasErrors([
            'recipient',
            'inn' => 'Поле «ИНН» заполнено в неверном формате.',
            'kpp',
            'account' => 'Поле «Расчётный счёт» должно состоять из 20 цифр.',
            'correspondent_account',
            'bic',
        ]);
        $this->assertSame(0, DonationAccount::query()->count());

        // ИНН предпринимателя — 12 цифр, КПП у него нет.
        $this->post('/admin/donation-account', [...$valid, 'inn' => '780203880512', 'kpp' => ''])
            ->assertSessionHasNoErrors()->assertRedirect();

        $account = DonationAccount::query()->sole();

        $this->assertSame('780203880512', $account->inn);
        $this->assertNull($account->kpp);
        $this->assertSame('40703810555000000365', $account->account);
        $this->assertTrue($account->is_published);
    }

    public function test_admin_adds_calendar_and_it_is_synced_right_away(): void
    {
        $this->actingAsAdmin();
        $ics = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Test//EN\r\nBEGIN:VEVENT\r\nUID:a@example.com\r\n"
            ."SUMMARY:Молитвенная встреча\r\nDTSTART:20991021T160000Z\r\nDTEND:20991021T170000Z\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n";
        // Http::fake() оставляет первую подошедшую заглушку, поэтому ответ меняется через переменную.
        $response = Http::response($ics, 200);
        Http::fake(function () use (&$response) {
            return $response;
        });
        $this->travelTo(now()->setDate(2099, 10, 14));

        $this->post('/admin/calendar-source', ['name' => 'Служения', 'url' => 'ftp://example.com/calendar.ics'])
            ->assertSessionHasErrors(['url' => 'Поле «Ссылка на календарь (iCal)» должно начинаться с одного из следующих значений: https://, http://, webcal://, webcals://.']);

        $this->post('/admin/calendar-source', [
            'name' => 'Служения', 'url' => 'webcal://p01-calendars.icloud.com/published/2/secret', 'is_active' => '1', 'publish_events' => '1',
        ])->assertSessionHasNoErrors()->assertRedirect();

        $source = CalendarSource::query()->sole();
        $this->assertSame('webcal://p01-calendars.icloud.com/published/2/secret', $source->url);
        // Ссылка секретная: в базе она зашифрована.
        $this->assertStringNotContainsString('icloud', DB::table('calendar_sources')->value('url'));
        $this->assertNotNull($source->last_synced_at);
        $this->assertSame('Молитвенная встреча', Event::query()->sole()->title);
        $this->assertStringContainsString('синхронизирован: добавлено 1', implode(' ', session('alert_messages.success') ?? []));

        // Строки таблицы приходят отдельным запросом — в них и кнопка «Синхронизировать».
        $rows = $this->postJson('/admin/calendar-source/search', ['draw' => 1, 'start' => 0, 'length' => 10])->assertOk()->json('data');
        $this->assertStringContainsString("/admin/calendar-source/{$source->id}/sync", implode(' ', $rows[0]));
        $this->assertStringContainsString('p01-calendars.icloud.com', implode(' ', $rows[0]));
        $this->assertStringNotContainsString('secret', implode(' ', $rows[0]));

        // Кнопка «Синхронизировать»: ошибка показывается администратору и сохраняется.
        $response = Http::response('nope', 500);
        $this->from('/admin/calendar-source')->post("/admin/calendar-source/{$source->id}/sync")
            ->assertRedirect('/admin/calendar-source');
        $this->assertStringContainsString('ошибкой 500', implode(' ', session('alert_messages.error') ?? []));
        $this->assertStringContainsString('ошибкой 500', $source->refresh()->last_error);

        // Кнопка из устаревшего списка: календарь уже удалён.
        $this->from('/admin/calendar-source')->post('/admin/calendar-source/999999/sync')
            ->assertRedirect('/admin/calendar-source');
        $this->assertStringContainsString('Календарь не найден', implode(' ', session('alert_messages.error') ?? []));

        // На форме события из календаря — предупреждение, что часть полей обновляется оттуда.
        $this->get('/admin/event/'.Event::query()->sole()->id.'/edit')
            ->assertOk()
            ->assertSee('Событие загружено из календаря «Служения»');
    }

    public function test_list_filters_narrow_the_table(): void
    {
        $this->actingAsAdmin();
        $this->travelTo('2026-10-14 12:00:00');

        $source = CalendarSource::query()->create(['name' => 'Google', 'url' => 'https://example.com/a.ics']);
        Event::query()->create(['title' => 'Прошлое', 'starts_at' => '2026-10-01 11:00']);
        Event::query()->create(['title' => 'Будущее', 'starts_at' => '2026-10-18 11:00']);
        Event::query()->create(['title' => 'Скрытое', 'starts_at' => '2026-10-20 11:00', 'is_published' => false]);
        Event::query()->create(['title' => 'Из Google', 'starts_at' => '2026-10-21 11:00', 'calendar_source_id' => $source->id, 'external_uid' => 'x']);

        Post::query()->create(['type' => PostType::News, 'title' => 'Новость', 'published_at' => '2026-10-01 12:00']);
        Post::query()->create(['type' => PostType::Blog, 'title' => 'Блог', 'published_at' => '2026-10-02 12:00']);
        Post::query()->create(['type' => PostType::Blog, 'title' => 'Отложенный', 'published_at' => '2026-11-01 12:00']);
        Post::query()->create(['type' => PostType::Blog, 'title' => 'Черновик']);

        $hymns = SongCategory::query()->create(['name' => 'Гимны']);
        Song::query()->create(['number' => 1, 'title' => 'С аккордами', 'song_category_id' => $hymns->id])
            ->variants()->createMany([['letter' => 'а', 'chordpro' => 'Свят'], ['letter' => 'б', 'chordpro' => '[Am]Свят']]);
        Song::query()->create(['number' => 2, 'title' => 'Без аккордов', 'song_category_id' => $hymns->id])
            ->variants()->create(['letter' => 'а', 'chordpro' => 'Свят']);
        Song::query()->create(['number' => 3, 'title' => 'Без текста']);

        $this->get('/admin/event')->assertOk()
            ->assertSee('data-list-filters', false)
            ->assertSee('Предстоящие')
            ->assertSee('Созданы на сайте')
            ->assertSee('Google');

        $titles = fn (string $url) => collect($this->postJson($url, ['draw' => 1, 'start' => 0, 'length' => 50])->assertOk()->json('data'))
            ->map(fn (array $row) => trim(strip_tags($row[1])))
            ->sort()->values()->all();

        $this->assertSame(['Будущее', 'Из Google', 'Скрытое'], $titles('/admin/event/search?period=upcoming'));
        $this->assertSame(['Прошлое'], $titles('/admin/event/search?period=past'));
        $this->assertSame(['Скрытое'], $titles('/admin/event/search?published=0'));
        $this->assertSame(['Из Google'], $titles("/admin/event/search?source={$source->id}"));
        $this->assertSame(['Будущее', 'Прошлое', 'Скрытое'], $titles('/admin/event/search?source=site'));
        // Неизвестное значение фильтра игнорируется.
        $this->assertCount(4, $titles('/admin/event/search?period=whenever'));

        $postTitles = fn (string $query) => collect($this->postJson('/admin/post/search?'.$query, ['draw' => 1, 'start' => 0, 'length' => 50])->json('data'))
            ->map(fn (array $row) => trim(strip_tags($row[2])))->sort()->values()->all();

        $this->assertSame(['Блог', 'Отложенный', 'Черновик'], $postTitles('type=blog'));
        $this->assertSame(['Блог', 'Новость'], $postTitles('status=published'));
        $this->assertSame(['Отложенный'], $postTitles('type=blog&status=scheduled'));
        $this->assertSame(['Черновик'], $postTitles('status=draft'));

        $songTitles = fn (string $query) => collect($this->postJson('/admin/song/search?'.$query, ['draw' => 1, 'start' => 0, 'length' => 50])->json('data'))
            ->map(fn (array $row) => trim(strip_tags($row[1])))->sort()->values()->all();

        $this->assertSame(['С аккордами'], $songTitles('chords=1'));
        $this->assertSame(['Без аккордов', 'Без текста'], $songTitles('chords=0'));
        $this->assertSame(['Без текста'], $songTitles('category=none'));
        $this->assertSame(['Без аккордов', 'С аккордами'], $songTitles("category={$hymns->id}"));
    }

    public function test_long_lists_use_searchable_selects(): void
    {
        $this->actingAsAdmin();

        $this->get('/admin/event/create')->assertOk()
            ->assertSee('data-init-function="bpFieldInitSearchableSelect"', false)
            ->assertSee('tom-select.complete.min.js', false)
            ->assertSee('tom-select.bootstrap5.min.css', false);

        $this->get('/admin/post/create')->assertOk()->assertSee('bpFieldInitSearchableSelect', false);
        $this->get('/admin/sermon/create')->assertOk()->assertSee('bpFieldInitSearchableSelect', false);
    }

    public function test_story_form_lists_its_panels(): void
    {
        $this->actingAsAdmin();
        $story = Story::query()->create(['slug' => 'easter', 'kicker' => 'Пасха', 'title' => 'Что такое Пасха?', 'cover_scene' => 'tomb']);
        $story->panels()->create(['sort' => 1, 'scene' => 'city', 'title' => 'Царь на ослёнке']);
        $story->panels()->create(['sort' => 2, 'scene' => 'tomb', 'title' => 'Гробница пуста']);

        $this->get("/admin/story/{$story->id}/edit")->assertOk()
            ->assertSeeInOrder(['Кадры истории', 'Царь на ослёнке', 'Гробница пуста', 'Добавить кадр'])
            ->assertSee("/admin/story-panel/create?story_id={$story->id}", false);

        // «Добавить кадр» открывает форму с выбранной историей и следующим порядковым номером.
        $this->get("/admin/story-panel/create?story_id={$story->id}")->assertOk()
            ->assertSee('<option value="'.$story->id.'" selected', false)
            ->assertSee('value="3"', false);
    }

    public function test_post_form_shows_cover_preview(): void
    {
        Storage::fake('public');
        $this->actingAsAdmin();
        $post = Post::query()->create(['type' => PostType::News, 'title' => 'С обложкой', 'image' => 'posts/cover.jpg']);

        $this->get("/admin/post/{$post->id}/edit")->assertOk()
            ->assertSee('<img src="'.Storage::disk('public')->url('posts/cover.jpg').'"', false);

        $row = $this->postJson('/admin/post/search', ['draw' => 1, 'start' => 0, 'length' => 10])->json('data.0');
        $this->assertStringContainsString(Storage::disk('public')->url('posts/cover.jpg'), $row[0]);
    }

    public function test_settings_can_only_be_edited(): void
    {
        $this->seed(SettingSeeder::class);
        $this->actingAsAdmin();

        $phone = Setting::query()->where('key', 'church_phones')->firstOrFail();
        $text = Setting::query()->where('key', 'stream_text')->firstOrFail();
        $links = Setting::query()->where('key', 'stream_links')->firstOrFail();
        $telegram = Setting::query()->where('key', 'site_feedback_telegram')->firstOrFail();

        // Телефоны — строками редактора: номер в принятом виде, подпись необязательна, пустая строка не сохраняется.
        $rows = [
            ['type' => 'phone', 'value' => '8 911 123 43 43', 'note' => ' дежурный администратор '],
            ['type' => 'phone', 'value' => '', 'note' => ''],
            ['type' => 'telegram', 'value' => '812 000-00-00', 'note' => ''],
        ];
        $this->put("/admin/setting/{$phone->id}", ['id' => $phone->id, 'value' => $rows, 'key' => 'hacked', 'label' => 'hacked'])
            ->assertSessionHasNoErrors()->assertRedirect();
        $this->getJson('/api/v1/church')->assertJsonPath('data.phones', [
            ['type' => 'phone', 'text' => 'дежурный администратор', 'value' => '+7 (911) 123-43-43', 'url' => 'tel:+79111234343'],
            ['type' => 'phone', 'text' => null, 'value' => '+7 (812) 000-00-00', 'url' => 'tel:+78120000000'],
        ]);
        // В списке настроек телефоны строкой, а не JSON-ом; поиск находит их по подписи.
        $rows = $this->postJson('/admin/setting/search', ['draw' => 1, 'start' => 0, 'length' => 10, 'search' => ['value' => 'дежурный']])
            ->assertOk()->json('data');
        $this->assertCount(1, $rows);
        $this->assertStringContainsString('+7 (911) 123-43-43 (дежурный администратор), +7 (812) 000-00-00', implode(' ', $rows[0]));
        // Ник вместо номера — ошибка, сохранённые телефоны остаются.
        $saved = $phone->fresh()->value;
        $this->put("/admin/setting/{$phone->id}", ['id' => $phone->id, 'value' => [['type' => 'phone', 'value' => '@church', 'note' => 'чат']]])
            ->assertSessionHasErrors(['value' => 'Строка 1 поля «Телефоны» — «@church» — не подходит для типа «Телефон» (пример: +7 921 000-12-34).']);
        $this->put("/admin/setting/{$phone->id}", ['id' => $phone->id, 'value' => [['type' => 'phone', 'value' => '', 'note' => 'офис']]])
            ->assertSessionHasErrors(['value' => 'Строка 1 поля «Телефоны»: нет номера.']);
        $this->assertSame($saved, $phone->fresh()->value);
        $this->put("/admin/setting/{$text->id}", ['id' => $text->id, 'value' => 'Мы в эфире'])->assertSessionHasNoErrors();
        // Ссылки на трансляцию — по одной на строке; строка не со ссылкой не пропускается.
        $this->put("/admin/setting/{$links->id}", ['id' => $links->id, 'value' => "https://youtu.be/abc\nне ссылка"])
            ->assertSessionHasErrors(['value' => 'Строка 2 поля «Ссылки на трансляцию» — не ссылка: «не ссылка». Каждая ссылка — с новой строки и начинается с https://.']);
        $this->assertNull($links->fresh()->value);
        $this->put("/admin/setting/{$links->id}", ['id' => $links->id, 'value' => "https://youtu.be/abc\r\nhttps://vkvideo.ru/video-1_2"])
            ->assertSessionHasNoErrors();
        $this->getJson('/api/v1/live')->assertJsonPath('data.links.*.platform', ['youtube', 'vk']);
        // Аккаунт Telegram: ссылка t.me сохраняется ником, не ник — ошибка, а не молча пропавшая ссылка на сайте.
        $this->put("/admin/setting/{$telegram->id}", ['id' => $telegram->id, 'value' => 'https://t.me/pg_dev/'])->assertSessionHasNoErrors();
        $this->assertSame('@pg_dev', $telegram->fresh()->value);
        $this->put("/admin/setting/{$telegram->id}", ['id' => $telegram->id, 'value' => 'пишите в личку'])->assertSessionHasErrors('value');
        $this->assertSame('@pg_dev', $telegram->fresh()->value);

        $this->assertSame('church_phones', $phone->fresh()->key);
        $this->assertSame('Телефоны', $phone->fresh()->label);
        $this->assertSame('Мы в эфире', Setting::values()->get('stream_text'));

        $count = Setting::query()->count();

        $this->post('/admin/setting', ['key' => 'new', 'group' => 'x', 'label' => 'x'])->assertStatus(405);
        $this->delete("/admin/setting/{$phone->id}")->assertStatus(405);
        $this->assertSame($count, Setting::query()->count());
    }

    public function test_admin_manages_other_admins(): void
    {
        $this->actingAsAdmin();

        $this->post('/admin/user', ['name' => 'Пастор', 'email' => 'pastor@example.com', 'password' => 'short', 'password_confirmation' => 'short'])
            ->assertSessionHasErrors('password');
        $this->post('/admin/user', ['name' => 'Пастор', 'email' => 'pastor@example.com', 'password' => 'long-enough-1', 'password_confirmation' => 'other'])
            ->assertSessionHasErrors('password');
        $this->post('/admin/user', ['name' => 'Пастор', 'email' => 'pastor@example.com', 'password' => 'long-enough-1', 'password_confirmation' => 'long-enough-1'])
            ->assertSessionHasNoErrors()->assertRedirect();

        $pastor = User::query()->where('email', 'pastor@example.com')->firstOrFail();
        $this->assertTrue(Hash::check('long-enough-1', $pastor->password));

        // Пустой пароль при редактировании не меняет его.
        $this->put("/admin/user/{$pastor->id}", ['id' => $pastor->id, 'name' => 'Старший пастор', 'email' => 'pastor@example.com', 'password' => '', 'password_confirmation' => ''])
            ->assertSessionHasNoErrors()->assertRedirect();

        $pastor->refresh();
        $this->assertSame('Старший пастор', $pastor->name);
        $this->assertTrue(Hash::check('long-enough-1', $pastor->password));

        $this->put("/admin/user/{$pastor->id}", ['id' => $pastor->id, 'name' => 'Старший пастор', 'email' => 'admin@example.com'])
            ->assertSessionHasErrors('email');
    }

    public function test_admin_cannot_delete_own_account(): void
    {
        $this->actingAsAdmin();
        $other = User::factory()->create();

        $this->delete("/admin/user/{$this->admin->id}")->assertForbidden();
        $this->assertModelExists($this->admin);

        $this->delete("/admin/user/{$other->id}")->assertOk();
        $this->assertModelMissing($other);
    }

    private function actingAsAdmin(): void
    {
        $this->actingAs($this->admin, backpack_guard_name());
    }
}
