/**
 * EduNavigator admin API — Cloudflare Worker + Workers KV.
 *
 * Public:
 *   GET    /content                  -> { laws, resources, samples, news }
 *   GET    /files/:id                -> an uploaded file (e.g. a .docx sample)
 * Admin (needs "Authorization: Bearer <token>" from /login):
 *   POST   /login                    -> { token }   body: { username, password }
 *   POST   /items/:section           -> { item }    body: the item's fields
 *   DELETE /items/:section/:id
 *   GET    /logs                     -> { logs }   login history and changes
 *   POST   /upload                   -> { fileId, url }   multipart field "file"
 *   GET    /users                    -> { users, entries }  site accounts + sign-ins
 *   POST   /users/:username/block    body: { blocked: true|false }
 *   DELETE /users/:username
 *   GET    /survey                   -> { responses }  every survey answer, with labels
 *   GET    /backup                   -> everything, as one JSON file
 * Survey:
 *   POST   /survey                   body: { answers, idx }  (signed-in users)
 *   GET    /survey/stats             -> { total, counts }  public, aggregated
 * Site users (students; sign-in is required to open the app):
 *   POST   /auth/register            -> { token, user }  body: { username, password, fullName, group }
 *   POST   /auth/login               -> { token, user }  body: { username, password }
 *   GET    /auth/me                  -> { user }   with "Authorization: Bearer <user token>"
 *
 * Secrets (never in this file — set with `npx wrangler secret put ...`):
 *   ADMIN_USERNAME, ADMIN_PASSWORD
 * KV binding: CONTENT (see wrangler.toml)
 */

const ALLOWED_ORIGINS = [
  'https://edunavigator.site',
  'https://www.edunavigator.site',
];

const SECTIONS = ['laws', 'resources', 'samples', 'news'];

// What each section's item may contain, and which fields must be filled.
const SCHEMA = {
  laws: {
    required: ['category', 'title'],
    text: ['category', 'title', 'number', 'description'],
    list: ['points'],
    url: ['url'],
  },
  resources: {
    required: ['category', 'name', 'url'],
    text: ['category', 'name', 'desc', 'tag'],
    list: [],
    url: ['url'],
  },
  samples: {
    required: ['type', 'title'],
    text: ['type', 'title', 'description', 'fileId', 'fileName'],
    list: [],
    url: ['url'],
  },
  news: {
    required: ['title'],
    text: ['title', 'body', 'date'],
    list: [],
    url: ['url'],
  },
};

const MAX_TEXT = 4000;
const MAX_POINTS = 30;
const MAX_ITEMS_PER_SECTION = 500;
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const TOKEN_TTL_SECONDS = 12 * 60 * 60; // 12 hours
const MAX_FAILED_LOGINS = 5;
const LOCKOUT_SECONDS = 15 * 60;
const MAX_LOG_ENTRIES = 300;

// ─── activity log ───────────────────────────────────────────────────────────
// Who signed in (or tried to), from where, and what they changed.

function shortAgent(ua) {
  ua = ua || '';
  const os = /Android/.test(ua) ? 'Android'
    : /iPhone|iPad/.test(ua) ? 'iOS'
    : /Windows/.test(ua) ? 'Windows'
    : /Mac OS X/.test(ua) ? 'macOS'
    : /Linux/.test(ua) ? 'Linux' : '';
  const browser = /Edg\//.test(ua) ? 'Edge'
    : /OPR\/|Opera/.test(ua) ? 'Opera'
    : /YaBrowser/.test(ua) ? 'Yandex'
    : /Chrome\//.test(ua) ? 'Chrome'
    : /Firefox\//.test(ua) ? 'Firefox'
    : /Safari\//.test(ua) ? 'Safari'
    : /curl|wget|python|node/i.test(ua) ? 'Skript' : '';
  return [browser, os].filter(Boolean).join(', ') || 'Noma\'lum';
}

async function addLog(env, request, entry) {
  try {
    await writeLog(env, request, entry);
  } catch {
    // A missed log line must never break a sign-in or a save.
  }
}

async function writeLog(env, request, entry) {
  const cf = request.cf || {};
  const list = (await env.CONTENT.get('log:events', 'json')) || [];
  list.unshift({
    at: new Date().toISOString(),
    ip: request.headers.get('CF-Connecting-IP') || '',
    place: [cf.city, cf.country].filter(Boolean).join(', '),
    device: shortAgent(request.headers.get('User-Agent')),
    ...entry,
  });
  await env.CONTENT.put('log:events', JSON.stringify(list.slice(0, MAX_LOG_ENTRIES)));
}

// ─── helpers ────────────────────────────────────────────────────────────────

function isAllowedOrigin(origin) {
  return (
    ALLOWED_ORIGINS.includes(origin) ||
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || '')
  );
}

function cors(origin) {
  return {
    'Access-Control-Allow-Origin': isAllowedOrigin(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function json(body, status, origin, extra = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors(origin), ...extra },
  });
}

const enc = new TextEncoder();

function b64url(bytes) {
  let s = '';
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlDecode(str) {
  const s = str.replace(/-/g, '+').replace(/_/g, '/');
  return atob(s + '='.repeat((4 - (s.length % 4)) % 4));
}

async function hmacKey(secret) {
  return crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

// Compares two strings without leaking, through timing, where they differ.
async function safeEqual(a, b) {
  const key = await hmacKey('compare');
  const [ha, hb] = await Promise.all([
    crypto.subtle.sign('HMAC', key, enc.encode(String(a))),
    crypto.subtle.sign('HMAC', key, enc.encode(String(b))),
  ]);
  const x = new Uint8Array(ha);
  const y = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

// The signing key is derived from the password, so changing the password
// signs every existing session out.
async function makeToken(env) {
  const payload = b64url(enc.encode(JSON.stringify({
    sub: 'admin',
    exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS,
  })));
  const key = await hmacKey('session:' + env.ADMIN_PASSWORD);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return `${payload}.${b64url(sig)}`;
}

async function verifyToken(request, env) {
  const header = request.headers.get('Authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;
  try {
    const key = await hmacKey('session:' + env.ADMIN_PASSWORD);
    const sigBytes = Uint8Array.from(b64urlDecode(sig), (c) => c.charCodeAt(0));
    const ok = await crypto.subtle.verify('HMAC', key, sigBytes, enc.encode(payload));
    if (!ok) return false;
    const data = JSON.parse(b64urlDecode(payload));
    return data.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

function cleanText(v) {
  return String(v ?? '').trim().slice(0, MAX_TEXT);
}

// Only plain web links; blocks javascript: and data: URLs.
function cleanUrl(v) {
  const s = String(v ?? '').trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null;
  } catch {
    return null;
  }
}

function newId() {
  return Date.now().toString(36) + '-' + crypto.randomUUID().slice(0, 8);
}

async function readSection(env, section) {
  const list = await env.CONTENT.get('section:' + section, 'json');
  return Array.isArray(list) ? list : [];
}

async function writeSection(env, section, list) {
  await env.CONTENT.put('section:' + section, JSON.stringify(list));
}

function buildItem(section, body) {
  const schema = SCHEMA[section];
  const item = {};
  for (const f of schema.text) {
    const v = cleanText(body[f]);
    if (v) item[f] = v;
  }
  for (const f of schema.list) {
    const raw = Array.isArray(body[f]) ? body[f] : String(body[f] ?? '').split('\n');
    const list = raw.map(cleanText).filter(Boolean).slice(0, MAX_POINTS);
    if (list.length) item[f] = list;
  }
  for (const f of schema.url) {
    const v = cleanUrl(body[f]);
    if (v === null) return { error: 'bad_url', field: f };
    if (v) item[f] = v;
  }
  for (const f of schema.required) {
    if (!item[f]) return { error: 'missing_field', field: f };
  }
  if (section === 'news' && !item.date) item.date = new Date().toISOString().slice(0, 10);
  item.id = newId();
  item.createdAt = new Date().toISOString();
  return { item };
}


// ─── site users (students) ──────────────────────────────────────────────────

const USER_TOKEN_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days
const USERNAME_RE = /^[a-z0-9_.]{3,30}$/;
const MIN_PASSWORD = 6;
// Kept modest: the Workers free plan allows ~10 ms of CPU per request.
const PBKDF2_ITERATIONS = 10000;
const MAX_USER_FAILS = 10;
const MAX_REGISTRATIONS_PER_HOUR = 10;
const ENTRY_TTL_SECONDS = 60 * 24 * 60 * 60; // sign-in history kept 60 days

function requestInfo(request) {
  const cf = request.cf || {};
  return {
    ip: request.headers.get('CF-Connecting-IP') || '',
    place: [cf.city, cf.country].filter(Boolean).join(', '),
    device: shortAgent(request.headers.get('User-Agent')),
  };
}

// The user-token secret lives in KV, created on first use, so it needs no
// setup step and does not change when the admin password does.
async function userSecret(env) {
  let secret = await env.CONTENT.get('config:user_secret');
  if (!secret) {
    secret = b64url(crypto.getRandomValues(new Uint8Array(32)));
    await env.CONTENT.put('config:user_secret', secret);
  }
  return secret;
}

async function signUserToken(env, username) {
  const payload = b64url(enc.encode(JSON.stringify({
    u: username,
    exp: Math.floor(Date.now() / 1000) + USER_TOKEN_TTL_SECONDS,
  })));
  const key = await hmacKey('user:' + (await userSecret(env)));
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return `${payload}.${b64url(sig)}`;
}

async function readUserToken(request, env) {
  const header = request.headers.get('Authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  try {
    const key = await hmacKey('user:' + (await userSecret(env)));
    const sigBytes = Uint8Array.from(b64urlDecode(sig), (c) => c.charCodeAt(0));
    if (!(await crypto.subtle.verify('HMAC', key, sigBytes, enc.encode(payload)))) return null;
    const data = JSON.parse(b64urlDecode(payload));
    return data.exp > Math.floor(Date.now() / 1000) ? data.u : null;
  } catch {
    return null;
  }
}

async function hashPassword(password, saltB64) {
  const salt = Uint8Array.from(b64urlDecode(saltB64), (c) => c.charCodeAt(0));
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS },
    base,
    256
  );
  return b64url(bits);
}

// The listing fields ride in KV metadata, so the admin's user list needs
// one list call instead of one read per user.
function userMeta(u) {
  return {
    fullName: u.fullName,
    group: u.group,
    createdAt: u.createdAt,
    lastLogin: u.lastLogin || null,
    loginCount: u.loginCount || 0,
    blocked: !!u.blocked,
  };
}

async function saveUser(env, u) {
  await env.CONTENT.put('user:' + u.username, JSON.stringify(u), { metadata: userMeta(u) });
}

function publicUser(u) {
  return { username: u.username, fullName: u.fullName, group: u.group };
}

async function addEntry(env, request, type, u) {
  try {
    const now = Date.now();
    // Reverse timestamp, so listing the prefix returns the newest first.
    const key = `entry:${String(9e15 - now).padStart(16, '0')}-${crypto.randomUUID().slice(0, 6)}`;
    await env.CONTENT.put(key, '', {
      expirationTtl: ENTRY_TTL_SECONDS,
      metadata: {
        at: new Date(now).toISOString(),
        type,
        username: u.username,
        fullName: u.fullName,
        group: u.group,
        ...requestInfo(request),
      },
    });
  } catch {
    // History is best-effort; the sign-in itself already succeeded.
  }
}

// A sign-in, or the first visit of the day with a remembered session.
function markSeen(u) {
  const now = new Date();
  u.lastLogin = now.toISOString();
  u.loginCount = (u.loginCount || 0) + 1;
  u.lastSeenDay = now.toISOString().slice(0, 10);
}

async function handleRegister(request, env, origin) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const regKey = 'reg:' + ip;
  const count = Number(await env.CONTENT.get(regKey)) || 0;
  if (count >= MAX_REGISTRATIONS_PER_HOUR) return json({ error: 'too_many' }, 429, origin);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'bad_request' }, 400, origin);
  }
  const username = String(body.username || '').trim().toLowerCase();
  const password = String(body.password || '');
  const fullName = cleanText(body.fullName).slice(0, 100);
  const group = cleanText(body.group).slice(0, 100);

  if (!USERNAME_RE.test(username)) return json({ error: 'bad_username' }, 400, origin);
  if (password.length < MIN_PASSWORD || password.length > 200) return json({ error: 'weak_password' }, 400, origin);
  if (!fullName) return json({ error: 'missing_field', field: 'fullName' }, 400, origin);
  if (!group) return json({ error: 'missing_field', field: 'group' }, 400, origin);
  if (await env.CONTENT.get('user:' + username)) return json({ error: 'username_taken' }, 409, origin);

  const salt = b64url(crypto.getRandomValues(new Uint8Array(16)));
  const u = {
    username,
    fullName,
    group,
    salt,
    hash: await hashPassword(password, salt),
    createdAt: new Date().toISOString(),
    blocked: false,
  };
  markSeen(u);
  await saveUser(env, u);
  await env.CONTENT.put(regKey, String(count + 1), { expirationTtl: 3600 });
  await bumpUserCount(env, +1);
  await addEntry(env, request, 'register', u);
  return json({ token: await signUserToken(env, username), user: publicUser(u) }, 201, origin);
}

async function handleUserLogin(request, env, origin) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const failKey = 'ufail:' + ip;
  const fails = Number(await env.CONTENT.get(failKey)) || 0;
  if (fails >= MAX_USER_FAILS) return json({ error: 'locked' }, 429, origin);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'bad_request' }, 400, origin);
  }
  const username = String(body.username || '').trim().toLowerCase();
  const password = String(body.password || '');
  const u = USERNAME_RE.test(username) ? await env.CONTENT.get('user:' + username, 'json') : null;
  const ok = u && (await safeEqual(await hashPassword(password, u.salt), u.hash));
  if (!ok) {
    await env.CONTENT.put(failKey, String(fails + 1), { expirationTtl: LOCKOUT_SECONDS });
    return json({ error: 'wrong_credentials' }, 401, origin);
  }
  if (u.blocked) return json({ error: 'blocked' }, 403, origin);
  if (fails) await env.CONTENT.delete(failKey);

  markSeen(u);
  await saveUser(env, u);
  await addEntry(env, request, 'login', u);
  return json({ token: await signUserToken(env, username), user: publicUser(u) }, 200, origin);
}

async function handleMe(request, env, origin) {
  const username = await readUserToken(request, env);
  if (!username) return json({ error: 'unauthorized' }, 401, origin);
  const u = await env.CONTENT.get('user:' + username, 'json');
  if (!u) return json({ error: 'unauthorized' }, 401, origin);
  if (u.blocked) return json({ error: 'blocked' }, 403, origin);

  // Count a remembered session as an entry once per day, not on every page load.
  if (u.lastSeenDay !== new Date().toISOString().slice(0, 10)) {
    markSeen(u);
    await saveUser(env, u);
    await addEntry(env, request, 'visit', u);
  }
  return json({ user: publicUser(u) }, 200, origin);
}

async function listAll(env, prefix, max) {
  const keys = [];
  let cursor;
  do {
    const page = await env.CONTENT.list({ prefix, cursor, limit: 1000 });
    keys.push(...page.keys);
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor && keys.length < max);
  return keys.slice(0, max);
}

async function handleAdminUsers(env, origin) {
  const [userKeys, entryKeys] = await Promise.all([
    listAll(env, 'user:', 5000),
    listAll(env, 'entry:', 300),
  ]);
  const users = userKeys
    .map((k) => ({ username: k.name.slice(5), ...(k.metadata || {}) }))
    .sort((a, b) => String(b.lastLogin || '').localeCompare(String(a.lastLogin || '')));
  const entries = entryKeys.map((k) => k.metadata).filter(Boolean);
  return json({ users, entries }, 200, origin, { 'Cache-Control': 'no-store' });
}


// ─── public counters ────────────────────────────────────────────────────────

async function bumpUserCount(env, delta) {
  try {
    const n = Number(await env.CONTENT.get('stat:users')) || 0;
    await env.CONTENT.put('stat:users', String(Math.max(0, n + delta)));
  } catch {
    // A counter is cosmetic; never fail a sign-up over it.
  }
}

// ─── survey ─────────────────────────────────────────────────────────────────

const MAX_QUESTIONS = 40;
const MAX_OPTIONS = 30;
const MAX_SURVEYS_PER_DAY = 3; // per user
const STATS_CACHE_MS = 5 * 60 * 1000;
let statsCache = null; // per isolate; spares the daily KV list quota

function cleanIndexes(idx) {
  if (!idx || typeof idx !== 'object') return null;
  const out = {};
  const keys = Object.keys(idx).slice(0, MAX_QUESTIONS);
  for (const k of keys) {
    if (!/^\d{1,3}$/.test(k)) return null;
    const v = idx[k];
    const list = Array.isArray(v) ? v : [v];
    if (!list.length || list.length > MAX_OPTIONS) return null;
    if (!list.every((n) => Number.isInteger(n) && n >= 0 && n < MAX_OPTIONS)) return null;
    out[k] = Array.isArray(v) ? [...new Set(list)] : v;
  }
  return Object.keys(out).length ? out : null;
}

function cleanAnswers(answers) {
  const out = {};
  if (!answers || typeof answers !== 'object') return out;
  for (const key of Object.keys(answers).slice(0, MAX_QUESTIONS)) {
    const v = answers[key];
    const k = cleanText(key).slice(0, 300);
    out[k] = Array.isArray(v) ? v.slice(0, MAX_OPTIONS).map((x) => cleanText(x).slice(0, 200)) : cleanText(v).slice(0, 200);
  }
  return out;
}

async function handleSurveySubmit(request, env, origin) {
  const username = await readUserToken(request, env);
  if (!username) return json({ error: 'unauthorized' }, 401, origin);
  const u = await env.CONTENT.get('user:' + username, 'json');
  if (!u || u.blocked) return json({ error: 'unauthorized' }, 401, origin);

  const limitKey = 'svlimit:' + username;
  const sent = Number(await env.CONTENT.get(limitKey)) || 0;
  if (sent >= MAX_SURVEYS_PER_DAY) return json({ error: 'too_many' }, 429, origin);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'bad_request' }, 400, origin);
  }
  const idx = cleanIndexes(body.idx);
  if (!idx) return json({ error: 'bad_request' }, 400, origin);

  const now = Date.now();
  const key = `survey:${String(9e15 - now).padStart(16, '0')}-${crypto.randomUUID().slice(0, 6)}`;
  const at = new Date(now).toISOString();
  const response = {
    at,
    username: u.username,
    fullName: u.fullName,
    group: u.group,
    answers: cleanAnswers(body.answers),
  };
  // Answer indexes ride in metadata, so the public stats need only list calls.
  await env.CONTENT.put(key, JSON.stringify(response), { metadata: { at, idx } });
  await env.CONTENT.put(limitKey, String(sent + 1), { expirationTtl: 24 * 3600 });
  statsCache = null;
  return json({ ok: true }, 201, origin);
}

async function surveyStats(env) {
  if (statsCache && Date.now() - statsCache.time < STATS_CACHE_MS) return statsCache.data;
  const keys = await listAll(env, 'survey:', 10000);
  const counts = {};
  for (const k of keys) {
    const idx = (k.metadata && k.metadata.idx) || {};
    for (const [q, v] of Object.entries(idx)) {
      const c = (counts[q] = counts[q] || {});
      for (const i of Array.isArray(v) ? v : [v]) c[i] = (c[i] || 0) + 1;
    }
  }
  const data = { total: keys.length, counts };
  statsCache = { time: Date.now(), data };
  return data;
}

async function readSurveyResponses(env, max) {
  const keys = await listAll(env, 'survey:', max);
  const values = await Promise.all(keys.map((k) => env.CONTENT.get(k.name, 'json')));
  return values.filter(Boolean);
}

async function handleBackup(env, origin) {
  const [laws, resources, samples, news, userKeys, responses, logs] = await Promise.all([
    ...SECTIONS.map((s) => readSection(env, s)),
    listAll(env, 'user:', 5000),
    readSurveyResponses(env, 5000),
    env.CONTENT.get('log:events', 'json'),
  ]);
  const users = userKeys.map((k) => ({ username: k.name.slice(5), ...(k.metadata || {}) }));
  return json(
    {
      exportedAt: new Date().toISOString(),
      note: "EduNavigator zaxira nusxasi. Parollar bu faylda yo'q.",
      content: { laws, resources, samples, news },
      users,
      survey: responses,
      adminLog: logs || [],
    },
    200,
    origin,
    { 'Cache-Control': 'no-store' }
  );
}

// ─── routes ─────────────────────────────────────────────────────────────────

async function handleLogin(request, env, origin) {
  if (!env.ADMIN_USERNAME || !env.ADMIN_PASSWORD) {
    return json({ error: 'not_configured' }, 500, origin);
  }
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const failKey = 'fail:' + ip;
  const fails = Number(await env.CONTENT.get(failKey)) || 0;
  if (fails >= MAX_FAILED_LOGINS) {
    // Logged once, when the lock starts (below) — not on every blocked try,
    // so a flood of attempts cannot use up the daily KV write quota.
    return json({ error: 'locked' }, 429, origin);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'bad_request' }, 400, origin);
  }

  const userOk = await safeEqual(body.username || '', env.ADMIN_USERNAME);
  const passOk = await safeEqual(body.password || '', env.ADMIN_PASSWORD);
  if (!userOk || !passOk) {
    await env.CONTENT.put(failKey, String(fails + 1), { expirationTtl: LOCKOUT_SECONDS });
    await addLog(env, request, {
      type: fails + 1 >= MAX_FAILED_LOGINS ? 'locked' : 'login_fail',
      user: cleanText(body.username).slice(0, 60),
    });
    return json({ error: 'wrong_credentials', left: MAX_FAILED_LOGINS - fails - 1 }, 401, origin);
  }
  if (fails) await env.CONTENT.delete(failKey);
  await addLog(env, request, { type: 'login_ok', user: env.ADMIN_USERNAME });
  return json({ token: await makeToken(env) }, 200, origin);
}

async function handleUpload(request, env, origin) {
  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ error: 'bad_request' }, 400, origin);
  }
  const file = form.get('file');
  if (!file || typeof file === 'string') return json({ error: 'no_file' }, 400, origin);
  if (file.size > MAX_FILE_BYTES) return json({ error: 'file_too_big' }, 413, origin);

  const fileId = newId();
  const name = cleanText(file.name).slice(0, 200) || 'fayl';
  await env.CONTENT.put('file:' + fileId, await file.arrayBuffer(), {
    metadata: { name, type: file.type || 'application/octet-stream' },
  });
  const url = new URL(request.url);
  return json({ fileId, fileName: name, url: `${url.origin}/files/${fileId}` }, 200, origin);
}

async function handleFile(env, fileId, origin) {
  const { value, metadata } = await env.CONTENT.getWithMetadata('file:' + fileId, 'arrayBuffer');
  if (!value) return json({ error: 'not_found' }, 404, origin);
  const name = (metadata && metadata.name) || 'fayl';
  return new Response(value, {
    headers: {
      'Content-Type': (metadata && metadata.type) || 'application/octet-stream',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(name)}`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=3600',
      ...cors(origin),
    },
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const { pathname } = new URL(request.url);
    const parts = pathname.split('/').filter(Boolean);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors(origin) });
    }

    // ── public ──
    if (request.method === 'GET' && pathname === '/content') {
      const [laws, resources, samples, news, users] = await Promise.all([
        ...SECTIONS.map((s) => readSection(env, s)),
        env.CONTENT.get('stat:users'),
      ]);
      // First run after this update: count the accounts that already exist.
      let userCount = Number(users) || 0;
      if (users === null) {
        userCount = (await listAll(env, 'user:', 5000)).length;
        await env.CONTENT.put('stat:users', String(userCount));
      }
      const stats = { users: userCount };
      return json({ laws, resources, samples, news, stats }, 200, origin, {
        'Cache-Control': 'public, max-age=30',
      });
    }
    if (request.method === 'GET' && parts[0] === 'files' && parts[1]) {
      return handleFile(env, parts[1], origin);
    }

    // ── admin: browser calls only from the site itself ──
    if (origin && !isAllowedOrigin(origin)) {
      return json({ error: 'forbidden_origin' }, 403, origin);
    }

    if (request.method === 'POST' && pathname === '/login') {
      return handleLogin(request, env, origin);
    }

    if (request.method === 'GET' && pathname === '/survey/stats') {
      return json(await surveyStats(env), 200, origin, { 'Cache-Control': 'public, max-age=60' });
    }
    if (request.method === 'POST' && pathname === '/survey') {
      return handleSurveySubmit(request, env, origin);
    }

    // ── site users ──
    if (request.method === 'POST' && pathname === '/auth/register') {
      return handleRegister(request, env, origin);
    }
    if (request.method === 'POST' && pathname === '/auth/login') {
      return handleUserLogin(request, env, origin);
    }
    if (request.method === 'GET' && pathname === '/auth/me') {
      return handleMe(request, env, origin);
    }

    if (!(await verifyToken(request, env))) {
      return json({ error: 'unauthorized' }, 401, origin);
    }

    if (request.method === 'GET' && pathname === '/survey') {
      const responses = await readSurveyResponses(env, 2000);
      return json({ responses }, 200, origin, { 'Cache-Control': 'no-store' });
    }
    if (request.method === 'GET' && pathname === '/backup') {
      return handleBackup(env, origin);
    }

    if (request.method === 'GET' && pathname === '/logs') {
      const logs = (await env.CONTENT.get('log:events', 'json')) || [];
      return json({ logs }, 200, origin, { 'Cache-Control': 'no-store' });
    }

    if (parts[0] === 'users') {
      if (request.method === 'GET' && parts.length === 1) return handleAdminUsers(env, origin);
      const username = decodeURIComponent(parts[1] || '');
      const u = USERNAME_RE.test(username) ? await env.CONTENT.get('user:' + username, 'json') : null;
      if (!u) return json({ error: 'not_found' }, 404, origin);

      if (request.method === 'POST' && parts[2] === 'block') {
        const body = await request.json().catch(() => ({}));
        u.blocked = !!body.blocked;
        await saveUser(env, u);
        await addLog(env, request, { type: u.blocked ? 'user_block' : 'user_unblock', title: `${u.fullName} (${u.username})` });
        return json({ ok: true, blocked: u.blocked }, 200, origin);
      }
      if (request.method === 'DELETE' && parts.length === 2) {
        await env.CONTENT.delete('user:' + username);
        await bumpUserCount(env, -1);
        await addLog(env, request, { type: 'user_delete', title: `${u.fullName} (${u.username})` });
        return json({ ok: true }, 200, origin);
      }
    }

    if (request.method === 'POST' && pathname === '/upload') {
      return handleUpload(request, env, origin);
    }

    if (parts[0] === 'items' && SECTIONS.includes(parts[1])) {
      const section = parts[1];

      if (request.method === 'POST' && parts.length === 2) {
        let body;
        try {
          body = await request.json();
        } catch {
          return json({ error: 'bad_request' }, 400, origin);
        }
        const { item, error, field } = buildItem(section, body || {});
        if (error) return json({ error, field }, 400, origin);
        const list = await readSection(env, section);
        if (list.length >= MAX_ITEMS_PER_SECTION) {
          return json({ error: 'section_full' }, 400, origin);
        }
        list.unshift(item); // newest first
        await writeSection(env, section, list);
        await addLog(env, request, { type: 'add', section, title: item.title || item.name });
        return json({ item }, 201, origin);
      }

      if (request.method === 'DELETE' && parts.length === 3) {
        const list = await readSection(env, section);
        const removed = list.find((x) => x.id === parts[2]);
        if (!removed) return json({ error: 'not_found' }, 404, origin);
        await writeSection(env, section, list.filter((x) => x.id !== parts[2]));
        if (removed.fileId) await env.CONTENT.delete('file:' + removed.fileId);
        await addLog(env, request, { type: 'delete', section, title: removed.title || removed.name });
        return json({ ok: true }, 200, origin);
      }
    }

    return json({ error: 'not_found' }, 404, origin);
  },
};
