<?php

namespace App\Http\Controllers\Admin\Concerns;

use App\Models\Contact;
use App\Rules\ContactWayRows;
use App\Rules\MainButtonItems;
use Backpack\CRUD\app\Library\CrudPanel\CrudPanelFacade as CRUD;
use Illuminate\Validation\Rule;

/**
 * Поля «Ссылки и телефоны», «Люди» и основная кнопка — одинаковые у объявления и события.
 * Строки ссылок — редактор contact_ways, галочки кнопки — поле main_button_items: скрипты лежат в них.
 */
trait DefinesContactFields
{
    /** Больше ссылок в объявлении не помещается. */
    private const int LINKS_MAX = 5;

    /**
     * @param  string|null  $tab  вкладка формы; у события вкладок нет
     * @param  string  $buttonHint  где на сайте основная кнопка
     */
    protected function addContactFields(?string $tab = null, string $buttonHint = ''): void
    {
        $field = fn (string $name) => $tab === null ? CRUD::field($name) : CRUD::field($name)->tab($tab);

        $field('links')->label('Ссылки и телефоны')->type('contact_ways')->ways('links')->max(self::LINKS_MAX)
            ->hint('Текст — как на сайте: «Анкета для записи», «Запись по телефону». Тип подбирается по значению сам; '
                .'номер для WhatsApp или Telegram — выберите тип. Порядок меняется перетаскиванием за ⠿');
        $field('contacts')->label('Люди')->type('select_multiple_search')
            ->entity('contacts')->model(Contact::class)->attribute('display_name')
            ->options(fn ($query) => $query->orderBy('name')->get())
            ->hint('Из справочника <a href="'.backpack_url('contact').'" target="_blank">«Контакты»</a>: на сайте — имя, '
                .'по нажатию — все его телефоны и мессенджеры. Номер меняется в справочнике, и сразу везде');
        $field('main_items')->label('Основная кнопка: что в ней')->type('main_button_items')
            ->hint($buttonHint.'. Одно — кнопка сразу звонит или открывает ссылку, несколько — открывает список на выбор. '
                .'Отмеченное не повторяется ниже');
        $field('main_text')->label('Основная кнопка: надпись')->attributes(['maxlength' => 40])
            ->hint('Своя надпись: «Регистрация», «Записаться у Анны». Пусто — текст ссылки или имя человека. '
                .'Если в кнопке несколько вариантов, надпись обязательна');

        $mainItems = (array) request()->input('main_items');

        CRUD::setValidation([
            'links' => ['nullable', 'array', new ContactWayRows(self::LINKS_MAX, 'text')],
            'contacts' => ['nullable', 'array', 'max:5'],
            'contacts.*' => ['integer', Rule::exists('contacts', 'id')],
            'main_items' => ['nullable', 'array', new MainButtonItems(request()->input('links'), (array) request()->input('contacts'))],
            'main_text' => [Rule::requiredIf(count(array_filter($mainItems)) > 1), 'nullable', 'string', 'max:40'],
        ]);
    }
}
