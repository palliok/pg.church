<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Подписки браузеров на push-уведомления (Web Push) и отметки, о чём уведомлять:
     * объявление — один раз при публикации, событие — напоминание к выбранному сроку.
     * push_sent_at не даёт отправить одно и то же второй раз.
     */
    public function up(): void
    {
        Schema::create('push_subscriptions', function (Blueprint $table) {
            $table->id();
            // Адрес push-сервиса браузера (FCM, Mozilla, Apple…), по нему подписка и узнаётся.
            $table->text('endpoint')->unique();
            $table->string('public_key', 100);
            $table->string('auth_token', 50);
            $table->string('lang', 2)->default('ru');
            $table->jsonb('topics');
            $table->timestamps();
        });

        Schema::table('announcements', function (Blueprint $table) {
            $table->boolean('send_push')->default(false);
            $table->timestamp('push_sent_at')->nullable();
        });

        Schema::table('events', function (Blueprint $table) {
            $table->string('push_reminder', 20)->nullable();
            $table->timestamp('push_sent_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->dropColumn(['push_reminder', 'push_sent_at']);
        });

        Schema::table('announcements', function (Blueprint $table) {
            $table->dropColumn(['send_push', 'push_sent_at']);
        });

        Schema::dropIfExists('push_subscriptions');
    }
};
