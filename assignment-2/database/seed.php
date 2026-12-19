<?php
declare(strict_types=1);

/*
 * Creates the tables from schema.sql and inserts the sample data
 * (the same 8 sessions as Assignment 1, now stored in SQLite).
 *
 * Reset the database from a terminal:   php database/seed.php
 * The app also calls seed_database() by itself the first time it runs.
 */

function seed_database(PDO $pdo): void
{
    $pdo->exec(file_get_contents(__DIR__ . '/schema.sql'));
    $pdo->beginTransaction();

    // Demo organiser accounts (sample data only, not real credentials)
    $users = [
        ['ayesha', 'Dr. Ayesha Khan', 'Campus#2026'],
        ['omar',   'Omar Farooq',     'Campus#2026'],
    ];
    $addUser = $pdo->prepare('INSERT INTO users (username, display_name, password_hash) VALUES (?, ?, ?)');
    foreach ($users as [$username, $name, $password]) {
        $addUser->execute([$username, $name, password_hash($password, PASSWORD_DEFAULT)]);
    }

    $addRoom = $pdo->prepare('INSERT INTO rooms (name, capacity) VALUES (?, ?)');
    foreach ([['Auditorium', 120], ['Room B204', 30], ['Lab C12', 16]] as $room) {
        $addRoom->execute($room);
    }

    // title, speaker, track, room_id, day, start, end, expected, owner_id, attendee count, email tag
    $sessions = [
        ['Keynote: Building the Campus Web',        'Dr. Ayesha Khan',     'Web',      1, 1, '09:00', '10:00', 100, 1, 80, 'k'],
        ['Prompting Responsibly in Class Projects', 'Bilal Ahmed',         'AI',       2, 1, '10:30', '11:30', 25,  1, 12, 'p'],
        ['Intro to Secure Coding with PHP',         'Sana Malik',          'Security', 3, 1, '10:30', '12:00', 16,  1, 16, 's'],
        ['CV Clinic for Fresh Graduates',           'Omar Farooq',         'Careers',  2, 1, '14:00', '15:00', 20,  2, 8,  'c'],
        ['Accessible Interfaces in Practice',       'Hira Sheikh',         'Web',      1, 2, '09:30', '10:30', 60,  1, 30, 'a'],
        ['Machine Learning on a Student Budget',    'Usman Tariq',         'AI',       3, 2, '11:00', '12:00', 16,  1, 10, 'm'],
        ['Panel: From Internship to Offer',         'Career Office Panel', 'Careers',  1, 2, '13:00', '14:00', 80,  2, 45, 'o'],
        ['Password Hygiene Workshop',               'Zainab Raza',         'Security', 2, 2, '10:00', '11:00', 25,  2, 20, 'h'],
    ];
    $addSession = $pdo->prepare(
        'INSERT INTO sessions (title, speaker, track, room_id, day, start_time, end_time, expected, owner_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $addReg = $pdo->prepare('INSERT INTO registrations (session_id, name, email) VALUES (?, ?, ?)');
    foreach ($sessions as $s) {
        $addSession->execute(array_slice($s, 0, 9));
        $sessionId = (int) $pdo->lastInsertId();
        for ($i = 1; $i <= $s[9]; $i++) {
            $addReg->execute([$sessionId, "Guest $i", "{$s[10]}$i@campus.edu"]);
        }
    }
    // Demo attendee used in the overlap test (booked into session 5, Day 2 09:30)
    $addReg->execute([5, 'Demo Student', 'demo@campus.edu']);

    $pdo->prepare('INSERT INTO notices (message) VALUES (?)')
        ->execute(['Programme published. Registered attendees are notified here when a session moves or is cancelled.']);

    $pdo->commit();
}

// Run directly from the command line: wipe and re-create the database
if (PHP_SAPI === 'cli' && isset($argv[0]) && realpath($argv[0]) === __FILE__) {
    require_once __DIR__ . '/../src/bootstrap.php';
    seed_database(db());
    echo "Database reset: " . realpath(DB_PATH) . PHP_EOL;
}
