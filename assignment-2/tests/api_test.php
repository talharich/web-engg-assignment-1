<?php
declare(strict_types=1);

/*
 * Automated tests for the JSON API. They send real HTTP requests to the running app.
 *
 *   1. Start the app:      php -S localhost:8000 -t public
 *   2. In a second terminal: php tests/api_test.php
 *      (or: php tests/api_test.php http://localhost:8000)
 *
 * The database is reset to the sample data before and after the run.
 */

require_once __DIR__ . '/../src/bootstrap.php';
require_once __DIR__ . '/../database/seed.php';

$base = rtrim($argv[1] ?? 'http://localhost:8000', '/');
$cookies = [];
$csrf = '';

/** Sends one request and returns [status, decodedJson, rawBody]. Keeps the session cookie between calls. */
function call(string $method, string $path, ?array $body = null, bool $withToken = true): array
{
    global $base, $cookies, $csrf;
    $headers = ['Accept: application/json'];
    if ($cookies) {
        $headers[] = 'Cookie: ' . implode('; ', array_map(fn($k, $v) => "$k=$v", array_keys($cookies), $cookies));
    }
    if ($method !== 'GET') {
        $headers[] = 'Content-Type: application/json';
        if ($withToken) {
            $headers[] = "X-CSRF-Token: $csrf";
        }
    }
    $context = stream_context_create(['http' => [
        'method' => $method, 'header' => implode("\r\n", $headers),
        'content' => $body === null ? '' : json_encode($body), 'ignore_errors' => true, 'timeout' => 10,
    ]]);
    $raw = @file_get_contents($base . '/' . $path, false, $context);
    if ($raw === false) {
        fwrite(STDERR, "\nCould not reach $base. Start the app first:  php -S localhost:8000 -t public\n");
        exit(1);
    }
    $status = 0;
    foreach ($http_response_header as $line) {
        if (preg_match('#^HTTP/\S+ (\d{3})#', $line, $m)) {
            $status = (int) $m[1];
        } elseif (preg_match('/^Set-Cookie:\s*([^=]+)=([^;]*)/i', $line, $m)) {
            $cookies[$m[1]] = $m[2];
        }
    }
    return [$status, json_decode($raw, true), $raw];
}

$results = [];
/** Runs one test: $check returns [passed, what happened]. */
function test(string $name, int $expected, callable $check): void
{
    global $results;
    static $n = 0;
    $n++;
    printf("[%2d] %-58s ", $n, $name);
    [$ok, $got] = $check();
    $results[] = $ok;
    echo ($ok ? "PASS" : "FAIL") . "  expected $expected, got $got\n";
}

seed_database(db());
echo "Testing $base  (database reset to sample data)\n\n";

[, $boot] = call('GET', 'api.php?r=bootstrap');
$csrf = $boot['csrf'] ?? '';

test('Read the programme (8 sample sessions)', 200, function () {
    [$s, $d] = call('GET', 'api.php?r=sessions');
    return [$s === 200 && count($d['sessions'] ?? []) === 8, $s];
});
test('Propose a session while signed out is refused', 401, function () {
    [$s] = call('POST', 'api.php?r=sessions', ['title' => 'Anonymous talk']);
    return [$s === 401, $s];
});
test('Change data without the security (CSRF) token is refused', 403, function () {
    [$s] = call('POST', 'api.php?r=registrations', ['name' => 'Ali Khan', 'email' => 'ali@campus.edu', 'session_id' => 2], false);
    return [$s === 403, $s];
});
test('Sign in with a wrong password is refused', 401, function () {
    [$s] = call('POST', 'api.php?r=login', ['username' => 'tmalik', 'password' => 'wrong']);
    return [$s === 401, $s];
});
test('Sign in as organiser "tmalik"', 200, function () {
    global $csrf;
    [$s, $d] = call('POST', 'api.php?r=login', ['username' => 'tmalik', 'password' => 'Campus#2026']);
    $csrf = $d['csrf'] ?? $csrf;   // the token changes after sign-in
    return [$s === 200, $s];
});
test('Propose with missing and invalid fields', 422, function () {
    [$s, $d] = call('POST', 'api.php?r=sessions', ['title' => '   ', 'track' => 'Cooking', 'day' => 3, 'start' => '07:00']);
    $fields = implode(',', array_keys($d['fields'] ?? []));
    return [$s === 422 && str_contains($fields, 'title') && str_contains($fields, 'track'), "$s ($fields)"];
});
test('Propose a slot that double-books the Auditorium', 409, function () {
    [$s] = call('POST', 'api.php?r=sessions', ['title' => 'Clash talk', 'speaker' => 'Someone', 'track' => 'AI',
        'room_id' => 1, 'day' => 1, 'start' => '09:30', 'end' => '10:30', 'expected' => 20]);
    return [$s === 409, $s];
});
test('Propose a valid session', 201, function () {
    [$s] = call('POST', 'api.php?r=sessions', ['title' => '<script>alert(1)</script> Web Sockets', 'speaker' => 'New Person',
        'track' => 'Web', 'room_id' => 3, 'day' => 1, 'start' => '14:00', 'end' => '15:00', 'expected' => 12]);
    return [$s === 201, $s];
});
test('Update own session (successful update)', 200, function () {
    [$s] = call('PUT', 'api.php?r=sessions&id=2', ['title' => 'Prompting Responsibly (updated)', 'speaker' => 'Bilal Ahmed',
        'track' => 'AI', 'room_id' => 2, 'day' => 1, 'start' => '10:30', 'end' => '11:30', 'expected' => 25]);
    [, $d] = call('GET', 'api.php?r=sessions');
    $saved = in_array('Prompting Responsibly (updated)', array_column($d['sessions'], 'title'), true);
    return [$s === 200 && $saved, $s . ($saved ? ', new title saved' : ', title NOT saved')];
});
test("Update another organiser's session is forbidden", 403, function () {
    [$s] = call('PUT', 'api.php?r=sessions&id=4', ['title' => 'Hijacked', 'speaker' => 'Omar Farooq', 'track' => 'Careers',
        'room_id' => 2, 'day' => 1, 'start' => '14:00', 'end' => '15:00', 'expected' => 20]);
    return [$s === 403, $s];
});
test('Update a session that does not exist', 404, function () {
    [$s] = call('PATCH', 'api.php?r=sessions&id=9999', ['cancelled' => true]);
    return [$s === 404, $s];
});
test('Register with an invalid email', 422, function () {
    [$s] = call('POST', 'api.php?r=registrations', ['name' => 'Ali Khan', 'email' => 'not-an-email', 'session_id' => 2]);
    return [$s === 422, $s];
});
test('Register the same email twice for one session', 409, function () {
    call('POST', 'api.php?r=registrations', ['name' => 'Ali Khan', 'email' => 'ali@campus.edu', 'session_id' => 2]);
    [$s] = call('POST', 'api.php?r=registrations', ['name' => 'Ali Khan', 'email' => 'ali@campus.edu', 'session_id' => 2]);
    return [$s === 409, $s];
});
test('HTML in a title is encoded on the PHP page (no XSS)', 200, function () {
    [$s, , $html] = call('GET', 'index.php');
    $safe = str_contains($html, '&lt;script&gt;alert(1)&lt;/script&gt;') && !str_contains($html, '<script>alert(1)');
    return [$s === 200 && $safe, $s . ($safe ? ', encoded' : ', NOT encoded')];
});
test('Delete own session, then it is gone', 200, function () {
    [$s] = call('DELETE', 'api.php?r=sessions&id=6');
    [, $d] = call('GET', 'api.php?r=sessions');
    $gone = !in_array(6, array_column($d['sessions'], 'id'), true);
    return [$s === 200 && $gone, $s . ($gone ? ', removed' : ', still there')];
});

seed_database(db());
$passed = count(array_filter($results));
echo "\n$passed of " . count($results) . " tests passed. Database reset to sample data.\n";
exit($passed === count($results) ? 0 : 1);
