<?php

use App\Support\ContactWay;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Справочник «Контакты» — люди со всеми способами связи (телефоны, мессенджеры, почта). Объявления и события
     * на них ссылаются, а не копируют имя и номер. Основная кнопка — своя надпись и что в ней лежит: строки ссылок
     * и люди, одно или несколько. В строках ссылок можно писать телефон и ник.
     *
     * Введённое переносится: контакт объявления становится человеком справочника (тот же, если имя и номер совпали),
     * номер без имени — строкой «Позвонить», основное действие — кнопкой с одним вариантом.
     */
    public function up(): void
    {
        Schema::table('contacts', function (Blueprint $table) {
            $table->string('role', 60)->nullable()->after('name');
            $table->json('channels')->nullable()->after('role');
        });

        Schema::create('announcement_contact', function (Blueprint $table) {
            $table->foreignId('announcement_id')->constrained()->cascadeOnDelete();
            $table->foreignId('contact_id')->constrained()->cascadeOnDelete();
            $table->primary(['announcement_id', 'contact_id']);
        });

        Schema::create('contact_event', function (Blueprint $table) {
            $table->foreignId('contact_id')->constrained()->cascadeOnDelete();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->primary(['contact_id', 'event_id']);
        });

        foreach (['announcements', 'events'] as $name) {
            Schema::table($name, function (Blueprint $table) {
                $table->string('main_text', 40)->nullable()->after('links');
                $table->json('main_items')->nullable()->after('main_text');
            });

            $this->typeLinks($name);
        }

        DB::table('events')->whereNotNull('main_link')->get(['id', 'main_link'])->each(fn (object $row) => DB::table('events')
            ->where('id', $row->id)->update(['main_items' => json_encode(['link:'.$row->main_link])]));
        $this->moveAnnouncementContacts();

        DB::table('contacts')->get(['id', 'phone'])->each(fn (object $row) => DB::table('contacts')->where('id', $row->id)
            ->update(['channels' => json_encode([['type' => 'phone', 'value' => $row->phone, 'note' => null]])]));

        Schema::table('contacts', fn (Blueprint $table) => $table->dropColumn('phone'));
        Schema::table('events', fn (Blueprint $table) => $table->dropColumn('main_link'));
        Schema::table('announcements', fn (Blueprint $table) => $table->dropColumn(['main_action', 'main_link', 'contact_name', 'contact_phone']));
    }

    /**
     * Прежний контакт — первый человек с номером, основное действие — первое в кнопке. Телефоны и ники
     * из строк ссылок, люди без номера и подписи кнопок в прежнем виде не помещаются и теряются.
     */
    public function down(): void
    {
        Schema::table('contacts', fn (Blueprint $table) => $table->string('phone', 30)->nullable()->after('name'));
        Schema::table('events', fn (Blueprint $table) => $table->unsignedSmallInteger('main_link')->nullable()->after('links'));
        Schema::table('announcements', function (Blueprint $table) {
            $table->string('main_action', 10)->default('none')->after('links');
            $table->unsignedTinyInteger('main_link')->nullable()->after('main_action');
            $table->string('contact_name', 60)->nullable()->after('main_link');
            $table->string('contact_phone', 30)->nullable()->after('contact_name');
        });

        $phones = [];

        foreach (DB::table('contacts')->get(['id', 'name', 'channels']) as $row) {
            $phone = collect(json_decode($row->channels ?? '[]', true))->firstWhere('type', 'phone')['value'] ?? null;
            $phones[$row->id] = ['name' => $row->name, 'phone' => $phone];
            DB::table('contacts')->where('id', $row->id)->update(['phone' => $phone]);
        }

        DB::table('contacts')->whereNull('phone')->delete();

        foreach (['events', 'announcements'] as $name) {
            foreach (DB::table($name)->get(['id', 'links', 'main_items']) as $row) {
                [$links, $index] = $this->untypeLinks(json_decode($row->links ?? '[]', true) ?: []);
                $main = json_decode($row->main_items ?? '[]', true)[0] ?? '';
                $mainLink = preg_match('/^link:(\d+)$/', $main, $match) ? ($index[(int) $match[1]] ?? null) : null;
                $update = ['links' => $links === [] ? null : json_encode($links, JSON_UNESCAPED_UNICODE)];

                if ($name === 'events') {
                    DB::table($name)->where('id', $row->id)->update([...$update, 'main_link' => $mainLink]);

                    continue;
                }

                $contactId = DB::table('announcement_contact')->where('announcement_id', $row->id)
                    ->whereIn('contact_id', array_keys(array_filter($phones, fn (array $contact) => $contact['phone'] !== null)))
                    ->orderBy('contact_id')->value('contact_id');
                $isCall = $contactId !== null && $main === 'contact:'.$contactId;

                DB::table($name)->where('id', $row->id)->update([
                    ...$update,
                    'main_action' => $mainLink !== null ? 'link' : ($isCall ? 'contact' : 'none'),
                    'main_link' => $mainLink,
                    'contact_name' => $contactId ? $phones[$contactId]['name'] : null,
                    'contact_phone' => $contactId ? $phones[$contactId]['phone'] : null,
                ]);
            }
        }

        Schema::dropIfExists('contact_event');
        Schema::dropIfExists('announcement_contact');

        Schema::table('contacts', function (Blueprint $table) {
            $table->string('phone', 30)->nullable(false)->change();
            $table->dropColumn(['role', 'channels']);
        });

        foreach (['announcements', 'events'] as $name) {
            Schema::table($name, fn (Blueprint $table) => $table->dropColumn(['main_text', 'main_items']));
        }
    }

    /**
     * Ссылки [{text, url}] → [{text, type, value}]: t.me, vk.com и подобные получают свой значок.
     */
    private function typeLinks(string $table): void
    {
        foreach (DB::table($table)->whereNotNull('links')->get(['id', 'links']) as $row) {
            $links = array_map(fn (array $link) => [
                'text' => $link['text'],
                ...(ContactWay::parse($link['url']) ?? ['type' => 'link', 'value' => $link['url']]),
            ], json_decode($row->links, true) ?: []);

            DB::table($table)->where('id', $row->id)->update(['links' => json_encode($links, JSON_UNESCAPED_UNICODE)]);
        }
    }

    /**
     * Обратно в [{text, url}]: остаются только ссылки. Возвращает их и номера строк — прежний номер => новый.
     *
     * @param  list<array{text: string, type: string, value: string}>  $links
     * @return array{0: list<array{text: string, url: string}>, 1: array<int, int>}
     */
    private function untypeLinks(array $links): array
    {
        $result = [];
        $index = [];

        foreach ($links as $number => $link) {
            $url = ContactWay::present($link)['url'] ?? '';

            if (preg_match('#^https?://#i', $url)) {
                $index[$number] = count($result);
                $result[] = ['text' => $link['text'], 'url' => $url];
            }
        }

        return [$result, $index];
    }

    /**
     * Контакт объявления — человек справочника; номер без имени — строка «Позвонить» в ссылках.
     * Основное действие «звонок» и «ссылка» — кнопка с ним одним.
     */
    private function moveAnnouncementContacts(): void
    {
        $now = now();

        foreach (DB::table('announcements')->orderBy('id')->get(['id', 'links', 'main_action', 'main_link', 'contact_name', 'contact_phone']) as $row) {
            $update = [];
            $call = null;
            $name = trim((string) $row->contact_name);

            if ($row->contact_phone !== null && $name === '') {
                $links = json_decode($row->links ?? '[]', true) ?: [];
                $links[] = ['text' => 'Позвонить', 'type' => 'phone', 'value' => $row->contact_phone];
                $update['links'] = json_encode($links, JSON_UNESCAPED_UNICODE);
                $call = 'link:'.(count($links) - 1);
            } elseif ($row->contact_phone !== null) {
                $contactId = DB::table('contacts')->whereRaw('lower(name) = lower(?)', [$name])->where('phone', $row->contact_phone)->value('id')
                    ?? DB::table('contacts')->insertGetId(['name' => mb_substr($name, 0, 60), 'phone' => $row->contact_phone, 'created_at' => $now, 'updated_at' => $now]);
                DB::table('announcement_contact')->insertOrIgnore(['announcement_id' => $row->id, 'contact_id' => $contactId]);
                $call = 'contact:'.$contactId;
            }

            if ($row->main_action === 'contact' && $call !== null) {
                $update['main_items'] = json_encode([$call]);
            } elseif ($row->main_action === 'link' && $row->main_link !== null) {
                $update['main_items'] = json_encode(['link:'.$row->main_link]);
            }

            if ($update !== []) {
                DB::table('announcements')->where('id', $row->id)->update($update);
            }
        }
    }
};
