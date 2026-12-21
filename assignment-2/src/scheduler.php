<?php
declare(strict_types=1);

/*
 * Business rules: input validation and clash checks.
 * Every query that contains user input uses a prepared statement.
 */

/** Thrown to stop a request with an HTTP status and a JSON error. */
final class HttpError extends Exception
{
    public function __construct(public readonly int $status, string $message, public readonly array $fields = [])
    {
        parent::__construct($message);
    }
}

/** "HH:MM" between 08:00 and 18:00 on the 15-minute grid. */
function valid_time(mixed $t): bool
{
    if (!is_string($t) || !preg_match('/^([01]\d|2[0-3]):([0-5]\d)$/', $t, $m)) {
        return false;
    }
    $minutes = (int) $m[1] * 60 + (int) $m[2];
    return $minutes >= 8 * 60 && $minutes <= 18 * 60 && $minutes % 15 === 0;
}

function clean_text(mixed $value): string
{
    return is_string($value) ? trim(preg_replace('/\s+/u', ' ', $value) ?? '') : '';
}

function find_room(int $id): ?array
{
    $stmt = db()->prepare('SELECT id, name, capacity FROM rooms WHERE id = ?');
    $stmt->execute([$id]);
    return $stmt->fetch() ?: null;
}

/**
 * Checks a proposed or edited session. Returns the cleaned values.
 * Throws 422 with a message per field when something is wrong.
 */
function validate_session_input(array $in): array
{
    $errors = [];
    $title   = clean_text($in['title'] ?? null);
    $speaker = clean_text($in['speaker'] ?? null);
    $track   = $in['track'] ?? null;
    $roomId  = filter_var($in['room_id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    $day     = filter_var($in['day'] ?? null, FILTER_VALIDATE_INT);
    $start   = $in['start'] ?? null;
    $end     = $in['end'] ?? null;
    $expected = filter_var($in['expected'] ?? null, FILTER_VALIDATE_INT);

    if (text_length($title) < 5 || text_length($title) > 80) {
        $errors['title'] = 'Title must be 5 to 80 characters.';
    }
    if (text_length($speaker) < 3 || text_length($speaker) > 50) {
        $errors['speaker'] = 'Speaker must be 3 to 50 characters.';
    }
    if (!in_array($track, TRACKS, true)) {
        $errors['track'] = 'Choose one of the listed tracks.';
    }
    $room = $roomId ? find_room($roomId) : null;
    if (!$room) {
        $errors['room'] = 'Choose one of the listed rooms.';
    }
    if (!isset(DAYS[$day])) {
        $errors['day'] = 'Day must be Day 1 or Day 2.';
    }
    if (!valid_time($start)) {
        $errors['start'] = 'Pick a start time between 08:00 and 17:45.';
    }
    if (!valid_time($end)) {
        $errors['end'] = 'Pick an end time between 08:15 and 18:00.';
    } elseif (valid_time($start) && $end <= $start) {
        $errors['end'] = 'End time must be after the start time.';
    }
    if ($expected === false || $expected < 1 || $expected > 500) {
        $errors['expected'] = 'Expected attendees must be a whole number from 1 to 500.';
    } elseif ($room && $expected > $room['capacity']) {
        $errors['expected'] = "{$room['name']} seats {$room['capacity']}, but you expect $expected. Choose a bigger room.";
    }

    if ($errors) {
        throw new HttpError(422, 'Please fix the highlighted fields.', $errors);
    }
    return [
        'title' => $title, 'speaker' => $speaker, 'track' => $track, 'room_id' => $room['id'],
        'room' => $room, 'day' => $day, 'start' => $start, 'end' => $end, 'expected' => $expected,
    ];
}

/** Rejects a slot that double-books the room or the speaker. $ignoreId skips the session being edited. */
function assert_no_clash(array $s, int $ignoreId = 0): void
{
    $room = db()->prepare(
        'SELECT title, start_time, end_time FROM sessions
         WHERE cancelled = 0 AND id <> :id AND room_id = :room AND day = :day
           AND start_time < :end AND :start < end_time LIMIT 1'
    );
    $room->execute([':id' => $ignoreId, ':room' => $s['room_id'], ':day' => $s['day'], ':start' => $s['start'], ':end' => $s['end']]);
    if ($clash = $room->fetch()) {
        $free = free_rooms($s, $ignoreId);
        $hint = $free ? ' Free at that time: ' . implode(', ', $free) . '.' : ' No room is free at that time.';
        throw new HttpError(409, "{$s['room']['name']} is taken {$clash['start_time']} to {$clash['end_time']} by \"{$clash['title']}\".$hint");
    }

    $speaker = db()->prepare(
        'SELECT title, start_time, end_time FROM sessions
         WHERE cancelled = 0 AND id <> :id AND lower(speaker) = lower(:speaker) AND day = :day
           AND start_time < :end AND :start < end_time LIMIT 1'
    );
    $speaker->execute([':id' => $ignoreId, ':speaker' => $s['speaker'], ':day' => $s['day'], ':start' => $s['start'], ':end' => $s['end']]);
    if ($clash = $speaker->fetch()) {
        throw new HttpError(409, "{$s['speaker']} already speaks {$clash['start_time']} to {$clash['end_time']} in \"{$clash['title']}\".");
    }
}

/** Rooms big enough and empty for the slot. */
function free_rooms(array $s, int $ignoreId = 0): array
{
    $stmt = db()->prepare(
        'SELECT r.name FROM rooms r
         WHERE r.capacity >= :expected AND NOT EXISTS (
           SELECT 1 FROM sessions o WHERE o.room_id = r.id AND o.cancelled = 0 AND o.id <> :id
             AND o.day = :day AND o.start_time < :end AND :start < o.end_time)
         ORDER BY r.capacity'
    );
    $stmt->execute([':expected' => $s['expected'], ':id' => $ignoreId, ':day' => $s['day'], ':start' => $s['start'], ':end' => $s['end']]);
    return $stmt->fetchAll(PDO::FETCH_COLUMN);
}

/** Loads one session, or 404. */
function find_session(int $id): array
{
    $stmt = db()->prepare(
        'SELECT s.*, r.name AS room_name, r.capacity,
                (SELECT COUNT(*) FROM registrations g WHERE g.session_id = s.id) AS taken
         FROM sessions s JOIN rooms r ON r.id = s.room_id WHERE s.id = ?'
    );
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if (!$row) {
        throw new HttpError(404, 'That session does not exist (it may have been deleted).');
    }
    return $row;
}

/** Only the organiser who owns a session may change it. */
function assert_owner(array $session, ?array $user): void
{
    if (!$user) {
        throw new HttpError(401, 'Sign in as an organiser first.');
    }
    if ((int) $session['owner_id'] !== (int) $user['id']) {
        throw new HttpError(403, 'Only the organiser who owns this session can change it.');
    }
}

function add_notice(string $message): void
{
    db()->prepare('INSERT INTO notices (message) VALUES (?)')->execute([$message]);
}

/** All sessions in the shape the browser expects. */
function list_sessions(?array $user): array
{
    $rows = db()->query(
        'SELECT s.id, s.title, s.speaker, s.track, s.room_id, r.name AS room, r.capacity, s.day,
                s.start_time AS start, s.end_time AS "end", s.expected, s.cancelled, s.owner_id,
                u.display_name AS owner,
                (SELECT COUNT(*) FROM registrations g WHERE g.session_id = s.id) AS taken
         FROM sessions s
         JOIN rooms r ON r.id = s.room_id
         JOIN users u ON u.id = s.owner_id
         ORDER BY s.day, s.start_time, s.id'
    )->fetchAll();

    return array_map(static fn(array $r): array => [
        'id'        => (int) $r['id'],
        'title'     => $r['title'],
        'speaker'   => $r['speaker'],
        'track'     => $r['track'],
        'room_id'   => (int) $r['room_id'],
        'room'      => $r['room'],
        'capacity'  => (int) $r['capacity'],
        'day'       => (int) $r['day'],
        'start'     => $r['start'],
        'end'       => $r['end'],
        'expected'  => (int) $r['expected'],
        'cancelled' => (bool) $r['cancelled'],
        'taken'     => (int) $r['taken'],
        'owner'     => $r['owner'],
        'mine'      => $user !== null && (int) $r['owner_id'] === (int) $user['id'],
    ], $rows);
}
