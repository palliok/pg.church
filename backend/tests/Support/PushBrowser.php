<?php

namespace Tests\Support;

use App\Services\Push\WebPush;
use OpenSSLAsymmetricKey;
use RuntimeException;

/**
 * Браузер-подписчик для тестов: свои ключи p256dh и auth, расшифровка сообщения и проверка подписи VAPID —
 * так, как это делают браузер и push-сервис. Код нарочно написан отдельно от WebPush.
 */
final class PushBrowser
{
    public readonly string $publicKey;

    public readonly string $auth;

    private readonly OpenSSLAsymmetricKey $key;

    private readonly string $publicBytes;

    private readonly string $authBytes;

    public function __construct()
    {
        $this->key = openssl_pkey_new(['curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC]);
        $ec = openssl_pkey_get_details($this->key)['ec'];
        $this->publicBytes = "\x04".str_pad($ec['x'], 32, "\0", STR_PAD_LEFT).str_pad($ec['y'], 32, "\0", STR_PAD_LEFT);
        $this->authBytes = random_bytes(16);
        $this->publicKey = WebPush::encode($this->publicBytes);
        $this->auth = WebPush::encode($this->authBytes);
    }

    /**
     * Тело запроса подписки, как его шлёт фронт.
     *
     * @param  list<string>  $topics
     * @return array<string, mixed>
     */
    public function subscription(string $endpoint, array $topics = ['live', 'announcements', 'events'], string $lang = 'ru'): array
    {
        return ['endpoint' => $endpoint, 'keys' => ['p256dh' => $this->publicKey, 'auth' => $this->auth], 'lang' => $lang, 'topics' => $topics];
    }

    /**
     * Расшифровать тело aes128gcm (RFC 8291) и вернуть JSON сообщения как массив.
     *
     * @return array<string, mixed>
     */
    public function decrypt(string $body): array
    {
        $salt = substr($body, 0, 16);
        $idLength = ord($body[20]);
        $serverPublic = substr($body, 21, $idLength);
        $encrypted = substr($body, 21 + $idLength);

        $shared = openssl_pkey_derive(openssl_pkey_get_public(self::pem($serverPublic)), $this->key, 32);
        $ikm = hash_hkdf('sha256', $shared, 32, "WebPush: info\0".$this->publicBytes.$serverPublic, $this->authBytes);
        $contentKey = hash_hkdf('sha256', $ikm, 16, "Content-Encoding: aes128gcm\0", $salt);
        $nonce = hash_hkdf('sha256', $ikm, 12, "Content-Encoding: nonce\0", $salt);

        $plain = openssl_decrypt(substr($encrypted, 0, -16), 'aes-128-gcm', $contentKey, OPENSSL_RAW_DATA, $nonce, substr($encrypted, -16));

        if ($plain === false || ! str_ends_with($plain, "\x02")) {
            throw new RuntimeException('Сообщение не расшифровалось.');
        }

        return json_decode(substr($plain, 0, -1), true, flags: JSON_THROW_ON_ERROR);
    }

    /**
     * Проверить заголовок «vapid t=…, k=…» и вернуть утверждения JWT; null — подпись неверна.
     *
     * @return array<string, mixed>|null
     */
    public static function vapidClaims(string $authorization, string $expectedKey): ?array
    {
        if (! preg_match('/^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/', $authorization, $match) || $match[4] !== $expectedKey) {
            return null;
        }

        $raw = WebPush::decode($match[3]);
        $integer = fn (string $bytes) => "\x02".chr(strlen($bytes = ltrim($bytes, "\0") ?: "\0") + (ord($bytes[0]) > 0x7F ? 1 : 0))
            .(ord($bytes[0]) > 0x7F ? "\0" : '').$bytes;
        $der = $integer(substr($raw, 0, 32)).$integer(substr($raw, 32));
        $der = "\x30".chr(strlen($der)).$der;

        $valid = openssl_verify($match[1].'.'.$match[2], $der, self::pem(WebPush::decode($match[4])), OPENSSL_ALGO_SHA256) === 1;

        return $valid ? json_decode(WebPush::decode($match[2]), true) : null;
    }

    private static function pem(string $point): string
    {
        $der = hex2bin('3059301306072a8648ce3d020106082a8648ce3d030107034200').$point;

        return "-----BEGIN PUBLIC KEY-----\n".chunk_split(base64_encode($der), 64, "\n")."-----END PUBLIC KEY-----\n";
    }
}
