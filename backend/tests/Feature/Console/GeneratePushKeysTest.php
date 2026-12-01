<?php

namespace Tests\Feature\Console;

use Illuminate\Support\Facades\File;
use Tests\TestCase;

class GeneratePushKeysTest extends TestCase
{
    public function test_writes_keys_once_and_keeps_them_on_next_deploy(): void
    {
        $dir = sys_get_temp_dir().'/push-keys-'.uniqid();
        File::ensureDirectoryExists($dir);
        File::put($dir.'/.env', "APP_NAME=Test\nVAPID_PUBLIC_KEY=\nVAPID_PRIVATE_KEY=\n");
        $this->app->useEnvironmentPath($dir);

        $this->artisan('push:keys')->expectsOutput('Ключи VAPID записаны в .env.')->assertSuccessful();
        $env = File::get($dir.'/.env');

        $this->assertMatchesRegularExpression('/^VAPID_PUBLIC_KEY=[\w-]{87}$/m', $env);
        $this->assertMatchesRegularExpression('/^VAPID_PRIVATE_KEY=[\w-]{43}$/m', $env);
        $this->assertSame(1, substr_count($env, 'VAPID_PRIVATE_KEY='));
        $this->assertStringStartsWith("APP_NAME=Test\n", $env);

        $this->artisan('push:keys')->expectsOutput('Ключи VAPID уже есть в .env.')->assertSuccessful();
        $this->assertSame($env, File::get($dir.'/.env'));

        File::deleteDirectory($dir);
    }
}
