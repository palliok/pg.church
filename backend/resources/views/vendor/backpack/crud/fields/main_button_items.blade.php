{{-- main_button_items: что лежит в основной кнопке — отмеченные строки «Ссылок и телефонов» (редактор contact_ways)
     и люди из «Людей». Галочки строит скрипт по этим полям прямо при вводе. Ссылка остаётся отмеченной по своему тексту,
     даже если строки переставили. Отправляется main_items[] («link:N», «contact:ID»); ничего не отмечено — пустая строка. --}}
@php
    $value = old_empty_or_null($field['name'], []) ?? $field['value'] ?? $field['default'] ?? [];
    $value = is_string($value) ? (json_decode($value, true) ?? []) : (array) $value;
@endphp

@include('crud::fields.inc.wrapper_start')
    <label>{!! $field['label'] !!}</label>
    <input type="hidden" name="{{ $field['name'] }}" value="">
    <div data-main-button-items data-field="{{ $field['name'] }}" data-selected='@json(array_values($value))'></div>

    @if (isset($field['hint']))
        <p class="help-block">{!! $field['hint'] !!}</p>
    @endif
@include('crud::fields.inc.wrapper_end')

@once
@push('crud_fields_scripts')
<script>
    jQuery(function () {
        const box = document.querySelector('[data-main-button-items]');

        if (!box) {
            return;
        }

        const linksBox = document.querySelector('[data-contact-ways][data-name="links"]');
        const peopleSelect = document.querySelector('select[name="contacts[]"]');
        const textInput = document.querySelector('input[name="main_text"]');
        let options = [];

        // Строки редактора ссылок. Номер — как у сервера (ContactWay::rows): пустые строки не считаются.
        // Отметить можно только строку с текстом и значением.
        const linkLines = () => [...(linksBox?.querySelectorAll('.contact-ways-row') ?? [])]
            .map((row) => ({ text: row.querySelector('[data-key="text"]').value.trim(), value: row.querySelector('[data-key="value"]').value.trim() }))
            .filter((link) => link.text !== '' || link.value !== '')
            .map((link, index) => ({ ...link, index }))
            .filter((link) => link.text !== '' && link.value !== '');

        // Подпись человека в списке — «Анна · служение детям», на кнопке — только имя.
        const people = () => [...(peopleSelect?.selectedOptions ?? [])]
            .filter((option) => option.value !== '')
            .map((option) => ({ id: option.value, name: option.textContent.split(' · ')[0].trim(), label: option.textContent.trim() }));

        // Отметки помнятся по тексту ссылки и id человека: переставили строки — отмечена та же ссылка.
        const marked = new Set();
        const startLinks = linkLines();

        JSON.parse(box.dataset.selected || '[]').forEach((item) => {
            const link = String(item).match(/^link:(\d+)$/);

            const start = link ? startLinks.find((line) => line.index === Number(link[1])) : null;

            if (start) {
                marked.add('text:' + start.text);
            } else if (String(item).startsWith('contact:')) {
                marked.add(String(item));
            }
        });

        // Подсказка в поле надписи — что будет на кнопке, если своей не написать.
        function updatePlaceholder() {
            const checked = options.filter((option) => marked.has(option.mark));

            if (textInput) {
                textInput.placeholder = checked.length === 0 ? 'Кнопки не будет: отметьте, что в ней'
                    : checked.length === 1 ? checked[0].name
                        : 'Нужна надпись, например «Регистрация»';
            }
        }

        function render() {
            options = [
                ...linkLines().map((link) => ({ key: 'link:' + link.index, mark: 'text:' + link.text, name: link.text, label: link.text, detail: link.value })),
                ...people().map((person) => ({ key: 'contact:' + person.id, mark: 'contact:' + person.id, name: person.name, label: person.label, detail: 'все способы связи' })),
            ];

            box.replaceChildren();

            if (options.length === 0) {
                const empty = document.createElement('p');
                empty.className = 'text-muted mb-1';
                empty.textContent = 'Сначала заполните «Ссылки и телефоны» или выберите людей.';
                box.append(empty);
            }

            for (const option of options) {
                const row = document.createElement('label');
                const input = document.createElement('input');
                const text = document.createElement('span');
                const detail = document.createElement('span');

                row.className = 'form-check mb-1';
                input.type = 'checkbox';
                input.className = 'form-check-input';
                input.name = box.dataset.field + '[]';
                input.value = option.key;
                input.checked = marked.has(option.mark);
                input.addEventListener('change', () => {
                    input.checked ? marked.add(option.mark) : marked.delete(option.mark);
                    updatePlaceholder();
                });
                text.className = 'form-check-label';
                text.textContent = option.label;
                detail.className = 'text-muted';
                detail.textContent = ' — ' + option.detail;

                text.append(detail);
                row.append(input, text);
                box.append(row);
            }

            updatePlaceholder();
        }

        linksBox?.addEventListener('ways:change', render);
        jQuery(peopleSelect).on('change', render);
        render();
    });
</script>
@endpush
@endonce
