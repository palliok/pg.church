<?php

namespace App\Http\Resources\Concerns;

use App\Models\Contact;
use App\Support\ContactWay;

/**
 * Ссылки, люди и основная кнопка объявления или события для сайта. Что лежит в основной кнопке,
 * в ссылках и людях ниже не повторяется.
 *
 * Способ связи — {type, text, value, url}: type — phone, telegram, whatsapp, max, vk, email, link; text — подпись
 * (у строк ссылок — текст кнопки, у способов человека — пометка вроде «рабочий»); value — что показать (номер, ник).
 * Человек — {type: person, id, name, role, ways}.
 */
trait PresentsContactWays
{
    /**
     * @return array{links: list<array<string, mixed>>, contacts: list<array<string, mixed>>, mainButton: array{text: string, items: list<array<string, mixed>>}|null}
     */
    protected function contactBlocks(): array
    {
        $links = [];

        foreach ($this->links ?? [] as $index => $link) {
            $way = ContactWay::present($link);

            if ($way !== null) {
                $links['link:'.$index] = ['type' => $way['type'], 'text' => $link['text'], 'value' => $way['value'], 'url' => $way['url']];
            }
        }

        $people = [];

        foreach ($this->contacts as $contact) {
            $person = $this->person($contact);

            if ($person['ways'] !== []) {
                $people['contact:'.$contact->id] = $person;
            }
        }

        $main = array_values(array_filter(array_map(fn (string $item) => $links[$item] ?? $people[$item] ?? null, $this->main_items)));
        $rest = fn (array $items) => array_values(array_diff_key($items, array_flip($this->main_items)));

        return [
            'links' => $rest($links),
            'contacts' => $rest($people),
            'mainButton' => $main === [] ? null : ['text' => $this->main_text ?? $this->defaultButtonText($main), 'items' => $main],
        ];
    }

    /**
     * @return array{type: string, id: int, name: string, role: ?string, ways: list<array<string, mixed>>}
     */
    private function person(Contact $contact): array
    {
        return ['type' => 'person', 'id' => $contact->id, 'name' => $contact->name, 'role' => $contact->role, 'ways' => $contact->ways()];
    }

    /**
     * Надпись, если своей нет: у одной ссылки — её текст, у одного человека — имя, у нескольких — «Связаться».
     *
     * @param  list<array<string, mixed>>  $items
     */
    private function defaultButtonText(array $items): string
    {
        if (count($items) > 1) {
            return 'Связаться';
        }

        return $items[0]['type'] === 'person' ? $items[0]['name'] : $items[0]['text'];
    }
}
