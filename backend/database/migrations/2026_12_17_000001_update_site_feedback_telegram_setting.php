<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Telegram команды сайта сменился. Сидер сохранённые значения не трогает, поэтому старый ник
     * по умолчанию меняется здесь; если в админке уже вписали свой, он остаётся.
     */
    public function up(): void
    {
        DB::table('settings')
            ->where('key', 'site_feedback_telegram')
            ->where('value', '@pg_church_vibeteam')
            ->update(['value' => '@lab_vibe404']);
    }

    /**
     * Возвращает прежний ник, если значение с тех пор не меняли.
     */
    public function down(): void
    {
        DB::table('settings')
            ->where('key', 'site_feedback_telegram')
            ->where('value', '@lab_vibe404')
            ->update(['value' => '@pg_church_vibeteam']);
    }
};
