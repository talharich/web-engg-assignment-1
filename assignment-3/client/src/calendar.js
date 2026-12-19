// Calendar (.ics) and spreadsheet (.csv) files, built in the browser.

const DATES = { 1: [2026, 11, 12], 2: [2026, 11, 13] };
const VENUE_UTC_OFFSET_MIN = 300;   // the conference runs on Pakistan time, UTC+5

function utcStamp(day, time) {
  const [y, mo, d] = DATES[day];
  const [h, m] = time.split(':').map(Number);
  const t = new Date(Date.UTC(y, mo - 1, d, h, m) - VENUE_UTC_OFFSET_MIN * 60000);
  return t.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}
const icsText = (s) => String(s).replace(/\\/g, '\\\\').replace(/[,;]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');

/** One calendar file with an event for every session given. */
export function toICS(sessions) {
  const now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const events = sessions.flatMap((s) => [
    'BEGIN:VEVENT',
    `UID:${s.id}@campus-conference-scheduler`,
    `DTSTAMP:${now}`,
    `DTSTART:${utcStamp(s.day, s.start)}`,
    `DTEND:${utcStamp(s.day, s.end)}`,
    `SUMMARY:${icsText(s.title)}`,
    `LOCATION:${icsText(s.room?.name ?? '')}`,
    `DESCRIPTION:${icsText(`Speaker ${s.speaker}. ${s.track} track.`)}`,
    'END:VEVENT',
  ]);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Campus Conference Scheduler//EN', 'CALSCALE:GREGORIAN', ...events, 'END:VCALENDAR'].join('\r\n');
}

/** CSV text. Cells starting with = + - @ are prefixed so spreadsheets never run them as formulas. */
export function toCSV(rows) {
  const cell = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@]/.test(s)) s = `'${s}`;
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return rows.map((r) => r.map(cell).join(',')).join('\r\n');
}

export function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
