{{-- Форма объявления: поля дат только выбранного типа «Когда» (со связанным событием — ни одного и без места).
     Галочки основной кнопки строит само поле main_button_items. --}}
@include('admin.directory-suggest')
@push('crud_fields_scripts')
<script>
    jQuery(function () {
        const fieldsByType = {
            date: ['event_date', 'event_date_end'],
            until: ['deadline'],
            weekly: ['weekday', 'weekly_time'],
        };

        // Со связанным событием дата, время и место — из него: «Когда» с датами и «Где» скрыты, сервер их не сохранит.
        // Уточнение остаётся.
        function updateWhen() {
            const linked = Boolean(crud.field('event_id').value);
            const type = crud.field('when_type').value;

            ['when_type', 'place'].forEach((name) => crud.field(name).show(!linked));
            for (const [fieldType, names] of Object.entries(fieldsByType)) {
                names.forEach((name) => crud.field(name).show(!linked && type === fieldType));
            }
        }

        crud.field('event_id').onChange(updateWhen);
        crud.field('when_type').onChange(updateWhen);
        updateWhen();
    });
</script>
@endpush
