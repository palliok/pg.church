<?php

namespace Tests\Unit;

use App\Services\Push\WebPush;
use InvalidArgumentException;
use PHPUnit\Framework\TestCase;
use Tests\Support\PushBrowser;

class WebPushTest extends TestCase
{
    public function test_browser_decrypts_message(): void
    {
        $browser = new PushBrowser;
        $webPush = $this->webPush();

        $body = $webPush->encrypt('{"title":"Эфир"}', $browser->publicKey, $browser->auth);

        $this->assertSame(['title' => 'Эфир'], $browser->decrypt($body));
        // Каждое сообщение шифруется своими солью и временным ключом.
        $this->assertNotSame($body, $webPush->encrypt('{"title":"Эфир"}', $browser->publicKey, $browser->auth));
    }

    public function test_request_is_signed_with_site_key(): void
    {
        $keys = WebPush::generateKeys();
        $webPush = new WebPush($keys['publicKey'], $keys['privateKey'], 'https://pg.church');

        $claims = PushBrowser::vapidClaims($webPush->authorization('https://fcm.googleapis.com/fcm/send/abc'), $keys['publicKey']);

        $this->assertNotNull($claims, 'Подпись VAPID не прошла проверку');
        $this->assertSame('https://fcm.googleapis.com', $claims['aud']);
        $this->assertSame('https://pg.church', $claims['sub']);
        $this->assertGreaterThan(time(), $claims['exp']);
        $this->assertLessThanOrEqual(time() + 24 * 3600, $claims['exp']);
    }

    public function test_checks_browser_keys(): void
    {
        $browser = new PushBrowser;

        $this->assertTrue(WebPush::isValidBrowserKey($browser->publicKey));
        $this->assertFalse(WebPush::isValidBrowserKey('не-ключ'));
        $this->assertFalse(WebPush::isValidBrowserKey(WebPush::encode("\x04".str_repeat("\1", 64))));

        $this->expectException(InvalidArgumentException::class);
        $this->webPush()->encrypt('{}', $browser->publicKey, WebPush::encode('short'));
    }

    private function webPush(): WebPush
    {
        $keys = WebPush::generateKeys();

        return new WebPush($keys['publicKey'], $keys['privateKey'], 'https://pg.church');
    }
}
