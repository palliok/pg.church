{{-- event_color: цвет карточки события на сайте — обычные радиокнопки (crud::fields.radio), у каждой образец
     с тем же светом в углах, что на сайте (frontend/src/styles/global.css, --glow-ink; афиша — EventDetail.css).
     Значения — App\Enums\EventColor, пустое — «Автоматически». --}}
@php
    $field['inline'] = true;
    $field['options'] = collect($field['options'] ?? [])
        ->mapWithKeys(fn (string $label, string $value) => [
            $value => '<span class="event-color-swatch is-'.($value === '' ? 'auto' : e($value)).'" aria-hidden="true"></span>'.e($label),
        ])
        ->all();
@endphp

@include('crud::fields.radio')

@once
@push('crud_fields_styles')
<style>
    /* Образец — карточка в миниатюре, подпись рядом с ним. */
    [bp-field-name="color"] .form-check-label { display: inline-flex; align-items: center; gap: .5rem; cursor: pointer; }
    .event-color-swatch { flex: none; width: 2.5rem; height: 1.625rem; border-radius: .5rem; }
    .event-color-swatch.is-auto { border: 1px dashed var(--tblr-border-color-dark, #9aa0ac); }
    .event-color-swatch.is-dark {
        background:
            radial-gradient(70% 55% at 100% 0%, rgba(2, 183, 227, .85), rgba(2, 183, 227, 0) 70%),
            radial-gradient(60% 50% at 0% 100%, rgba(11, 74, 134, .55), rgba(11, 74, 134, 0) 72%),
            #231f20;
    }
    .event-color-swatch.is-wine {
        background:
            radial-gradient(70% 55% at 100% 0%, rgba(255, 120, 70, .85), rgba(255, 120, 70, 0) 70%),
            radial-gradient(60% 50% at 0% 100%, rgba(236, 58, 47, .55), rgba(236, 58, 47, 0) 72%),
            #742a2a;
    }
    .event-color-swatch.is-light {
        background:
            radial-gradient(70% 55% at 100% 0%, rgba(2, 183, 227, .38), rgba(2, 183, 227, 0) 70%),
            radial-gradient(60% 50% at 0% 100%, rgba(255, 255, 255, .7), rgba(255, 255, 255, 0) 72%),
            #e2e3da;
        box-shadow: inset 0 0 0 1px rgba(35, 31, 32, .12);
    }
    /* Сочельник и Рождество — хвоя, свет собран вокруг звезды (на сайте — global.css, .is-christmas);
       у Рождества внизу тёплый свет хлева. */
    .event-color-swatch.is-christmas-eve,
    .event-color-swatch.is-christmas {
        position: relative;
        background:
            radial-gradient(45% 55% at calc(100% - 8px) 8px, rgba(255, 236, 190, .9), rgba(255, 226, 160, .35) 35%, rgba(255, 226, 160, 0) 75%),
            #16402e;
    }
    .event-color-swatch.is-christmas {
        background:
            radial-gradient(45% 55% at calc(100% - 8px) 8px, rgba(255, 236, 190, .9), rgba(255, 226, 160, .35) 35%, rgba(255, 226, 160, 0) 75%),
            radial-gradient(40% 45% at 40% 100%, rgba(255, 178, 87, .8), rgba(255, 154, 60, 0) 100%),
            #16402e;
    }
    .event-color-swatch.is-christmas-eve::after,
    .event-color-swatch.is-christmas::after {
        content: '';
        position: absolute;
        top: 3px;
        right: 3px;
        width: 10px;
        height: 10px;
        background: #fff4d8;
        -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 0C12.7 7.3 16.7 11.3 24 12 16.7 12.7 12.7 16.7 12 24 11.3 16.7 7.3 12.7 0 12 7.3 11.3 11.3 7.3 12 0Z'/%3E%3C/svg%3E") center / contain no-repeat;
        mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 0C12.7 7.3 16.7 11.3 24 12 16.7 12.7 12.7 16.7 12 24 11.3 16.7 7.3 12.7 0 12 7.3 11.3 11.3 7.3 12 0Z'/%3E%3C/svg%3E") center / contain no-repeat;
    }
</style>
@endpush
@endonce
