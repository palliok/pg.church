<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Прежние сроки напоминания о событии — в виде строки напоминаний. */
    private const array REMINDERS = [
        'hour' => ['minutes' => 60],
        '3hours' => ['minutes' => 180],
        'morning' => ['days' => 0, 'time' => '09:00'],
        'evening' => ['days' => 1, 'time' => '19:00'],
    ];

    /**
     * Несколько уведомлений и своё время. У события — напоминания относительно начала (App\Support\EventReminder):
     * при переносе события они переезжают вместе с ним. У объявления, кроме уведомления при публикации, —
     * уведомления в заданные моменты. push_sent_at теперь — когда ушло последнее: всё, что назначено не позже, уже не уходит.
     * Прежний срок события становится первой строкой напоминаний.
     */
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->json('push_reminders')->nullable()->after('push_reminder');
        });

        Schema::table('announcements', function (Blueprint $table) {
            $table->json('push_times')->nullable()->after('send_push');
        });

        foreach (self::REMINDERS as $old => $reminder) {
            DB::table('events')->where('push_reminder', $old)->update(['push_reminders' => json_encode([$reminder])]);
        }

        Schema::table('events', function (Blueprint $table) {
            $table->dropColumn('push_reminder');
        });
    }

    /**
     * Обратно переносится первое напоминание, если оно совпадает с одним из прежних сроков.
     */
    public function down(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->string('push_reminder', 20)->nullable()->after('push_reminders');
        });

        DB::table('events')->whereNotNull('push_reminders')->orderBy('id')->each(function (object $event) {
            $old = array_search(json_decode($event->push_reminders, true)[0] ?? null, self::REMINDERS);

            if ($old !== false) {
                DB::table('events')->where('id', $event->id)->update(['push_reminder' => $old]);
            }
        });

        Schema::table('events', function (Blueprint $table) {
            $table->dropColumn('push_reminders');
        });

        Schema::table('announcements', function (Blueprint $table) {
            $table->dropColumn('push_times');
        });
    }
};
