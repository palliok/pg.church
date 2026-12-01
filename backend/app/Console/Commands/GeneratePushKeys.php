<?php

namespace App\Console\Commands;

use App\Services\Push\WebPush;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('push:keys {--show : Только напечатать новую пару, .env не трогать}')]
#[Description('Создать ключи VAPID для push-уведомлений в .env, если их ещё нет')]
class GeneratePushKeys extends Command
{
    /**
     * Запускается при каждом деплое, поэтому существующие ключи не трогает: с новыми ключами
     * все подписки браузеров перестали бы работать.
     */
    public function handle(): int
    {
        $keys = WebPush::generateKeys();

        if ($this->option('show')) {
            $this->line('VAPID_PUBLIC_KEY='.$keys['publicKey']);
            $this->line('VAPID_PRIVATE_KEY='.$keys['privateKey']);

            return self::SUCCESS;
        }

        $path = app()->environmentFilePath();
        $env = is_file($path) ? (string) file_get_contents($path) : '';

        if (preg_match('/^VAPID_PRIVATE_KEY=\S+/m', $env)) {
            $this->info('Ключи VAPID уже есть в .env.');

            return self::SUCCESS;
        }

        foreach (['VAPID_PUBLIC_KEY' => $keys['publicKey'], 'VAPID_PRIVATE_KEY' => $keys['privateKey']] as $name => $value) {
            $line = $name.'='.$value;
            $env = preg_match("/^{$name}=.*$/m", $env)
                ? preg_replace("/^{$name}=.*$/m", $line, $env)
                : rtrim($env, "\n")."\n".$line."\n";
        }

        file_put_contents($path, $env);
        $this->info('Ключи VAPID записаны в .env.');

        return self::SUCCESS;
    }
}
