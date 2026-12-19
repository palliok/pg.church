<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Цвет карточки события, выбранный вручную (App\Enums\EventColor); null — сайт выбирает сам.
     */
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->string('color', 16)->nullable()->after('notice');
        });
    }

    public function down(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->dropColumn('color');
        });
    }
};
