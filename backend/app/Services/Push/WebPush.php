<?php

namespace App\Services\Push;

use InvalidArgumentException;
use OpenSSLAsymmetricKey;
use RuntimeException;

/**
 * Шифрование и подпись push-сообщений по стандартам Web Push: содержимое шифруется ключами браузера
 * (RFC 8291, aes128gcm), запрос к push-сервису подписывается ключом сайта (VAPID, RFC 8292).
 * Всё на встроенном openssl, без сторонних библиотек.
 *
 * Ключи — в base64url, как их понимают браузеры: открытый — 65 байт (точка кривой P-256 без сжатия),
 * закрытый — 32 байта.
 */
final class WebPush
{
    /** SubjectPublicKeyInfo для P-256 без самой точки: к нему дописываются 65 байт ключа. */
    private const string SPKI_PREFIX = '3059301306072a8648ce3d020106082a8648ce3d030107034200';

    /** Размер записи aes128gcm: сообщение всегда одно и короче, поэтому — стандартные 4096 байт. */
    private const int RECORD_SIZE = 4096;

    public function __construct(
        private readonly string $publicKey,
        private readonly string $privateKey,
        private readonly string $subject,
    ) {}

    /**
     * Ключи сайта из config/church.php; null — ключей нет или они испорчены (уведомления выключены).
     */
    public static function configured(): ?self
    {
        $public = (string) config('church.push.public_key');
        $private = (string) config('church.push.private_key');

        if (strlen(self::decode($public)) !== 65 || strlen(self::decode($private)) !== 32) {
            return null;
        }

        return new self($public, $private, (string) config('church.push.subject'));
    }

    /**
     * Новая пара ключей VAPID.
     *
     * @return array{publicKey: string, privateKey: string}
     */
    public static function generateKeys(): array
    {
        $key = self::newKey();
        $ec = openssl_pkey_get_details($key)['ec'];

        return [
            'publicKey' => self::encode(self::publicKeyBytes($key)),
            'privateKey' => self::encode(str_pad($ec['d'], 32, "\0", STR_PAD_LEFT)),
        ];
    }

    /**
     * Похож ли ключ браузера (p256dh) на точку кривой P-256 — иначе зашифровать для него не получится.
     */
    public static function isValidBrowserKey(string $key): bool
    {
        $bytes = self::decode($key);

        return strlen($bytes) === 65 && $bytes[0] === "\x04" && openssl_pkey_get_public(self::publicKeyPem($bytes)) !== false;
    }

    public static function encode(string $bytes): string
    {
        return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=');
    }

    public static function decode(string $value): string
    {
        return (string) base64_decode(strtr($value, '-_', '+/'), true);
    }

    public function publicKey(): string
    {
        return $this->publicKey;
    }

    /**
     * Тело запроса к push-сервису: заголовок aes128gcm (соль, размер записи, временный открытый ключ)
     * и зашифрованное сообщение. Расшифровать его может только браузер с этими p256dh и auth.
     */
    public function encrypt(string $payload, string $browserKey, string $authSecret): string
    {
        $browserPublic = self::decode($browserKey);
        $auth = self::decode($authSecret);
        $browser = openssl_pkey_get_public(self::publicKeyPem($browserPublic));

        if ($browser === false || strlen($auth) !== 16) {
            throw new InvalidArgumentException('Неверные ключи подписки браузера.');
        }

        $local = self::newKey();
        $localPublic = self::publicKeyBytes($local);
        $shared = openssl_pkey_derive($browser, $local, 32);

        if ($shared === false) {
            throw new RuntimeException('Не удалось получить общий ключ (ECDH).');
        }

        $ikm = hash_hkdf('sha256', $shared, 32, "WebPush: info\0".$browserPublic.$localPublic, $auth);
        $salt = random_bytes(16);
        $contentKey = hash_hkdf('sha256', $ikm, 16, "Content-Encoding: aes128gcm\0", $salt);
        $nonce = hash_hkdf('sha256', $ikm, 12, "Content-Encoding: nonce\0", $salt);

        // 0x02 — признак последней (единственной) записи.
        $cipher = openssl_encrypt($payload."\x02", 'aes-128-gcm', $contentKey, OPENSSL_RAW_DATA, $nonce, $tag);

        return $salt.pack('N', self::RECORD_SIZE).chr(strlen($localPublic)).$localPublic.$cipher.$tag;
    }

    /**
     * Заголовок Authorization: vapid для push-сервиса по адресу подписки. Подпись действует 12 часов.
     */
    public function authorization(string $endpoint): string
    {
        $parts = parse_url($endpoint);
        $audience = ($parts['scheme'] ?? 'https').'://'.($parts['host'] ?? '').(isset($parts['port']) ? ':'.$parts['port'] : '');

        $header = self::encode(json_encode(['typ' => 'JWT', 'alg' => 'ES256']));
        $claims = self::encode(json_encode(['aud' => $audience, 'exp' => time() + 12 * 3600, 'sub' => $this->subject], JSON_UNESCAPED_SLASHES));

        if (! openssl_sign($header.'.'.$claims, $signature, $this->privateKeyPem(), OPENSSL_ALGO_SHA256)) {
            throw new RuntimeException('Не удалось подписать запрос ключом VAPID.');
        }

        return 'vapid t='.$header.'.'.$claims.'.'.self::encode(self::signatureToRaw($signature)).', k='.$this->publicKey;
    }

    private static function newKey(): OpenSSLAsymmetricKey
    {
        return openssl_pkey_new(['curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC])
            ?: throw new RuntimeException('openssl не смог создать ключ P-256.');
    }

    /** Открытый ключ как 65 байт: 0x04, затем координаты x и y по 32 байта. */
    private static function publicKeyBytes(OpenSSLAsymmetricKey $key): string
    {
        $ec = openssl_pkey_get_details($key)['ec'];

        return "\x04".str_pad($ec['x'], 32, "\0", STR_PAD_LEFT).str_pad($ec['y'], 32, "\0", STR_PAD_LEFT);
    }

    private static function publicKeyPem(string $bytes): string
    {
        return self::pem('PUBLIC KEY', hex2bin(self::SPKI_PREFIX).$bytes);
    }

    /** Закрытый ключ в формате SEC1 (RFC 5915): версия, 32 байта ключа, кривая P-256 и открытый ключ. */
    private function privateKeyPem(): string
    {
        $der = hex2bin('30770201010420').self::decode($this->privateKey)
            .hex2bin('a00a06082a8648ce3d030107a144034200').self::decode($this->publicKey);

        return self::pem('EC PRIVATE KEY', $der);
    }

    private static function pem(string $type, string $der): string
    {
        return "-----BEGIN {$type}-----\n".chunk_split(base64_encode($der), 64, "\n")."-----END {$type}-----\n";
    }

    /**
     * openssl отдаёт подпись ECDSA в DER (SEQUENCE из двух INTEGER), а JWT ждёт r и s подряд по 32 байта.
     */
    private static function signatureToRaw(string $der): string
    {
        $raw = '';
        $offset = 2;

        for ($i = 0; $i < 2; $i++) {
            $length = ord($der[$offset + 1]);
            $raw .= str_pad(ltrim(substr($der, $offset + 2, $length), "\0"), 32, "\0", STR_PAD_LEFT);
            $offset += 2 + $length;
        }

        return $raw;
    }
}
