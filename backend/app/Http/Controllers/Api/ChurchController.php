<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\DutyShift;
use App\Models\Setting;
use App\Support\PhoneList;
use App\Support\RuDate;
use App\Support\Telegram;
use Illuminate\Http\JsonResponse;

class ChurchController extends Controller
{
    private const array SOCIAL = [
        'social_vk' => ['code' => 'VK', 'label' => 'ВКонтакте'],
        'social_max' => ['code' => 'MAX', 'label' => 'Max'],
        'social_telegram' => ['code' => 'TG', 'label' => 'Telegram'],
        'social_youtube' => ['code' => 'YT', 'label' => 'YouTube'],
        'social_instagram' => ['code' => 'IG', 'label' => 'Instagram'],
    ];

    /**
     * Контакты церкви, дежурства служителей и подписка на расписание.
     */
    public function __invoke(): JsonResponse
    {
        $settings = Setting::values();

        $social = collect(self::SOCIAL)
            ->map(fn (array $network, string $key) => [...$network, 'href' => $settings->get($key)])
            ->filter(fn (array $network) => filled($network['href']))
            ->values();

        $shifts = DutyShift::query()->with('minister')->orderBy('weekday')->orderBy('id')->get()
            ->map(fn (DutyShift $shift) => [
                'weekday' => $shift->weekday,
                'dow' => RuDate::WEEKDAYS_SHORT[$shift->weekday] ?? null,
                'name' => $shift->minister->name,
            ]);

        return response()->json(['data' => [
            'name' => $settings->get('church_name'),
            'city' => $settings->get('church_city'),
            'address' => $settings->get('church_address'),
            'postalAddress' => $settings->get('church_postal_address'),
            'metro' => $settings->get('church_metro'),
            // Способы связи {type: phone, text, value, url}, text — подпись («офис»); первый — дежурного администратора.
            'phones' => PhoneList::ways($settings->get('church_phones')),
            'email' => $settings->get('church_email'),
            'social' => $social,
            // Не контакт церкви, а связь с командой сайта — ссылка в подвале.
            'siteFeedback' => ($feedback = Telegram::username($settings->get('site_feedback_telegram')))
                ? ['username' => $feedback, 'href' => Telegram::href($feedback)]
                : null,
            'duty' => [
                'hours' => $settings->get('duty_hours'),
                'shifts' => $shifts,
            ],
            // Подписка на расписание: календарь сам подтягивает новые события.
            'calendarFeed' => [
                'ics' => $feed = route('api.events.feed'),
                'webcal' => preg_replace('#^https?://#', 'webcal://', $feed),
                'google' => 'https://calendar.google.com/calendar/render?cid='.rawurlencode(preg_replace('#^https?://#', 'webcal://', $feed)),
            ],
        ]]);
    }
}
