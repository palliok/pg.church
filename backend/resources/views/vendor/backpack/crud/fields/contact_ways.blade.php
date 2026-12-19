{{-- contact_ways: способы связи строками — тип, значение и текст (ссылки объявления и события, ways=links)
     или подпись (способы человека, ways=channels). Тип подбирается по значению сам, а сотрудник может выбрать другой:
     номер — для WhatsApp или Telegram. Строки добавляются, удаляются и перетаскиваются за ⠿. Отправляется
     name[N][type|value|text|note]; без строк — пустая строка, чтобы сохранение убрало все. Скрипт повторяет
     App\Support\ContactWay::parseAs() упрощённо, только чтобы ошибку было видно сразу; окончательно строки
     проверяет App\Rules\ContactWayRows. Поле main_button_items слушает событие ways:change.
     wayType — один тип у всех строк (телефоны церкви в настройках): выбора типа нет, у телефона — маска (admin.phone-mask). --}}
@php
    $isLinks = ($field['ways'] ?? 'links') === 'links';
    $only = $field['wayType'] ?? null;
    $rows = old_empty_or_null($field['name'], []) ?? $field['value'] ?? $field['default'] ?? [];
    $rows = is_string($rows) ? (json_decode($rows, true) ?? []) : (array) $rows;
    $rows = array_values(array_filter($rows, 'is_array'));
    $types = collect(\App\Enums\ContactWayType::cases())->mapWithKeys(fn ($type) => [$type->value => $type->label()]);
    $types = $only ? $types->only($only) : $types;
    $addText = match (true) {
        $isLinks => 'Добавить ссылку или телефон',
        $only === 'phone' => 'Добавить телефон',
        default => 'Добавить способ связи',
    };
@endphp

@include('crud::fields.inc.wrapper_start')
    <label>{!! $field['label'] !!}</label>
    <input type="hidden" name="{{ $field['name'] }}" value="">
    <div class="contact-ways" data-contact-ways data-name="{{ $field['name'] }}" data-label="{{ $isLinks ? 'text' : 'note' }}"
         data-max="{{ $field['max'] ?? 6 }}" data-rows='@json($rows)' data-types='@json($types)'
         @if ($only) data-only="{{ $only }}" @endif
         @if ($only === 'phone') data-value-attributes='@json(\App\Support\Phone::INPUT_ATTRIBUTES)' @endif>
        <div class="contact-ways-rows"></div>
        <button type="button" class="btn btn-sm btn-outline-secondary" data-add>
            <i class="la la-plus me-1"></i>{{ $addText }}
        </button>
    </div>

    @if (isset($field['hint']))
        <p class="help-block">{!! $field['hint'] !!}</p>
    @endif
@include('crud::fields.inc.wrapper_end')

@once
@push('crud_fields_styles')
<style>
    /* Строка: ⠿, поля и крестик. У ссылок сначала текст, у человека — тип; на узком экране поля друг под другом. */
    .contact-ways-row { display: grid; gap: .5rem; align-items: start; margin-bottom: .5rem; }
    .contact-ways[data-label="text"] .contact-ways-row { grid-template-columns: 1.25rem minmax(0, 1fr) 9.5rem minmax(0, 1.3fr) 2.25rem; }
    .contact-ways[data-label="note"] .contact-ways-row { grid-template-columns: 1.25rem 9.5rem minmax(0, 1.3fr) minmax(0, 1fr) 2.25rem; }
    .contact-ways[data-only] .contact-ways-row { grid-template-columns: 1.25rem minmax(0, 1fr) minmax(0, 1fr) 2.25rem; }
    .contact-ways-handle { align-self: center; color: var(--tblr-secondary); text-align: center; cursor: grab; user-select: none; }
    .contact-ways-row.is-dragging { opacity: .4; }
    .contact-ways-remove { width: 2.25rem; height: 2.25rem; padding: 0; }
    .contact-ways-error { grid-column: 2 / -2; margin-top: -.25rem; font-size: .8125rem; color: var(--tblr-danger); }
    @media (max-width: 767.98px) {
        .contact-ways[data-label] .contact-ways-row { grid-template-columns: 1.25rem minmax(0, 1fr) 2.25rem; margin-bottom: 1rem; }
        .contact-ways-row > .form-control, .contact-ways-row > .form-select, .contact-ways-error { grid-column: 2; }
        .contact-ways-handle { grid-column: 1; grid-row: 1; }
        .contact-ways-remove { grid-column: 3; grid-row: 1; }
    }
</style>
@endpush

@push('crud_fields_scripts')
<script>
    jQuery(function () {
        const HOSTS = {
            't.me': 'telegram', 'telegram.me': 'telegram', 'wa.me': 'whatsapp', 'api.whatsapp.com': 'whatsapp', 'whatsapp.com': 'whatsapp',
            'chat.whatsapp.com': 'whatsapp', 'max.ru': 'max', 'vk.com': 'vk', 'vk.ru': 'vk',
        };
        const EXAMPLES = {
            phone: '+7 921 000-12-34', telegram: '@ник, t.me/ник или номер', whatsapp: 'номер или wa.me/…', max: 'ссылка max.ru/…',
            vk: 'vk.com/ник или @ник', email: 'name@mail.ru', link: 'https://…',
        };

        // Как App\Support\Phone::isValid(): российский из 10 цифр (с 7 или 8 впереди) или другой страны с «+».
        function isPhone(value) {
            const digits = value.replace(/\D/g, '');
            const plus = value.startsWith('+');

            if (!/^\+?[\d\s()-]+$/.test(value)) return false;
            if (digits.length === 11 && (digits[0] === '7' || (digits[0] === '8' && !plus))) return true;
            if (digits.length === 10 && !plus) return true;

            return plus && digits[0] !== '7' && digits.length >= 8 && digits.length <= 15;
        }

        const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

        // Домен, если значение — адрес сайта (с https:// или без), иначе null.
        function hostOf(value) {
            if (!/^(https?:\/\/)?([\p{L}\p{N}_-]+\.)+[a-z]{2,}([/?#]\S*)?$/iu.test(value)) return null;

            try {
                return new URL(/^https?:\/\//i.test(value) ? value : 'https://' + value).hostname.toLowerCase().replace(/^(www|m)\./, '');
            } catch {
                return null;
            }
        }

        // Тип по значению, когда выбранный не подходит.
        function detect(value) {
            const host = hostOf(value);

            if (value === '') return null;
            if (isEmail(value)) return 'email';
            if (host !== null) return HOSTS[host] ?? 'link';
            if (value.startsWith('@')) return 'telegram';

            return isPhone(value) ? 'phone' : null;
        }

        // Подходит ли значение к типу — как ContactWay::parseAs().
        function fits(type, value) {
            const host = isEmail(value) ? null : hostOf(value);
            const nick = value.startsWith('@') ? value.slice(1) : (host === null ? value : null);

            switch (type) {
                case 'phone': return isPhone(value);
                case 'telegram': return isPhone(value) || HOSTS[host] === 'telegram' || /^[A-Za-z0-9_]{4,32}$/.test(nick ?? '');
                case 'whatsapp': return isPhone(value) || HOSTS[host] === 'whatsapp';
                case 'vk': return HOSTS[host] === 'vk' || /^[A-Za-z0-9_.]{2,32}$/.test(nick ?? '');
                case 'max': return host === 'max.ru';
                case 'email': return isEmail(value);
                default: return host !== null;
            }
        }

        document.querySelectorAll('[data-contact-ways]').forEach((box) => {
            const list = box.querySelector('.contact-ways-rows');
            const addButton = box.querySelector('[data-add]');
            const types = JSON.parse(box.dataset.types);
            const isLinks = box.dataset.label === 'text';
            const only = box.dataset.only ?? null;
            const valueAttributes = JSON.parse(box.dataset.valueAttributes || '{}');
            const max = Number(box.dataset.max);
            let dragged = null;

            const changed = () => box.dispatchEvent(new CustomEvent('ways:change', { bubbles: true }));

            // Имена полей — по порядку строк, чтобы сервер получил их в том же порядке.
            function renumber() {
                [...list.children].forEach((row, index) => {
                    row.querySelectorAll('[data-key]').forEach((input) => {
                        input.name = `${box.dataset.name}[${index}][${input.dataset.key}]`;
                    });
                });
                addButton.hidden = list.children.length >= max;
            }

            function input(key, value, placeholder, maxLength) {
                const element = document.createElement('input');
                element.type = 'text';
                element.className = 'form-control';
                element.dataset.key = key;
                element.value = value ?? '';
                element.placeholder = placeholder;
                element.maxLength = maxLength;
                element.spellcheck = false;

                return element;
            }

            function addRow(data = {}) {
                const row = document.createElement('div');
                const handle = document.createElement('span');
                const type = document.createElement('select');
                const value = input('value', data.value, isLinks ? 'Ссылка, телефон или @ник' : '+7 921 000-12-34, @ник, vk.com/ник', 300);
                const label = isLinks
                    ? input('text', data.text, 'Текст: «Анкета для записи»', 60)
                    : input('note', data.note, only === 'phone' ? 'Подпись, необязательно: «офис»' : 'Подпись, необязательно: «рабочий»', 60);
                const remove = document.createElement('button');
                const error = document.createElement('div');

                row.className = 'contact-ways-row';
                handle.className = 'contact-ways-handle';
                handle.textContent = '⠿';
                handle.title = 'Перетащите, чтобы поменять порядок';
                type.className = 'form-select';
                type.dataset.key = 'type';
                type.setAttribute('aria-label', 'Тип');
                Object.entries(types).forEach(([key, name]) => type.add(new Option(name, key)));
                type.value = only ?? (data.type && types[data.type] ? data.type : (detect(value.value) ?? 'phone'));
                type.hidden = only !== null;
                value.setAttribute('aria-label', only === 'phone' ? 'Номер' : 'Значение');
                Object.entries(valueAttributes).forEach(([name, attribute]) => value.setAttribute(name, attribute));
                remove.type = 'button';
                remove.className = 'btn btn-ghost-danger contact-ways-remove';
                remove.innerHTML = '<i class="la la-times"></i>';
                remove.setAttribute('aria-label', 'Удалить строку');
                error.className = 'contact-ways-error';
                error.hidden = true;

                // Сменили значение и оно не подходит к типу — тип подбирается заново; выбранный вручную подходящий остаётся.
                function check(retype) {
                    const text = value.value.trim();
                    const detected = detect(text);

                    if (retype && only === null && text !== '' && !fits(type.value, text) && detected !== null) {
                        type.value = detected;
                    }

                    const wrong = text !== '' && !fits(type.value, text);
                    error.hidden = !wrong;
                    error.textContent = wrong ? `Не подходит для типа «${types[type.value]}» (пример: ${EXAMPLES[type.value]})` : '';
                    value.dataset.wrong = wrong ? '1' : '';
                    value.classList.toggle('is-invalid', wrong);
                }

                value.addEventListener('input', () => check(true));
                type.addEventListener('change', () => check(false));
                remove.addEventListener('click', () => {
                    row.remove();
                    if (list.children.length === 0) addRow();
                    renumber();
                    changed();
                });

                // Перетаскивается вся строка, но только если взяли за ⠿: иначе не выделить текст в поле.
                handle.addEventListener('pointerdown', () => { row.draggable = true; });
                handle.addEventListener('pointerup', () => { row.draggable = false; });
                row.addEventListener('dragstart', (event) => {
                    dragged = row;
                    row.classList.add('is-dragging');
                    event.dataTransfer.effectAllowed = 'move';
                });
                row.addEventListener('dragend', () => {
                    row.draggable = false;
                    row.classList.remove('is-dragging');
                    dragged = null;
                    renumber();
                    changed();
                });

                if (isLinks) {
                    row.append(handle, label, type, value, remove, error);
                } else {
                    row.append(handle, type, value, label, remove, error);
                }
                list.append(row);
                check(false);

                return row;
            }

            list.addEventListener('dragover', (event) => {
                if (!dragged) return;
                event.preventDefault();
                const target = event.target.closest('.contact-ways-row');
                if (!target || target === dragged) return;
                const after = event.clientY > target.getBoundingClientRect().top + target.offsetHeight / 2;
                list.insertBefore(dragged, after ? target.nextSibling : target);
            });
            list.addEventListener('input', changed);

            // При ошибке сервера Backpack красит все поля в обёртке. Красным остаётся только значение, которое не подходит к типу.
            new MutationObserver((records) => records.forEach(({ target }) => {
                if (target.classList.contains('is-invalid') && target.dataset.wrong !== '1') {
                    target.classList.remove('is-invalid');
                }
            })).observe(list, { subtree: true, attributes: true, attributeFilter: ['class'] });

            // Пустая строка в конце уже есть — фокус в неё, вторая пустая не нужна.
            addButton.addEventListener('click', () => {
                const last = list.lastElementChild;
                const blank = last && [...last.querySelectorAll('input')].every((field) => field.value.trim() === '');
                const row = blank ? last : addRow();

                renumber();
                row.querySelector('input').focus();
                changed();
            });

            const rows = JSON.parse(box.dataset.rows || '[]');
            (rows.length > 0 ? rows : [{}]).forEach((row) => addRow(row));
            renumber();
        });
    });
</script>
@endpush
@endonce
