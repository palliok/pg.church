{{-- Подсказки из справочника «Места» для полей с list="directory-places". Поле остаётся свободным текстом.
     Выбрали место — в поле address (если оно есть в форме) подставляется его адрес. Значения копируются, связи нет.
     Люди из «Контактов» выбираются в поле «Люди» и не копируются. --}}
@once
@php
    $directoryPlaces = \App\Models\Place::query()->orderBy('name')->get(['name', 'address']);
@endphp
@push('crud_fields_scripts')
<datalist id="directory-places">
    @foreach ($directoryPlaces as $place)
        <option value="{{ $place->name }}" label="{{ $place->address }}"></option>
    @endforeach
</datalist>
<script>
    jQuery(function () {
        const places = @json($directoryPlaces);
        const same = (a, b) => (a ?? '').trim().toLocaleLowerCase('ru') === (b ?? '').trim().toLocaleLowerCase('ru');
        // crud.field() ругается в консоль на поле, которого нет в форме.
        const has = (name) => document.querySelector(`[name="${name}"]`) !== null;

        // Подставляется в пустое поле или поверх значения из того же справочника; введённое руками не трогается.
        function fill(name, value, known) {
            const field = crud.field(name);
            const current = (field.value ?? '').trim();

            if (current === value || (current !== '' && !known.some((item) => same(item, current)))) {
                return;
            }

            field.input.value = value;
            field.change();
        }

        if (has('place') && has('address')) {
            crud.field('place').onChange(function (field) {
                const place = places.find((place) => same(place.name, field.value));

                if (place) {
                    fill('address', place.address ?? '', places.map((place) => place.address ?? ''));
                }
            });
        }
    });
</script>
@endpush
@endonce
