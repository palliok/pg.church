<?php

namespace App\Models;

use App\Enums\ContactWayType;
use App\Support\ContactWay;
use Backpack\CRUD\app\Models\Traits\CrudTrait;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

/**
 * Человек (или служение, дежурный) из справочника: имя, подпись и все способы связи. Объявления и события
 * ссылаются на него, поэтому новый номер в справочнике сразу виден везде.
 */
#[Fillable(['name', 'role', 'channels'])]
class Contact extends Model
{
    use CrudTrait;

    /**
     * Способы связи — строки редактора [{type, value, note}]: значения приводятся к единому виду,
     * пустые строки отбрасываются.
     */
    protected static function booted(): void
    {
        static::saving(function (self $contact) {
            if ($contact->isDirty('channels')) {
                $contact->channels = ContactWay::rows($contact->channels, 'note');
            }
        });
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'channels' => 'array',
        ];
    }

    /**
     * @return BelongsToMany<Announcement, $this>
     */
    public function announcements(): BelongsToMany
    {
        return $this->belongsToMany(Announcement::class);
    }

    /**
     * @return BelongsToMany<Event, $this>
     */
    public function events(): BelongsToMany
    {
        return $this->belongsToMany(Event::class);
    }

    /**
     * Способы связи для сайта: [{type, text, value, url}], text — подпись к номеру («рабочий»).
     *
     * @return list<array{type: string, text: ?string, value: ?string, url: string}>
     */
    public function ways(): array
    {
        $ways = [];

        foreach ($this->channels ?? [] as $channel) {
            $way = ContactWay::present($channel);

            if ($way !== null) {
                $ways[] = ['type' => $way['type'], 'text' => $channel['note'] ?? null, 'value' => $way['value'], 'url' => $way['url']];
            }
        }

        return $ways;
    }

    /**
     * Способы связи одной строкой для списка в админке: «+7 (921) 000-12-34, Telegram @anna».
     */
    protected function channelsSummary(): Attribute
    {
        return Attribute::get(fn () => collect($this->channels ?? [])->map(function (array $channel) {
            $type = ContactWayType::tryFrom($channel['type']);
            $shown = ContactWay::present($channel)['value'] ?? null;

            return $type === ContactWayType::Phone ? $shown : trim($type?->label().' '.$shown);
        })->implode(', '));
    }

    /**
     * «Анна · служение детям» или «Анна · +7 (921) 000-12-34» — подпись в выпадающих списках админки:
     * одинаковые имена различаются.
     */
    protected function displayName(): Attribute
    {
        return Attribute::get(function () {
            $first = ContactWay::present($this->channels[0] ?? []);

            return implode(' · ', array_filter([$this->name, $this->role ?: ($first['value'] ?? null)]));
        });
    }
}
