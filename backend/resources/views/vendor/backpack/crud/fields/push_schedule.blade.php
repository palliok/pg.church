{{-- push_schedule: сроки push-уведомлений строками, их можно добавлять и удалять.
     mode=event — напоминания от начала события: «За [N] [минут|часов|дней] до начала», «в день события в [время]»;
     частые сроки включаются кнопками. Рядом со строкой — когда она уйдёт, по полям «Дата и время начала» и «Весь день»
     этой же формы. Отправляется name[N][amount|unit|time]; проверяет App\Rules\EventReminderRows, к виду для хранения
     приводит App\Support\EventReminder (повторяет его remindAt() здесь, только для подписи).
     mode=announcement — дата и время (datetime-local), name[N]; проверяет App\Rules\PushTimeRows.
     Без строк — пустая строка, чтобы сохранение убрало все. --}}
@php
    $isEvent = ($field['mode'] ?? 'event') === 'event';
    $rows = old_empty_or_null($field['name'], []) ?? $field['value'] ?? $field['default'] ?? [];
    $rows = is_string($rows) ? (json_decode($rows, true) ?? []) : (array) $rows;
    $rows = $isEvent
        ? array_map(fn (array $row) => isset($row['unit']) ? $row : \App\Support\EventReminder::toRow($row), array_values(array_filter($rows, 'is_array')))
        : array_map(fn (string $time) => str_replace(' ', 'T', substr($time, 0, 16)), array_values(array_filter($rows, 'is_string')));
    $presets = $isEvent ? [
        'за час' => ['amount' => 1, 'unit' => 'hours'],
        'за 3 часа' => ['amount' => 3, 'unit' => 'hours'],
        'утром в день события' => ['unit' => 'day', 'time' => '09:00'],
        'накануне вечером' => ['amount' => 1, 'unit' => 'days', 'time' => '19:00'],
    ] : [];
@endphp

@include('crud::fields.inc.wrapper_start')
    <label>{!! $field['label'] !!}</label>
    <input type="hidden" name="{{ $field['name'] }}" value="">
    <div class="push-schedule" data-push-schedule data-mode="{{ $isEvent ? 'event' : 'announcement' }}" data-name="{{ $field['name'] }}"
         data-max="{{ $isEvent ? \App\Support\EventReminder::MAX : \App\Models\Announcement::PUSH_TIMES_MAX }}"
         data-now="{{ now()->format('Y-m-d\TH:i') }}" data-all-day-time="{{ \App\Support\EventReminder::ALL_DAY_TIME }}"
         data-rows='@json($rows)'>
        <div class="push-schedule-rows"></div>
        <div class="push-schedule-actions">
            @foreach ($presets as $label => $preset)
                <button type="button" class="btn btn-sm btn-pill btn-outline-secondary push-schedule-preset" data-preset='@json($preset)' aria-pressed="false">
                    <i class="la la-check"></i>{{ $label }}
                </button>
            @endforeach
            <button type="button" class="btn btn-sm btn-ghost-secondary" data-add>
                <i class="la la-plus me-1"></i>{{ $isEvent ? 'Свой срок' : 'Добавить время' }}
            </button>
        </div>
    </div>

    @if (isset($field['hint']))
        <p class="help-block">{!! $field['hint'] !!}</p>
    @endif
@include('crud::fields.inc.wrapper_end')

@once
@push('crud_fields_styles')
<style>
    /* Строка — фраза из полей: «За [3] [часа] до начала · чт, 4 дек., 16:00», крестик справа. */
    .push-schedule-rows:not(:empty) { margin-bottom: .5rem; }
    .push-schedule-row { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; padding: .375rem 0; border-bottom: 1px solid var(--tblr-border-color); }
    .push-schedule-row:first-child { border-top: 1px solid var(--tblr-border-color); }
    .push-schedule-row [hidden] { display: none !important; }
    .push-schedule-pair { display: inline-flex; align-items: center; gap: .5rem; }
    .push-schedule-amount { width: 4.5rem; }
    /* Ширина — по выбранному сроку, а не по самому длинному «в день события»: фраза не рвётся пустотой. */
    .push-schedule-unit { width: auto; field-sizing: content; }
    .push-schedule-time { width: 7rem; }
    .push-schedule-at { width: 14rem; }
    .push-schedule-when { margin-left: .25rem; color: var(--tblr-secondary); font-size: .875rem; }
    .push-schedule-when.is-late { color: var(--tblr-danger); }
    .push-schedule-remove { width: 2.25rem; height: 2.25rem; margin-left: auto; padding: 0; }
    .push-schedule-actions { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
    /* Частый срок — переключатель: включён — строка есть, нажали ещё раз — строка убралась. */
    .push-schedule-preset .la-check { display: none; margin-right: .25rem; }
    .push-schedule-preset[aria-pressed="true"] { border-color: var(--tblr-primary); background: var(--tblr-primary-lt); color: var(--tblr-primary); }
    .push-schedule-preset[aria-pressed="true"] .la-check { display: inline-block; }
    /* На телефоне подпись уходит под поля, крестик — рядом с ней справа. */
    @media (max-width: 575.98px) {
        .push-schedule-amount { width: 3.5rem; padding-inline: .5rem; }
        .push-schedule-time { width: 6.25rem; padding-inline: .5rem; }
        .push-schedule-when { flex: 1 0 60%; margin-left: 0; }
    }
</style>
@endpush

@push('crud_fields_scripts')
<script>
    jQuery(function () {
        const MINUTE = 60 * 1000;
        const DAY = 24 * 60 * MINUTE;
        const FORMAT = new Intl.DateTimeFormat('ru', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
        const WEEKDAY = new Intl.DateTimeFormat('ru', { timeZone: 'UTC', weekday: 'long' });
        const UNITS = {
            minutes: ['минуту', 'минуты', 'минут'],
            hours: ['час', 'часа', 'часов'],
            days: ['день', 'дня', 'дней'],
        };

        // Время по Москве как метка UTC: сравнивать и подписывать, не завися от часового пояса компьютера.
        function moment(value) {
            const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(value || '');

            return match ? Date.UTC(+match[1], match[2] - 1, +match[3], +(match[4] || 0), +(match[5] || 0)) : null;
        }

        const clock = (time) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(time || '') ? moment('2000-01-01T' + time) - moment('2000-01-01') : null);

        // «за 1 час», «за 2 часа», «за 5 часов».
        function plural(n, forms) {
            const tens = n % 100;
            const ones = n % 10;

            if (tens >= 11 && tens <= 14) return forms[2];
            if (ones === 1) return forms[0];

            return ones >= 2 && ones <= 4 ? forms[1] : forms[2];
        }

        // Строка напоминания одним ключом, чтобы узнать повтор: «за 1 час» и «за 60 минут» — одно и то же.
        function reminderKey(row) {
            const amount = Number(row.amount);

            if (row.unit === 'day') return 'd0@' + row.time;
            if (row.unit === 'days') return 'd' + amount + '@' + row.time;

            return 'm' + amount * (row.unit === 'hours' ? 60 : 1);
        }

        // Как App\Support\EventReminder::remindAt(); null — строка заполнена не до конца.
        function remindAt(row, start, allDay, allDayTime) {
            const amount = Number(row.amount);
            const day = Math.floor(start / DAY) * DAY;

            if (row.unit === 'day' || row.unit === 'days') {
                const time = clock(row.time);
                const days = row.unit === 'day' ? 0 : amount;

                return time === null || !Number.isInteger(days) || days < 0 || (row.unit === 'days' && row.amount === '') ? null : day - days * DAY + time;
            }
            if (!Number.isInteger(amount) || amount < 1 || row.amount === '') return null;

            return allDay ? day + allDayTime : start - amount * (row.unit === 'hours' ? 60 : 1) * MINUTE;
        }

        document.querySelectorAll('[data-push-schedule]').forEach((box) => {
            const form = box.closest('form');
            const list = box.querySelector('.push-schedule-rows');
            const addButton = box.querySelector('[data-add]');
            const presets = [...box.querySelectorAll('[data-preset]')];
            const isEvent = box.dataset.mode === 'event';
            const max = Number(box.dataset.max);
            const now = moment(box.dataset.now);
            const allDayTime = clock(box.dataset.allDayTime);

            const rowData = (row) => Object.fromEntries([...row.querySelectorAll('[data-key]')].map((input) => [input.dataset.key, input.value.trim()]));

            // Подпись строки: когда уйдёт, а если не уйдёт — почему.
            function describe(row) {
                const when = row.querySelector('.push-schedule-when');
                let at = null;
                let late = false;

                if (isEvent) {
                    const start = moment(form?.querySelector('[name="starts_at"]')?.value);
                    const allDay = form?.querySelector('input[type="hidden"][name="all_day"]')?.value === '1';

                    at = start === null ? null : remindAt(rowData(row), start, allDay, allDayTime);
                    late = at !== null && at >= (allDay ? Math.floor(start / DAY) * DAY + DAY : start);
                } else {
                    at = moment(row.querySelector('[data-key]').value);
                }

                when.classList.toggle('is-late', late);
                if (at === null) {
                    when.textContent = '';
                } else if (late) {
                    when.textContent = 'позже начала — не уйдёт';
                } else {
                    when.textContent = (isEvent ? FORMAT.format(at) : WEEKDAY.format(at)) + (at <= now ? ' · время прошло' : '');
                }
            }

            // Видимые части строки по сроку и согласованные с числом названия: «За 3 часа до начала», «в день события в 09:00».
            function shape(row) {
                const unit = row.querySelector('[data-key="unit"]');
                const amount = Math.abs(parseInt(row.querySelector('[data-key="amount"]').value, 10) || 0);

                [...unit.options].forEach((option) => {
                    if (UNITS[option.value]) option.textContent = plural(amount, UNITS[option.value]);
                });
                row.querySelectorAll('[data-show]').forEach((element) => {
                    element.hidden = !element.dataset.show.split(' ').includes(unit.value);
                });
            }

            // Имена полей — по порядку строк. Включённые частые сроки отмечаются, лишние строки добавить нельзя.
            function refresh() {
                const keys = [];

                [...list.children].forEach((row, index) => {
                    row.querySelectorAll('[data-key]').forEach((input) => {
                        input.name = isEvent ? `${box.dataset.name}[${index}][${input.dataset.key}]` : `${box.dataset.name}[${index}]`;
                    });
                    if (isEvent) {
                        shape(row);
                        keys.push(reminderKey(rowData(row)));
                    }
                    describe(row);
                });

                const full = list.children.length >= max;
                addButton.hidden = full;
                presets.forEach((button) => {
                    const on = keys.includes(reminderKey(JSON.parse(button.dataset.preset)));
                    button.setAttribute('aria-pressed', String(on));
                    button.disabled = full && !on;
                });
            }

            function control(tag, key, className, value) {
                const element = document.createElement(tag);
                element.className = className;
                element.dataset.key = key;
                if (tag === 'input') element.value = value ?? '';

                return element;
            }

            // Слово и поле, которые не разрываются переносом: «За [3]», «в [19:00]».
            function part(show, ...children) {
                const element = document.createElement('span');
                element.className = 'push-schedule-pair';
                element.dataset.show = show;
                element.append(...children.map((child) => (typeof child === 'string' ? document.createTextNode(child) : child)));

                return element;
            }

            function addRow(data) {
                const row = document.createElement('div');
                const when = document.createElement('span');
                const remove = document.createElement('button');

                row.className = 'push-schedule-row';
                when.className = 'push-schedule-when';
                remove.type = 'button';
                remove.className = 'btn btn-ghost-danger push-schedule-remove';
                remove.innerHTML = '<i class="la la-times"></i>';
                remove.setAttribute('aria-label', 'Удалить');
                remove.addEventListener('click', () => {
                    row.remove();
                    refresh();
                });

                if (isEvent) {
                    const amount = control('input', 'amount', 'form-control push-schedule-amount', data.amount);
                    const unit = control('select', 'unit', 'form-select push-schedule-unit');
                    const time = control('input', 'time', 'form-control push-schedule-time', data.time);

                    amount.type = 'number';
                    amount.min = '0';
                    amount.inputMode = 'numeric';
                    amount.setAttribute('aria-label', 'За сколько');
                    ['minutes', 'hours', 'days'].forEach((value) => unit.add(new Option(UNITS[value][2], value)));
                    unit.add(new Option('в день события', 'day'));
                    unit.value = UNITS[data.unit] || data.unit === 'day' ? data.unit : 'hours';
                    unit.setAttribute('aria-label', 'Срок');
                    time.type = 'time';
                    time.setAttribute('aria-label', 'Во сколько');
                    row.append(part('minutes hours days', 'За', amount), unit, part('minutes hours', 'до начала'), part('days day', 'в', time));
                } else {
                    const at = control('input', '', 'form-control push-schedule-at', data);

                    at.type = 'datetime-local';
                    at.setAttribute('aria-label', 'Дата и время');
                    row.append(at);
                }

                row.append(when, remove);
                list.append(row);

                return row;
            }

            presets.forEach((button) => button.addEventListener('click', () => {
                const preset = JSON.parse(button.dataset.preset);
                const same = [...list.children].find((row) => reminderKey(rowData(row)) === reminderKey(preset));

                if (same) {
                    same.remove();
                } else {
                    addRow(preset);
                }
                refresh();
            }));

            addButton.addEventListener('click', () => {
                const row = addRow(isEvent ? { unit: 'hours' } : '');

                refresh();
                row.querySelector('input').focus();
            });

            // При ошибке сервера Backpack красит все поля в обёртке; что не так, видно по сообщению и подписи строки.
            new MutationObserver((records) => records.forEach(({ target }) => {
                if (target.classList.contains('is-invalid')) target.classList.remove('is-invalid');
            }))
                .observe(list, { subtree: true, attributes: true, attributeFilter: ['class'] });

            // Поменяли строку, начало или «Весь день» — подписи пересчитываются (переключатель меняет скрытое поле после клика).
            form?.addEventListener('input', () => refresh());
            form?.addEventListener('change', () => setTimeout(refresh));

            JSON.parse(box.dataset.rows || '[]').forEach((row) => addRow(row));
            refresh();
        });
    });
</script>
@endpush
@endonce
