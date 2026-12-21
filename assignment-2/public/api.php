<?php
declare(strict_types=1);

/*
 * JSON API for the scheduler. The browser calls it with fetch().
 *
 *   GET    api.php?r=bootstrap              who is signed in, CSRF token, rooms, tracks
 *   GET    api.php?r=sessions               the programme
 *   POST   api.php?r=sessions               propose a session          (signed in)
 *   PUT    api.php?r=sessions&id=N          edit a session             (owner)
 *   PATCH  api.php?r=sessions&id=N          move room / cancel         (owner)
 *   DELETE api.php?r=sessions&id=N          delete a session           (owner)
 *   POST   api.php?r=registrations          register to attend
 *   GET    api.php?r=notices                change notifications
 *   POST   api.php?r=login | r=logout       organiser sign-in / sign-out
 *
 * Every request that changes data must send the X-CSRF-Token header.
 */

require __DIR__ . '/../src/bootstrap.php';
require __DIR__ . '/../src/scheduler.php';

send_security_headers();
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function respond(int $status, array $data): never
{
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
    exit;
}

/** Decoded JSON body of the request (always an array). */
function body(): array
{
    $raw = file_get_contents('php://input') ?: '';
    if ($raw === '') {
        return [];
    }
    $data = json_decode($raw, true);
    if (!is_array($data)) {
        throw new HttpError(400, 'The request body must be valid JSON.');
    }
    return $data;
}

try {
    start_session();
    $method = $_SERVER['REQUEST_METHOD'];
    $route  = is_string($_GET['r'] ?? null) ? $_GET['r'] : '';
    $id     = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) ?: 0;

    // CSRF: every state-changing request must echo the token from this session
    if ($method !== 'GET') {
        $sent = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
        if (!is_string($sent) || !hash_equals(csrf_token(), $sent)) {
            throw new HttpError(403, 'Your security token is missing or out of date. Reload the page and try again.');
        }
    }

    $user = current_user();
    $pdo  = db();

    switch ("$method $route") {

        case 'GET bootstrap':
            respond(200, [
                'user'   => $user ? ['id' => (int) $user['id'], 'name' => $user['display_name']] : null,
                'csrf'   => csrf_token(),
                'rooms'  => array_map(
                    static fn($r) => ['id' => (int) $r['id'], 'name' => $r['name'], 'capacity' => (int) $r['capacity']],
                    $pdo->query('SELECT id, name, capacity FROM rooms ORDER BY id')->fetchAll()
                ),
                'tracks' => TRACKS,
            ]);

        case 'GET sessions':
            respond(200, ['sessions' => list_sessions($user)]);

        case 'POST sessions':
            if (!$user) {
                throw new HttpError(401, 'Sign in as an organiser to propose a session.');
            }
            $s = validate_session_input(body());
            assert_no_clash($s);
            $pdo->prepare(
                'INSERT INTO sessions (title, speaker, track, room_id, day, start_time, end_time, expected, owner_id)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
            )->execute([$s['title'], $s['speaker'], $s['track'], $s['room_id'], $s['day'], $s['start'], $s['end'], $s['expected'], $user['id']]);
            $newId = (int) $pdo->lastInsertId();
            add_notice("New session added: \"{$s['title']}\" ({$s['room']['name']}, Day {$s['day']}, {$s['start']} to {$s['end']}).");
            respond(201, ['id' => $newId, 'message' => "\"{$s['title']}\" added to the programme."]);

        case 'PUT sessions':
            $old = find_session($id);
            assert_owner($old, $user);
            if ($old['cancelled']) {
                throw new HttpError(409, 'A cancelled session cannot be edited.');
            }
            $s = validate_session_input(body());
            if ((int) $old['taken'] > $s['room']['capacity']) {
                throw new HttpError(422, 'Please fix the highlighted fields.', [
                    'room' => "{$s['room']['name']} seats {$s['room']['capacity']} but {$old['taken']} people are registered.",
                ]);
            }
            assert_no_clash($s, $id);
            $pdo->prepare(
                "UPDATE sessions SET title = ?, speaker = ?, track = ?, room_id = ?, day = ?, start_time = ?,
                        end_time = ?, expected = ?, updated_at = datetime('now') WHERE id = ?"
            )->execute([$s['title'], $s['speaker'], $s['track'], $s['room_id'], $s['day'], $s['start'], $s['end'], $s['expected'], $id]);
            $moved = $old['room_id'] != $s['room_id'] || $old['day'] != $s['day'] || $old['start_time'] !== $s['start'] || $old['end_time'] !== $s['end'];
            add_notice($moved
                ? "\"{$s['title']}\" now runs Day {$s['day']}, {$s['start']} to {$s['end']} in {$s['room']['name']}. {$old['taken']} attendee(s) notified."
                : "\"{$s['title']}\" details were updated.");
            respond(200, ['message' => "\"{$s['title']}\" saved."]);

        case 'PATCH sessions':
            $old = find_session($id);
            assert_owner($old, $user);
            if ($old['cancelled']) {
                throw new HttpError(409, 'This session is already cancelled.');
            }
            $in = body();

            if (($in['cancelled'] ?? null) === true) {
                $pdo->prepare("UPDATE sessions SET cancelled = 1, updated_at = datetime('now') WHERE id = ?")->execute([$id]);
                add_notice("\"{$old['title']}\" was cancelled. {$old['taken']} attendee(s) notified.");
                respond(200, ['message' => "\"{$old['title']}\" cancelled."]);
            }

            $roomId = filter_var($in['room_id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
            $room = $roomId ? find_room($roomId) : null;
            if (!$room) {
                throw new HttpError(422, 'Choose one of the listed rooms.', ['room' => 'Choose one of the listed rooms.']);
            }
            if ((int) $room['id'] === (int) $old['room_id']) {
                throw new HttpError(409, "\"{$old['title']}\" is already in {$room['name']}.");
            }
            if ((int) $old['taken'] > $room['capacity']) {
                throw new HttpError(409, "{$room['name']} seats {$room['capacity']} but {$old['taken']} people are registered.");
            }
            $slot = ['room_id' => $room['id'], 'room' => $room, 'day' => (int) $old['day'], 'start' => $old['start_time'],
                     'end' => $old['end_time'], 'speaker' => $old['speaker'], 'expected' => (int) $old['taken']];
            assert_no_clash($slot, $id);
            $pdo->prepare("UPDATE sessions SET room_id = ?, updated_at = datetime('now') WHERE id = ?")->execute([$room['id'], $id]);
            add_notice("\"{$old['title']}\" moved from {$old['room_name']} to {$room['name']}. {$old['taken']} attendee(s) notified.");
            respond(200, ['message' => "Room changed to {$room['name']}."]);

        case 'DELETE sessions':
            $old = find_session($id);
            assert_owner($old, $user);
            $pdo->prepare('DELETE FROM sessions WHERE id = ?')->execute([$id]);
            add_notice("\"{$old['title']}\" was removed from the programme.");
            respond(200, ['message' => "\"{$old['title']}\" deleted."]);

        case 'POST registrations':
            $in = body();
            $name  = clean_text($in['name'] ?? null);
            $email = strtolower(clean_text($in['email'] ?? null));
            $sid   = filter_var($in['session_id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
            $errors = [];
            if (text_length($name) < 3 || text_length($name) > 60) {
                $errors['name'] = 'Enter your full name (3 to 60 characters).';
            }
            if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 120) {
                $errors['email'] = 'Enter a valid email address.';
            }
            if (!$sid) {
                $errors['session'] = 'Choose a session to register for.';
            }
            if ($errors) {
                throw new HttpError(422, 'Please fix the highlighted fields.', $errors);
            }
            $s = find_session($sid);
            if ($s['cancelled']) {
                throw new HttpError(409, "\"{$s['title']}\" has been cancelled.");
            }
            $dup = $pdo->prepare('SELECT 1 FROM registrations WHERE session_id = ? AND email = ?');
            $dup->execute([$sid, $email]);
            if ($dup->fetch()) {
                throw new HttpError(409, 'That email is already registered for this session.');
            }
            $overlap = $pdo->prepare(
                'SELECT o.title, o.start_time, o.end_time FROM registrations g JOIN sessions o ON o.id = g.session_id
                 WHERE g.email = :email AND o.cancelled = 0 AND o.id <> :id AND o.day = :day
                   AND o.start_time < :end AND :start < o.end_time LIMIT 1'
            );
            $overlap->execute([':email' => $email, ':id' => $sid, ':day' => $s['day'], ':start' => $s['start_time'], ':end' => $s['end_time']]);
            if ($o = $overlap->fetch()) {
                throw new HttpError(409, "You are already booked into \"{$o['title']}\" at {$o['start_time']} to {$o['end_time']}. Sessions cannot overlap.");
            }
            if ((int) $s['taken'] >= (int) $s['capacity']) {
                throw new HttpError(409, "\"{$s['title']}\" is full ({$s['capacity']} seats). Pick another session.");
            }
            try {
                $pdo->prepare('INSERT INTO registrations (session_id, name, email) VALUES (?, ?, ?)')->execute([$sid, $name, $email]);
            } catch (PDOException $ex) {
                if ($ex->getCode() === '23000') {   // unique (session, email) hit by a double click
                    throw new HttpError(409, 'That email is already registered for this session.');
                }
                throw $ex;
            }
            respond(201, ['message' => "$name is registered for \"{$s['title']}\"."]);

        case 'GET notices':
            respond(200, ['notices' => $pdo->query(
                "SELECT id, message, strftime('%H:%M', created_at, 'localtime') AS time FROM notices ORDER BY id DESC LIMIT 12"
            )->fetchAll()]);

        case 'POST login':
            $in = body();
            $stmt = $pdo->prepare('SELECT id, display_name, password_hash FROM users WHERE username = ?');
            $stmt->execute([strtolower(clean_text($in['username'] ?? null))]);
            $row = $stmt->fetch();
            if (!$row || !password_verify((string) ($in['password'] ?? ''), $row['password_hash'])) {
                usleep(300000);   // slow down password guessing a little
                throw new HttpError(401, 'Wrong username or password.');
            }
            rotate_session();
            $_SESSION['user_id'] = (int) $row['id'];
            respond(200, ['user' => ['id' => (int) $row['id'], 'name' => $row['display_name']], 'csrf' => csrf_token()]);

        case 'POST logout':
            unset($_SESSION['user_id']);
            rotate_session();
            respond(200, ['user' => null, 'csrf' => csrf_token()]);

        default:
            $known = ['bootstrap', 'sessions', 'registrations', 'notices', 'login', 'logout'];
            in_array($route, $known, true)
                ? throw new HttpError(405, "$method is not allowed here.")
                : throw new HttpError(404, 'Unknown API route.');
    }
} catch (HttpError $err) {
    respond($err->status, array_filter(['error' => $err->getMessage(), 'fields' => $err->fields ?: null]));
} catch (Throwable $err) {
    error_log('[scheduler] ' . $err);   // details go to the server log, never to the browser
    respond(500, ['error' => 'Something went wrong on the server. Please try again.']);
}
