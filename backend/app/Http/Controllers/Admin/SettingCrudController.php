<?php

namespace App\Http\Controllers\Admin;

use App\Enums\ContactWayType;
use App\Enums\SettingType;
use App\Http\Controllers\Admin\Concerns\ValidatesFromFields;
use App\Models\Setting;
use App\Rules\ContactWayRows;
use App\Rules\TelegramUsername;
use App\Rules\UrlPerLine;
use App\Support\PhoneList;
use App\Support\Telegram;
use Backpack\CRUD\app\Http\Controllers\CrudController;
use Backpack\CRUD\app\Http\Controllers\Operations\ListOperation;
use Backpack\CRUD\app\Http\Controllers\Operations\UpdateOperation;
use Backpack\CRUD\app\Library\CrudPanel\CrudPanelFacade as CRUD;

/**
 * Настройки сайта. Набор настроек задаётся сидером (SettingSeeder),
 * в админке меняются только значения.
 */
class SettingCrudController extends CrudController
{
    use ListOperation, UpdateOperation;
    use ValidatesFromFields;

    /** Телефонов церкви не больше — столько помещается в контактах на сайте. */
    private const int PHONES_MAX = 6;

    public function setup(): void
    {
        CRUD::setModel(Setting::class);
        CRUD::setRoute(config('backpack.base.route_prefix').'/setting');
        CRUD::setEntityNameStrings('настройку', 'настройки');
    }

    protected function setupListOperation(): void
    {
        CRUD::orderBy('sort')->orderBy('id');
        CRUD::setDefaultPageLength(50);

        CRUD::column('group')->label('Раздел');
        CRUD::column('label')->label('Настройка');
        // Телефоны хранятся JSON-ом — в списке они строкой: «+7 (911) 123-43-43 (офис), …».
        CRUD::column('value')->label('Значение')->limit(80)->value(fn (Setting $setting) => $setting->type === SettingType::PhoneList
            ? PhoneList::summary($setting->value)
            : $setting->value);
    }

    protected function setupUpdateOperation(): void
    {
        /** @var Setting $setting */
        $setting = CRUD::getCurrentEntry();

        $field = CRUD::field('value')->label($setting->label)->type($setting->type->fieldType());

        if ($setting->hint) {
            $field->hint($setting->hint);
        }

        if ($setting->type === SettingType::UrlList) {
            // Правило-объект в validationRules() поля не передать: Backpack принимает там только строку.
            CRUD::setValidation(['value' => ['nullable', 'string', 'max:5000', new UrlPerLine]]);
            $field->attributes(['rows' => 5, 'spellcheck' => 'false']);
        } elseif ($setting->type === SettingType::PhoneList) {
            CRUD::setValidation(['value' => ['nullable', 'array', new ContactWayRows(self::PHONES_MAX, 'note', only: ContactWayType::Phone)]]);
            $field->ways('channels')->wayType('phone')->max(self::PHONES_MAX);
            CRUD::field('phone_mask')->type('view')->view('admin.phone-mask');
        } elseif ($setting->type === SettingType::Telegram) {
            CRUD::setValidation(['value' => ['nullable', 'string', 'max:255', new TelegramUsername]]);
            $field->attributes(Telegram::INPUT_ATTRIBUTES);
        } else {
            $field->validationRules(match ($setting->type) {
                SettingType::Boolean => 'boolean',
                SettingType::Url => 'nullable|url|max:2000',
                SettingType::Email => 'nullable|email|max:255',
                SettingType::Textarea => 'nullable|string|max:5000',
                SettingType::Text => 'nullable|string|max:1000',
            });
        }

        $this->useFieldLabelsInValidationErrors();
    }
}
