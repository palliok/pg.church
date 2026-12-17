<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Admin\Concerns\ValidatesFromFields;
use App\Models\Contact;
use App\Rules\ContactWayRows;
use Backpack\CRUD\app\Http\Controllers\CrudController;
use Backpack\CRUD\app\Http\Controllers\Operations\CreateOperation;
use Backpack\CRUD\app\Http\Controllers\Operations\DeleteOperation;
use Backpack\CRUD\app\Http\Controllers\Operations\ListOperation;
use Backpack\CRUD\app\Http\Controllers\Operations\UpdateOperation;
use Backpack\CRUD\app\Library\CrudPanel\CrudPanelFacade as CRUD;

class ContactCrudController extends CrudController
{
    use CreateOperation, DeleteOperation, ListOperation, UpdateOperation;
    use ValidatesFromFields;

    public function setup(): void
    {
        CRUD::setModel(Contact::class);
        CRUD::setRoute(config('backpack.base.route_prefix').'/contact');
        CRUD::setEntityNameStrings('контакт', 'контакты');
    }

    protected function setupListOperation(): void
    {
        CRUD::orderBy('name');
        CRUD::addClause('withCount', ['announcements', 'events']);

        CRUD::column('name')->label('Имя');
        CRUD::column('role')->label('Подпись');
        CRUD::column('channels_summary')->label('Как связаться')->searchLogic(false);
        // Удалить человека можно, но он пропадёт со всех объявлений и событий — видно, сколько их.
        CRUD::column('usage')->label('Где указан')->type('closure')->searchLogic(false)
            ->function(fn (Contact $contact) => collect([
                $contact->announcements_count ? 'объявлений: '.$contact->announcements_count : null,
                $contact->events_count ? 'событий: '.$contact->events_count : null,
            ])->filter()->implode(', ') ?: '—');
    }

    protected function setupCreateOperation(): void
    {
        CRUD::field('name')->label('Имя')->hint('Как на сайте: «Андрей», «Мамы в молитве», «Дежурный администратор»')
            ->validationRules('required|string|max:60');
        CRUD::field('role')->label('Подпись')
            ->hint('Необязательно. Видна в окошке с контактами под именем: «служение детям», «регистрация на лагерь»')
            ->validationRules('nullable|string|max:60');
        CRUD::field('channels')->label('Как связаться')->type('contact_ways')->ways('channels')->max(6)
            ->hint('Тип подбирается по значению сам: телефон, <code>@ник</code> или <code>t.me/ник</code> — Telegram, '
                .'<code>vk.com/ник</code>, <code>max.ru/…</code>, почта, ссылка. Номер для WhatsApp или Telegram — выберите тип. '
                .'Подпись необязательна: «рабочий», «офис». Порядок — как на сайте, меняется перетаскиванием за ⠿');
        CRUD::field('notice')->type('custom_html')->value(
            '<p class="text-muted mb-0">Человека выбирают в объявлениях и событиях в поле «Люди». Здесь меняется сразу везде: '
            .'новый номер появится во всех объявлениях, где он указан.</p>'
        );

        CRUD::setValidation(['channels' => ['required', 'array', new ContactWayRows(6, 'note', required: true)]]);

        $this->useFieldLabelsInValidationErrors();
    }

    protected function setupUpdateOperation(): void
    {
        $this->setupCreateOperation();
    }
}
