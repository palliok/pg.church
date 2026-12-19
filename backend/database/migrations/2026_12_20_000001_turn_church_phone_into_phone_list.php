<?php

use App\Support\Phone;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * У церкви несколько телефонов: настройка «Телефон» становится списком «Телефоны» —
     * JSON строк [{type: phone, value, note}]. Сохранённый номер становится первой строкой, без подписи.
     * Подсказку и порядок потом обновит SettingSeeder.
     */
    public function up(): void
    {
        $setting = DB::table('settings')->where('key', 'church_phone')->first(['id', 'value']);

        if ($setting === null) {
            return;
        }

        $phone = Phone::format($setting->value);

        DB::table('settings')->where('id', $setting->id)->update([
            'key' => 'church_phones',
            'label' => 'Телефоны',
            'type' => 'phone_list',
            'value' => $phone === null ? null : json_encode([['type' => 'phone', 'value' => $phone, 'note' => null]], JSON_UNESCAPED_UNICODE),
        ]);
    }

    /**
     * Обратно один номер — первый из списка; остальные номера и подписи теряются.
     */
    public function down(): void
    {
        $setting = DB::table('settings')->where('key', 'church_phones')->first(['id', 'value']);

        if ($setting === null) {
            return;
        }

        DB::table('settings')->where('id', $setting->id)->update([
            'key' => 'church_phone',
            'label' => 'Телефон',
            'type' => 'phone',
            'value' => json_decode((string) $setting->value, true)[0]['value'] ?? null,
        ]);
    }
};
