<?php

namespace Database\Seeders;

use App\Enums\SettingType;
use App\Models\Setting;
use Illuminate\Database\Seeder;

class SettingSeeder extends Seeder
{
    /**
     * Набор настроек сайта. Сидер можно запускать повторно: подписи и порядок
     * обновляются, а уже сохранённые значения не трогаются.
     */
    public function run(): void
    {
        foreach ($this->definitions() as $sort => [$key, $group, $label, $type, $value, $hint]) {
            $setting = Setting::query()->firstOrNew(['key' => $key]);

            $setting->fill([
                'group' => $group,
                'label' => $label,
                'type' => $type,
                'hint' => $hint,
                'sort' => $sort,
            ]);

            if (! $setting->exists) {
                $setting->value = $value;
            }

            $setting->save();
        }
    }

    /**
     * @return list<array{string, string, string, SettingType, ?string, ?string}>
     */
    private function definitions(): array
    {
        return [
            ['church_name', 'Контакты', 'Название церкви', SettingType::Text, 'Поклонная гора', null],
            ['church_city', 'Контакты', 'Город', SettingType::Text, 'Санкт-Петербург', null],
            ['church_address', 'Контакты', 'Адрес', SettingType::Text, 'Большая Озёрная, 27', null],
            ['church_postal_address', 'Контакты', 'Почтовый адрес', SettingType::Text, '194214, Санкт-Петербург, ул. Большая Озёрная, д. 27', 'Полный адрес с индексом — в блоке контактов на странице «О церкви»'],
            ['church_metro', 'Контакты', 'Метро', SettingType::Text, 'Озерки · 7 минут пешком', null],
            ['church_phones', 'Контакты', 'Телефоны', SettingType::PhoneList, '[{"type":"phone","value":"+7 (911) 123-43-43","note":null}]', 'Каждый номер — отдельной строкой, подпись необязательна: «офис», «пастор». Первый номер — дежурного администратора: по нему предлагают звонить в «Беседах со служителями» на странице «О церкви». Порядок меняется перетаскиванием за ⠿'],
            ['church_email', 'Контакты', 'E-mail', SettingType::Email, 'baptizo@mail.ru', null],

            ['social_vk', 'Соцсети', 'ВКонтакте', SettingType::Url, 'https://vk.com/churchpg', 'Пустая ссылка скрывает значок на сайте'],
            ['social_max', 'Соцсети', 'Max', SettingType::Url, null, 'Пустая ссылка скрывает значок на сайте'],
            ['social_telegram', 'Соцсети', 'Telegram', SettingType::Url, null, 'Пустая ссылка скрывает значок на сайте'],
            ['social_youtube', 'Соцсети', 'YouTube', SettingType::Url, null, 'Пустая ссылка скрывает значок на сайте'],
            ['social_instagram', 'Соцсети', 'Instagram', SettingType::Url, null, 'Пустая ссылка скрывает значок на сайте'],

            ['stream_links', 'Трансляция', 'Ссылки на трансляцию', SettingType::UrlList, null, 'По одной ссылке на строке — YouTube, VK Видео, Rutube, Telegram и другие площадки. Пока есть хоть одна ссылка, на сайте видна плашка «В эфире» с кнопкой на каждую площадку. Очистите поле, когда трансляция закончится. Ссылки может задавать и Telegram-бот.'],
            ['stream_text', 'Трансляция', 'Текст плашки «В эфире»', SettingType::Text, 'Идёт воскресное богослужение — присоединяйся онлайн', null],

            ['duty_hours', 'Дежурство', 'Часы личных бесед со служителями', SettingType::Text, '11:00–18:00', null],

            ['site_feedback_telegram', 'Сайт', 'Telegram команды сайта', SettingType::Telegram, '@lab_vibe404', 'Куда посетители пишут об ошибках и идеях по работе сайта — ник (@username) или ссылка t.me/username. В подвале сайта появится ссылка «Написать разработчикам». Пустое поле скрывает ссылку.'],
        ];
    }
}
