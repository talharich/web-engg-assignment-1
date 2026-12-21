<?php
declare(strict_types=1);

/*
 * Shared setup for every PHP entry point: config, database connection,
 * session + CSRF handling, security headers and small helpers.
 */

const TRACKS  = ['AI', 'Web', 'Security', 'Careers'];
const DAYS    = [1 => 'Thursday 12 November', 2 => 'Friday 13 November'];
const DB_PATH = __DIR__ . '/../data/scheduler.sqlite';

/** One PDO connection per request. Creates and seeds the database on first run. */
function db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }
    $dir = dirname(DB_PATH);
    if (!is_dir($dir)) {
        mkdir($dir, 0775, true);
    }
    $fresh = !is_file(DB_PATH) || filesize(DB_PATH) === 0;

    $pdo = new PDO('sqlite:' . DB_PATH, null, null, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ]);
    $pdo->exec('PRAGMA foreign_keys = ON');
    $pdo->exec('PRAGMA busy_timeout = 3000');

    if ($fresh) {
        require_once __DIR__ . '/../database/seed.php';
        seed_database($pdo);
    }
    return $pdo;
}

/** Starts the PHP session with safe cookie settings and makes sure a CSRF token exists. */
function start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');

    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    session_name('ccs_session');
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'secure'   => $https,
        'httponly' => true,      // JavaScript cannot read the session cookie
        'samesite' => 'Lax',     // not sent on cross-site POST/PUT/DELETE
    ]);
    session_start();

    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
}

function csrf_token(): string
{
    return $_SESSION['csrf'];
}

/** Gives the session a fresh id and CSRF token (after sign-in and sign-out). */
function rotate_session(): void
{
    session_regenerate_id(true);
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
}

/** The signed-in organiser, or null. */
function current_user(): ?array
{
    $id = $_SESSION['user_id'] ?? null;
    if (!is_int($id)) {
        return null;
    }
    $stmt = db()->prepare('SELECT id, username, display_name FROM users WHERE id = ?');
    $stmt->execute([$id]);
    return $stmt->fetch() ?: null;
}

/** HTML-encode anything user-controlled before it goes into a page. */
function e(?string $value): string
{
    return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE | ENT_HTML5, 'UTF-8');
}

/** Character length that counts accented/Urdu letters as one character. */
function text_length(string $value): int
{
    return function_exists('mb_strlen') ? mb_strlen($value, 'UTF-8') : strlen($value);
}

function send_security_headers(): void
{
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: same-origin');
    header(
        "Content-Security-Policy: default-src 'self'; script-src 'self'; connect-src 'self'; "
        . "style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; "
        . "img-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
    );
}
