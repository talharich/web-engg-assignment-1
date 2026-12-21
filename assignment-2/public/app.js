'use strict';

/*
 * Campus Conference Scheduler, Assignment 2.
 * All data now lives on the server (PHP + SQLite). This file only renders it
 * and talks to api.php with fetch() and async/await.
 */

const API = 'api.php';
const DAY_NAME = { 1: ['Day 1', 'Thursday 12 November'], 2: ['Day 2', 'Friday 13 November'] };
const PREF_KEY = 'ccs.filters';   // localStorage: remembered track/day filter (not sensitive)
// 15-minute slots from 08:00 to 18:00, stored as "HH:MM" so they compare as strings
const TIMES = Array.from({ length: 41 }, (_, i) => { const m = 480 + i * 15; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; });
const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const dur = (a, b) => { const d = mins(b) - mins(a), h = Math.floor(d / 60), m = d % 60; return (h ? h + 'h' : '') + (h && m ? ' ' : '') + (m ? m + 'm' : ''); };

let csrf = '';           // CSRF token from the server, sent with every change
let me = null;           // signed-in organiser { id, name } or null
let rooms = [];          // [{ id, name, capacity }]
let sessions = [];       // the programme, as returned by the API
let listState = 'loading';
let listError = '';
let intro = true;
let flashId = null;
let editingId = null;    // id of the session loaded into the form for editing

const $ = (sel) => document.querySelector(sel);
function el(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  kids.forEach((k) => node.append(k));   // append() inserts text safely, never as HTML
  return node;
}
function say(sel, text, ok = false) { const p = $(sel); p.textContent = text; p.className = 'msg ' + (ok ? 'ok' : 'error'); }
function clear(sel) { const p = $(sel); p.textContent = ''; p.className = 'msg'; }
const active = () => sessions.filter((s) => !s.cancelled);
const roomName = (id) => rooms.find((r) => r.id === Number(id))?.name ?? '';

/* ---------- Talking to the server ---------- */

class ApiError extends Error {
  constructor(message, status, fields) { super(message); this.status = status; this.fields = fields || {}; }
}

async function api(route, { method = 'GET', id, body } = {}) {
  const url = `${API}?r=${route}${id ? `&id=${encodeURIComponent(id)}` : ''}`;
  const options = { method, credentials: 'same-origin', headers: { Accept: 'application/json' } };
  if (method !== 'GET') {
    options.headers['Content-Type'] = 'application/json';
    options.headers['X-CSRF-Token'] = csrf;
    options.body = JSON.stringify(body ?? {});
  }
  let res;
  try {
    res = await fetch(url, options);
  } catch {
    throw new ApiError('Could not reach the server. Check that the PHP server is running.', 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(data?.error || `The server answered ${res.status}.`, res.status, data?.fields);
  return data;
}

/** Disables a button and shows "working" text while a request runs. */
async function busy(button, label, task) {
  const old = button.textContent;
  button.disabled = true;
  button.textContent = label;
  button.setAttribute('aria-busy', 'true');
  try { return await task(); } finally {
    button.disabled = false;
    button.textContent = old;
    button.removeAttribute('aria-busy');
  }
}

/** Shows the server's per-field messages next to the matching inputs. */
function showFieldErrors(form, fields) {
  clearFieldErrors(form);
  Object.entries(fields).forEach(([name, text]) => {
    const input = form.querySelector(`#${name === 'session' ? 'sessionSelect' : name}`);
    if (!input) return;
    const field = input.closest('.field');
    input.setAttribute('aria-invalid', 'true');
    input.closest('.dd')?.classList.add('bad');
    const note = el('small', { className: 'field-err', id: `${input.id}-err` }, text);
    field.append(note);
    (input.closest('.dd')?.querySelector('.dd-btn') ?? input).setAttribute('aria-describedby', note.id);
  });
  const first = form.querySelector('[aria-invalid="true"]');
  (first?.closest('.dd')?.querySelector('.dd-btn') ?? first)?.focus();
}
function clearFieldErrors(form) {
  form.querySelectorAll('.field-err').forEach((n) => n.remove());
  form.querySelectorAll('[aria-invalid]').forEach((n) => n.removeAttribute('aria-invalid'));
  form.querySelectorAll('.dd.bad').forEach((n) => n.classList.remove('bad'));
  form.querySelectorAll('[aria-describedby]').forEach((n) => n.removeAttribute('aria-describedby'));
}

/* ---------- Loading data ---------- */

async function loadSessions() {
  try {
    const data = await api('sessions');
    sessions = data.sessions;
    listState = 'ready';
  } catch (err) {
    listState = 'error';
    listError = err.message;
  }
  renderSessions();
}

async function loadNotices(quiet = false) {
  try {
    const data = await api('notices');
    renderNotices(data.notices);
  } catch (err) {
    if (!quiet) $('#notices').replaceChildren(el('li', { className: 'notice-error' }, `Could not load notifications: ${err.message}`));
  }
}

async function boot() {
  listState = 'loading';
  renderSessions();
  try {
    const data = await api('bootstrap');
    csrf = data.csrf;
    rooms = data.rooms;
    setUser(data.user);
    fillOptions(data.tracks);
  } catch (err) {
    listState = 'error';
    listError = err.message;
    renderSessions();
    return;
  }
  await Promise.all([loadSessions(), loadNotices()]);
}

/* ---------- Rendering ---------- */

function renderSessions() {
  const list = $('#sessionList');
  const empty = $('#emptyMsg');
  list.setAttribute('aria-busy', String(listState === 'loading'));

  if (listState === 'loading') {
    list.replaceChildren(el('p', { className: 'state loading' }, el('span', { className: 'spinner', ariaHidden: 'true' }), 'Loading the programme...'),
      ...[1, 2, 3].map(() => el('div', { className: 'skeleton', ariaHidden: 'true' })));
    empty.hidden = true;
    $('#resultCount').textContent = '';
    return;
  }
  if (listState === 'error') {
    const retry = el('button', { type: 'button', className: 'small quiet' }, 'Try again');
    retry.addEventListener('click', boot);
    list.replaceChildren(el('div', { className: 'state error', role: 'alert' }, el('p', {}, `Could not load the programme. ${listError}`), retry));
    empty.hidden = true;
    $('#resultCount').textContent = '';
    return;
  }

  const q = $('#search').value.trim().toLowerCase();
  const track = $('#trackFilter').value;
  const day = $('#dayFilter').value;
  const shown = sessions
    .filter((s) => (!q || (s.title + ' ' + s.speaker).toLowerCase().includes(q)) && (!track || s.track === track) && (!day || s.day === Number(day)));

  list.replaceChildren();
  [1, 2].forEach((d) => {
    const items = shown.filter((s) => s.day === d);
    if (!items.length) return;
    list.append(el('section', { className: 'day-group' }, el('h3', {}, DAY_NAME[d][0], el('span', {}, DAY_NAME[d][1])), el('ul', { className: 'sessions' }, ...items.map(sessionCard))));
  });
  list.className = intro ? 'intro' : '';
  intro = false;
  if (flashId) { document.querySelector(`[data-id="${flashId}"]`)?.classList.add('flash'); flashId = null; }

  empty.hidden = shown.length > 0;
  empty.textContent = sessions.length
    ? 'No sessions match those filters. Clear the search or choose another track.'
    : 'The programme is empty. Sign in as an organiser and propose the first session.';
  $('#summary').textContent = `12 and 13 November 2026, ${active().length} sessions in ${rooms.length} rooms`;
  $('#resultCount').textContent = `Showing ${shown.length} of ${sessions.length} sessions`;
  renderSessionSelect();
}

let ddId = 0;
function enhanceSelect(sel) {
  const id = `dd${++ddId}`;
  const wrap = el('div', { className: 'dd' });
  const text = el('span');
  const btn = el('button', { type: 'button', className: 'dd-btn' }, text);
  const list = el('ul', { className: 'dd-list', hidden: true, id });
  btn.setAttribute('role', 'combobox');
  btn.setAttribute('aria-haspopup', 'listbox');
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-controls', id);
  list.setAttribute('role', 'listbox');
  let current = -1;
  const name = () => document.querySelector(`label[for="${sel.id}"]`)?.textContent ?? sel.getAttribute('aria-label') ?? '';
  const refresh = () => {
    text.textContent = sel.options[sel.selectedIndex]?.textContent ?? '';
    btn.setAttribute('aria-label', `${name()}: ${text.textContent}`);
  };
  const mark = () => {
    [...list.children].forEach((li, i) => li.classList.toggle('active', i === current));
    const cur = list.children[current];
    if (cur) { btn.setAttribute('aria-activedescendant', cur.id); cur.scrollIntoView({ block: 'nearest' }); }
  };
  const close = () => {
    list.hidden = true;
    wrap.classList.remove('open');
    btn.setAttribute('aria-expanded', 'false');
    btn.removeAttribute('aria-activedescendant');
  };
  const choose = (i) => {
    sel.selectedIndex = i;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    refresh();
    close();
  };
  const open = () => {
    list.replaceChildren(...[...sel.options].map((o, i) => {
      const li = el('li', { id: `${id}-${i}`, className: i === sel.selectedIndex ? 'sel' : '' }, o.textContent);
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', String(i === sel.selectedIndex));
      li.addEventListener('mousedown', (e) => { e.preventDefault(); choose(i); });
      return li;
    }));
    current = sel.selectedIndex;
    list.hidden = false;
    wrap.classList.add('open');
    btn.setAttribute('aria-expanded', 'true');
    mark();
  };
  btn.addEventListener('click', (e) => { if (list.hidden) open(); else if (e.detail === 0) choose(current); else close(); });
  btn.addEventListener('keydown', (e) => {
    const dir = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (e.key === 'Escape' || e.key === 'Tab') return close();
    if (!dir && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    if (list.hidden) return open();
    const n = sel.options.length;
    current = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : Math.min(n - 1, Math.max(0, current + dir));
    mark();
  });
  sel.classList.add('dd-native');
  sel.tabIndex = -1;
  sel.setAttribute('aria-hidden', 'true');
  sel.addEventListener('focus', () => btn.focus());
  sel.addEventListener('change', () => { wrap.classList.remove('bad'); refresh(); });
  sel.addEventListener('invalid', () => wrap.classList.add('bad'));
  sel.addEventListener('refresh', refresh);
  new MutationObserver(refresh).observe(sel, { childList: true });
  sel.form?.addEventListener('reset', () => setTimeout(refresh));
  wrap._close = close;
  if (sel.parentNode) sel.replaceWith(wrap);
  wrap.append(btn, list, sel);
  refresh();
  return wrap;
}
document.addEventListener('mousedown', (e) => document.querySelectorAll('.dd.open').forEach((d) => d.contains(e.target) || d._close()));

function bar(taken, cap) {
  const b = el('div', { className: taken >= cap ? 'bar full' : 'bar', ariaHidden: 'true' }, el('i'));
  b.style.setProperty('--w', `${Math.min(100, (taken / cap) * 100)}%`);
  return b;
}

function sessionCard(s, i) {
  const cap = s.capacity, taken = s.taken;
  const body = el('div', { className: 'body' },
    el('h4', {}, s.title),
    el('p', { className: 'meta' }, `${s.speaker} in ${s.room} `, el('span', { className: 'tag' }, s.track),
      s.cancelled ? el('span', { className: 'tag warn' }, 'Cancelled') : taken >= cap ? el('span', { className: 'tag warn' }, 'Full') : '',
      s.mine ? el('span', { className: 'tag mine' }, 'Yours') : ''),
    el('p', { className: 'owner' }, `Organised by ${s.owner}`));
  const time = el('div', { className: 'time' }, s.start, el('small', {}, `to ${s.end}`));
  const li = el('li', { className: `session${s.cancelled ? ' cancelled' : ''}` }, time, body);
  li.dataset.id = s.id;
  li.style.setProperty('--i', i);

  if (s.mine && s.cancelled) {
    const del = el('button', { className: 'small ghost', type: 'button', ariaLabel: `Delete ${s.title}` }, 'Delete');
    del.addEventListener('click', () => deleteSession(s, del));
    body.append(el('div', { className: 'actions' }, del));
  } else if (s.mine) {
    const roomSel = el('select', { ariaLabel: `New room for ${s.title}` },
      ...rooms.map((r) => el('option', { value: r.id, selected: r.id === s.room_id }, r.name)));
    const move = el('button', { className: 'small quiet', type: 'button', ariaLabel: `Move ${s.title} to the selected room` }, 'Move');
    move.addEventListener('click', () => moveRoom(s, Number(roomSel.value), move));
    const edit = el('button', { className: 'small quiet', type: 'button', ariaLabel: `Edit ${s.title}` }, 'Edit');
    edit.addEventListener('click', () => startEdit(s));
    const cancel = el('button', { className: 'small ghost', type: 'button', ariaLabel: `Cancel ${s.title}` }, 'Cancel');
    cancel.addEventListener('click', () => cancelSession(s, cancel));
    body.append(el('div', { className: 'actions' }, enhanceSelect(roomSel), move, edit, cancel));
  }
  if (!s.cancelled) {
    li.append(el('div', { className: 'seat-col' },
      el('p', { className: 'seats' }, el('strong', {}, String(taken)), ` of ${cap} seats taken`),
      bar(taken, cap)));
  }
  return li;
}

function renderSessionSelect() {
  const sel = $('#sessionSelect');
  const keep = sel.value;
  sel.replaceChildren(el('option', { value: '' }, 'Choose a session'));
  active().forEach((s) => {
    const full = s.taken >= s.capacity;
    sel.append(el('option', { value: s.id }, `Day ${s.day} ${s.start} ${s.title}${full ? ' (full)' : ''}`));
  });
  sel.value = keep;
  if (sel.selectedIndex < 0) sel.selectedIndex = 0;   // chosen session was cancelled or deleted
  sel.dispatchEvent(new Event('refresh'));
}

function renderNotices(list) {
  $('#notices').replaceChildren(...(list.length
    ? list.map((n) => el('li', {}, el('time', {}, n.time), n.message))
    : [el('li', {}, 'No changes yet.')]));
}

function setUser(user) {
  me = user;
  $('#signedIn').hidden = !me;
  $('#loginForm').hidden = !!me;
  $('#whoName').textContent = me?.name ?? '';
  $('#proposeFields').disabled = !me;
  $('#proposeLocked').hidden = !!me;
  if (!me) stopEdit();
}

function fillOptions(tracks) {
  const trackFilter = $('#trackFilter');
  trackFilter.replaceChildren(el('option', { value: '' }, 'All tracks'), ...tracks.map((t) => el('option', { value: t }, t)));
  $('#track').replaceChildren(...tracks.map((t) => el('option', { value: t }, t)));
  $('#room').replaceChildren(...rooms.map((r) => el('option', { value: r.id }, `${r.name} (${r.capacity})`)));
  restoreFilters();
}

/* ---------- Times ---------- */

function fillTimes() {
  $('#start').replaceChildren(el('option', { value: '' }, 'Pick a time'), ...TIMES.slice(0, -1).map((t) => el('option', { value: t }, t)));
  fillEnd();
}
// End list only offers times after the chosen start, with the session length shown
function fillEnd() {
  const start = $('#start').value, end = $('#end'), keep = end.value;
  const opts = TIMES.filter((t) => !start || t > start);
  end.replaceChildren(el('option', { value: '' }, 'Pick a time'), ...opts.map((t) => el('option', { value: t }, start ? `${t} (${dur(start, t)})` : t)));
  end.value = opts.includes(keep) ? keep : '';
  end.dispatchEvent(new Event('refresh'));
}

/* ---------- Browser storage: remembered filters (non-sensitive preference) ---------- */

function saveFilters() {
  try { localStorage.setItem(PREF_KEY, JSON.stringify({ track: $('#trackFilter').value, day: $('#dayFilter').value })); } catch { /* storage blocked */ }
}
function restoreFilters() {
  let pref = {};
  try { pref = JSON.parse(localStorage.getItem(PREF_KEY)) || {}; } catch { /* ignore bad data */ }
  for (const [id, value] of [['#trackFilter', pref.track], ['#dayFilter', pref.day]]) {
    const sel = $(id);
    if (typeof value === 'string' && [...sel.options].some((o) => o.value === value)) sel.value = value;
    sel.dispatchEvent(new Event('refresh'));
  }
}

/* ---------- Actions ---------- */

function ask(title, text, okLabel) {
  const dlg = $('#confirmDlg');
  $('#confirm-h').textContent = title;
  $('#confirmText').textContent = text;
  $('#confirmOk').textContent = okLabel;
  dlg.returnValue = '';
  return new Promise((resolve) => {
    dlg.addEventListener('close', () => resolve(dlg.returnValue === 'yes'), { once: true });
    dlg.showModal();
  });
}

/** After any change: reload programme and notices from the server, without a page reload. */
async function refreshAll() {
  await Promise.all([loadSessions(), loadNotices()]);
}

async function moveRoom(s, roomId, button) {
  clear('#scheduleMsg');
  try {
    const res = await busy(button, 'Moving...', () => api('sessions', { method: 'PATCH', id: s.id, body: { room_id: roomId } }));
    flashId = s.id;
    say('#scheduleMsg', res.message, true);
    await refreshAll();
    document.querySelector(`[data-id="${s.id}"] .dd-btn`)?.focus();   // keep keyboard users in place after re-render
  } catch (err) {
    say('#scheduleMsg', err.message);
  }
}

async function cancelSession(s, button) {
  if (!await ask('Cancel this session?', `"${s.title}" will be marked as cancelled and its ${s.taken} registered attendee(s) notified.`, 'Cancel session')) return;
  try {
    const res = await busy(button, 'Cancelling...', () => api('sessions', { method: 'PATCH', id: s.id, body: { cancelled: true } }));
    flashId = s.id;
    say('#scheduleMsg', res.message, true);
    await refreshAll();
    $('#scheduleMsg').focus();
  } catch (err) {
    say('#scheduleMsg', err.message);
  }
}

async function deleteSession(s, button) {
  if (!await ask('Delete this session?', `"${s.title}" and its registrations will be removed permanently.`, 'Delete')) return;
  try {
    const res = await busy(button, 'Deleting...', () => api('sessions', { method: 'DELETE', id: s.id }));
    say('#scheduleMsg', res.message, true);
    await refreshAll();
    $('#scheduleMsg').focus();
  } catch (err) {
    say('#scheduleMsg', err.message);
  }
}

function setSelect(id, value) {
  const sel = $(id);
  sel.value = String(value);
  sel.dispatchEvent(new Event('change', { bubbles: true }));
}

/** Loads a session into the propose form so its owner can edit it. */
function startEdit(s) {
  const form = $('#proposeForm');
  clearFieldErrors(form);
  clear('#proposeMsg');
  editingId = s.id;
  form.title.value = s.title;
  form.speaker.value = s.speaker;
  form.expected.value = s.expected;
  setSelect('#track', s.track);
  setSelect('#room', s.room_id);
  setSelect('#day', s.day);
  setSelect('#start', s.start);   // rebuilds the end list
  setSelect('#end', s.end);
  $('#propose-h').textContent = 'Edit session';
  $('#proposeBtn').textContent = 'Save changes';
  $('#stopEdit').hidden = false;
  form.closest('.panel').scrollIntoView({ behavior: 'smooth', block: 'start' });
  form.title.focus({ preventScroll: true });
}

function stopEdit() {
  editingId = null;
  $('#proposeForm').reset();
  clearFieldErrors($('#proposeForm'));
  $('#propose-h').textContent = 'Propose a session';
  $('#proposeBtn').textContent = 'Submit proposal';
  $('#stopEdit').hidden = true;
}

$('#proposeForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const f = new FormData(form);
  const body = { title: f.get('title'), speaker: f.get('speaker'), track: f.get('track'), room_id: Number(f.get('room')),
                 day: Number(f.get('day')), start: f.get('start'), end: f.get('end'), expected: Number(f.get('expected')) };
  clearFieldErrors(form);
  clear('#proposeMsg');
  const editing = editingId;
  try {
    const res = await busy($('#proposeBtn'), editing ? 'Saving...' : 'Submitting...', () =>
      editing ? api('sessions', { method: 'PUT', id: editing, body }) : api('sessions', { method: 'POST', body }));
    flashId = editing ?? res.id;
    if (editing) stopEdit(); else form.reset();
    say('#proposeMsg', res.message, true);
    await refreshAll();
  } catch (err) {
    say('#proposeMsg', err.message);
    if (err.status === 401) setUser(null);
    showFieldErrors(form, err.fields);
  }
});
$('#proposeForm').addEventListener('reset', () => setTimeout(fillEnd));
$('#start').addEventListener('change', fillEnd);
$('#stopEdit').addEventListener('click', () => { stopEdit(); clear('#proposeMsg'); });

$('#registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const f = new FormData(form);
  clearFieldErrors(form);
  clear('#registerMsg');
  try {
    const res = await busy($('#registerBtn'), 'Registering...', () =>
      api('registrations', { method: 'POST', body: { name: f.get('name'), email: f.get('email'), session_id: Number(f.get('session')) } }));
    flashId = Number(f.get('session'));
    form.reset();
    say('#registerMsg', res.message, true);
    await loadSessions();
  } catch (err) {
    say('#registerMsg', err.message);
    showFieldErrors(form, err.fields);
  }
});

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  clear('#loginMsg');
  try {
    const res = await busy(form.querySelector('button[type="submit"]'), 'Signing in...', () =>
      api('login', { method: 'POST', body: { username: form.username.value, password: form.password.value } }));
    csrf = res.csrf;           // the server issues a new token after sign-in
    form.reset();
    setUser(res.user);
    await loadSessions();
    $('#logoutBtn').focus();
  } catch (err) {
    say('#loginMsg', err.message);
    form.password.value = '';
    form.password.focus();
  }
});

$('#logoutBtn').addEventListener('click', async (e) => {
  try {
    const res = await busy(e.currentTarget, 'Signing out...', () => api('logout', { method: 'POST' }));
    csrf = res.csrf;
    setUser(null);
    await loadSessions();
    $('#username').focus();
  } catch (err) {
    say('#scheduleMsg', err.message);
  }
});

['input', 'change'].forEach((ev) => $('#filterForm').addEventListener(ev, () => { saveFilters(); renderSessions(); }));
$('#filterForm').addEventListener('submit', (e) => e.preventDefault());
// Clear a field's server error as soon as the user edits it
['#proposeForm', '#registerForm'].forEach((id) => $(id).addEventListener('input', (e) => {
  e.target.removeAttribute('aria-invalid');
  e.target.closest('.field')?.querySelector('.field-err')?.remove();
}));

/* ---------- Start ---------- */

fillTimes();
document.querySelectorAll('form select').forEach(enhanceSelect);
boot();
// Pick up changes made by other organisers while the page stays open
setInterval(() => { if (!document.hidden && listState === 'ready') loadNotices(true); }, 20000);
