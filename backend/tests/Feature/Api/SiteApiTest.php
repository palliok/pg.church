<?php

namespace Tests\Feature\Api;

use App\Models\Minister;
use App\Models\Setting;
use Database\Seeders\SettingSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SiteApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(SettingSeeder::class);
    }

    public function test_church_returns_contacts_and_duty(): void
    {
        $pastor = Minister::query()->create(['name' => 'Алексей Синичкин']);
        Minister::query()->create(['name' => 'Антон Третьяк'])->dutyShifts()->create(['weekday' => 3]);
        $pastor->dutyShifts()->create(['weekday' => 2]);
        $pastor->dutyShifts()->create(['weekday' => 3]);

        $this->set('church_phones', '[{"type":"phone","value":"+7 (911) 123-43-43","note":"дежурный администратор"},{"type":"phone","value":"+7 (812) 000-00-00","note":null}]');
        $this->set('social_youtube', 'https://youtube.com/@pgora');
        $this->set('social_max', 'https://max.ru/churchpg');

        $this->getJson('/api/v1/church')
            ->assertOk()
            ->assertJsonPath('data.name', 'Поклонная гора')
            ->assertJsonPath('data.address', 'Большая Озёрная, 27')
            // Телефоны — способами связи, как у людей в объявлениях, в порядке из настроек.
            ->assertJsonPath('data.phones', [
                ['type' => 'phone', 'text' => 'дежурный администратор', 'value' => '+7 (911) 123-43-43', 'url' => 'tel:+79111234343'],
                ['type' => 'phone', 'text' => null, 'value' => '+7 (812) 000-00-00', 'url' => 'tel:+78120000000'],
            ])
            ->assertJsonPath('data.postalAddress', '194214, Санкт-Петербург, ул. Большая Озёрная, д. 27')
            ->assertJsonPath('data.email', 'baptizo@mail.ru')
            // Соцсети без ссылки не отдаются, порядок — как в настройках.
            ->assertJsonPath('data.social', [
                ['code' => 'VK', 'label' => 'ВКонтакте', 'href' => 'https://vk.com/churchpg'],
                ['code' => 'MAX', 'label' => 'Max', 'href' => 'https://max.ru/churchpg'],
                ['code' => 'YT', 'label' => 'YouTube', 'href' => 'https://youtube.com/@pgora'],
            ])
            ->assertJsonPath('data.duty.hours', '11:00–18:00')
            // По дням недели, служители одного дня — подряд в порядке добавления.
            ->assertJsonPath('data.duty.shifts', [
                ['weekday' => 2, 'dow' => 'Вт', 'name' => 'Алексей Синичкин'],
                ['weekday' => 3, 'dow' => 'Ср', 'name' => 'Антон Третьяк'],
                ['weekday' => 3, 'dow' => 'Ср', 'name' => 'Алексей Синичкин'],
            ])
            // Трансляция — отдельный адрес /api/v1/live (см. LiveStreamTest).
            ->assertJsonMissingPath('data.live');
    }

    public function test_church_without_socials_and_duty(): void
    {
        $this->set('social_vk', null);
        $this->set('site_feedback_telegram', null);
        $this->set('church_phones', null);

        $this->getJson('/api/v1/church')
            ->assertOk()
            ->assertJsonPath('data.phones', [])
            ->assertJsonPath('data.social', [])
            ->assertJsonPath('data.siteFeedback', null)
            ->assertJsonPath('data.duty.shifts', []);
    }

    /**
     * В админке аккаунт команды сайта пишут по-разному — на сайт он уходит ником и ссылкой.
     */
    public function test_site_feedback_telegram_accepts_username_or_link(): void
    {
        foreach (['@pg_church', 'pg_church', 'https://t.me/pg_church', 't.me/pg_church/', ' https://telegram.me/pg_church '] as $value) {
            $this->set('site_feedback_telegram', $value);

            $this->getJson('/api/v1/church')
                ->assertOk()
                ->assertJsonPath('data.siteFeedback', ['username' => '@pg_church', 'href' => 'https://t.me/pg_church']);
        }

        $this->set('site_feedback_telegram', 'https://t.me/+invite');

        $this->getJson('/api/v1/church')->assertJsonPath('data.siteFeedback', null);
    }

    public function test_setting_seeder_keeps_edited_values_on_rerun(): void
    {
        $phones = '[{"type":"phone","value":"+7 (812) 000-00-00","note":"офис"}]';
        $this->set('church_phones', $phones);
        Setting::query()->where('key', 'church_phones')->update(['label' => 'Старая подпись']);

        $this->seed(SettingSeeder::class);

        $setting = Setting::query()->where('key', 'church_phones')->firstOrFail();

        $this->assertSame($phones, $setting->value);
        $this->assertSame('Телефоны', $setting->label);
        $this->assertSame(1, Setting::query()->where('key', 'church_phones')->count());
    }

    private function set(string $key, ?string $value): void
    {
        $this->assertSame(1, Setting::query()->where('key', $key)->update(['value' => $value]));
    }
}
