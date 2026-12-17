<?php

namespace App\Http\Resources;

use App\Http\Resources\Concerns\PresentsContactWays;
use App\Models\Announcement;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Announcement
 */
class AnnouncementResource extends JsonResource
{
    use PresentsContactWays;

    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $event = $this->upcomingEvent();

        return [
            'id' => $this->id,
            'title' => $this->title,
            'body' => $this->body,
            'important' => $this->important,
            'isMain' => $this->is_main,
            'publishedAt' => $this->published_at->toIso8601String(),
            'eventDate' => $this->event_date?->toDateString(),
            'eventDateEnd' => $this->event_date_end?->toDateString(),
            'deadline' => $this->deadline?->toDateString(),
            'weekly' => $this->weekday ? ['dow' => $this->weekday, 'time' => $this->weekly_time] : null,
            'event' => $event ? new EventResource($event) : null,
            // Строки с иконками: «когда» и «где».
            'details' => [
                ...($this->when_note ? [['type' => 'when', 'text' => $this->when_note]] : []),
                ...($this->place ? [['type' => 'where', 'text' => $this->place]] : []),
            ],
            // Ссылки и телефоны плашками, люди из справочника и основная кнопка (крупная внизу сторис).
            ...$this->contactBlocks(),
        ];
    }
}
