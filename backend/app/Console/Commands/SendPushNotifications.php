<?php

namespace App\Console\Commands;

use App\Models\Announcement;
use App\Models\Event;
use App\Services\Push\PushSender;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('push:send')]
#[Description('Разослать push-уведомления об опубликованных объявлениях и напоминания о событиях')]
class SendPushNotifications extends Command
{
    /**
     * Запускается планировщиком каждую минуту. Отметка push_sent_at ставится до отправки:
     * если рассылка оборвётся, лучше недослать, чем прислать то же самое второй раз.
     */
    public function handle(PushSender $sender): int
    {
        $announcements = Announcement::query()->visible()
            ->where('send_push', true)->whereNull('push_sent_at')
            ->orderBy('published_at')->get();

        foreach ($announcements as $announcement) {
            Announcement::query()->whereKey($announcement->id)->update(['push_sent_at' => now()]);
            $this->line("Объявление «{$announcement->title}»: ".$sender->announcement($announcement));
        }

        foreach ($this->dueEvents() as $event) {
            Event::query()->whereKey($event->id)->update(['push_sent_at' => now()]);
            $this->line("Событие «{$event->title}»: ".$sender->eventReminder($event));
        }

        return self::SUCCESS;
    }

    /**
     * События, для которых настал срок напоминания, а сами они ещё не начались
     * (событие на весь день — пока не кончился его первый день).
     *
     * @return iterable<Event>
     */
    private function dueEvents(): iterable
    {
        $now = now();

        return Event::query()->published()
            ->whereNotNull('push_reminder')->whereNull('push_sent_at')
            ->whereBetween('starts_at', [$now->copy()->subDay(), $now->copy()->addDays(2)])
            ->orderBy('starts_at')->get()
            ->filter(fn (Event $event) => $event->pushRemindAt()->lte($now)
                && $now->lt($event->all_day ? $event->starts_at->copy()->endOfDay() : $event->starts_at));
    }
}
