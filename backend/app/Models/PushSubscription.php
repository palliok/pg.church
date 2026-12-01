<?php

namespace App\Models;

use App\Enums\PushTopic;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/**
 * Подписка браузера на push-уведомления: адрес push-сервиса и ключи шифрования,
 * которые браузер выдал при подписке (PushSubscription.toJSON()), язык сайта и темы.
 */
#[Fillable(['endpoint', 'public_key', 'auth_token', 'lang', 'topics'])]
class PushSubscription extends Model
{
    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'topics' => 'array',
        ];
    }

    /**
     * Подписки, где выбрана эта тема.
     *
     * @param  Builder<PushSubscription>  $query
     */
    public function scopeWantsTopic(Builder $query, PushTopic $topic): void
    {
        $query->whereJsonContains('topics', $topic->value);
    }
}
