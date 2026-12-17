// শেয়ার্ড সিকিউরিটি লাইব্রেরি — সব /api ফাংশন এটা ব্যবহার করে।
// (এই ফাইলে onRequest নেই, তাই এটা নিজে কোনো URL/route হয় না।)
//
// যা আছে:
//  • পাসওয়ার্ড: PBKDF2-SHA256 (salt সহ) — কোডে কোনো ডিফল্ট পাসওয়ার্ড/হ্যাশ নেই
//  • সেশন টোকেন: HMAC-SHA256 সই করা, মেয়াদ ৪ ঘণ্টা, পাসওয়ার্ড বদলালে/লগআউটে সব টোকেন বাতিল
//  • constant-time তুলনা (timing attack প্রতিরোধ)
//  • রেট লিমিট (Cache API — KV write কোটা খরচ হয় না)
//  • ফাইলের magic-byte যাচাই, JSON কনটেন্ট যাচাই

export const enc = new TextEncoder();

export const SESSION_TTL = 4 * 60 * 60; // সেকেন্ড
export const PBKDF2_ITER = 100000;      // Cloudflare Workers-এ সর্বোচ্চ সীমা
export const ID_RE = /^[a-z0-9-]{8,40}$/;

// ---------- রেসপন্স ----------
export const BASE_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
};
export function json(obj, status = 200, extra) {
  return new Response(JSON.stringify(obj), { status, headers: { ...BASE_HEADERS, ...(extra || {}) } });
}

// ---------- হেক্স / base64url ----------
export function toHex(buf) {
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}
export function fromHex(h) {
  if (typeof h !== 'string' || h.length % 2 || /[^0-9a-f]/i.test(h)) return null;
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(h.substr(i * 2, 2), 16);
  return out;
}
export function b64url(bytes) {
  let s = '';
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function unb64url(s) {
  if (typeof s !== 'string' || /[^A-Za-z0-9_-]/.test(s)) return null;
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  try {
    const bin = atob(s); const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  } catch (_) { return null; }
}
export function randomHex(n) { return toHex(crypto.getRandomValues(new Uint8Array(n))); }

export async function sha256hex(text) {
  return toHex(await crypto.subtle.digest('SHA-256', enc.encode(text)));
}

// ---------- constant-time তুলনা ----------
export function safeEqualBytes(a, b) {
  const len = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < len; i++) diff |= (a[i] || 0) ^ (b[i] || 0);
  return diff === 0;
}
export function safeEqual(a, b) {
  return safeEqualBytes(enc.encode(String(a)), enc.encode(String(b)));
}

// ---------- ক্লায়েন্ট আইডেন্টিটি (IP কখনো সরাসরি সংরক্ষণ হয় না, শুধু হ্যাশ) ----------
export async function clientKey(request) {
  const ip = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || 'local';
  return (await sha256hex('zar-ip:' + ip)).slice(0, 32);
}

// ---------- রেট লিমিট (Cache API; না থাকলে মেমরি) ----------
const memStore = new Map();
function rlUrl(scope, key) { return 'https://rl.zar.invalid/' + encodeURIComponent(scope) + '/' + encodeURIComponent(key); }
async function rlRead(scope, key) {
  const now = Date.now();
  try {
    if (typeof caches !== 'undefined' && caches.default) {
      const r = await caches.default.match(rlUrl(scope, key));
      if (!r) return null;
      const d = await r.json();
      if (!d || d.exp <= now) return null;
      return d;
    }
  } catch (_) {}
  const m = memStore.get(scope + '|' + key);
  if (!m || m.exp <= now) { memStore.delete(scope + '|' + key); return null; }
  return m;
}
async function rlWrite(scope, key, d) {
  const ttl = Math.max(1, Math.ceil((d.exp - Date.now()) / 1000));
  try {
    if (typeof caches !== 'undefined' && caches.default) {
      await caches.default.put(rlUrl(scope, key), new Response(JSON.stringify(d), {
        headers: { 'cache-control': 'public, max-age=' + ttl, 'content-type': 'application/json' },
      }));
      return;
    }
  } catch (_) {}
  memStore.set(scope + '|' + key, d);
  if (memStore.size > 5000) memStore.clear();
}
// count বাড়ায় এবং { n, retryAfter } ফেরত দেয় (নির্দিষ্ট সময়-জানালায়)
export async function rlBump(scope, key, windowSec) {
  const cur = await rlRead(scope, key);
  const d = cur ? { n: cur.n + 1, exp: cur.exp } : { n: 1, exp: Date.now() + windowSec * 1000 };
  await rlWrite(scope, key, d);
  return { n: d.n, retryAfter: Math.max(1, Math.ceil((d.exp - Date.now()) / 1000)) };
}
export async function rlPeek(scope, key) {
  const cur = await rlRead(scope, key);
  return cur ? { n: cur.n, retryAfter: Math.max(1, Math.ceil((cur.exp - Date.now()) / 1000)) } : { n: 0, retryAfter: 0 };
}
export async function rlClear(scope, key) {
  const d = { n: 0, exp: Date.now() + 1000 };
  try { if (typeof caches !== 'undefined' && caches.default) { await caches.default.delete(rlUrl(scope, key)); } } catch (_) {}
  memStore.delete(scope + '|' + key);
  return d;
}
// সাধারণ লিমিটার: limit-এর বেশি হলে 429 রেসপন্স ফেরত দেয়, নইলে null
export async function limit(request, scope, max, windowSec) {
  const k = await clientKey(request);
  const r = await rlBump(scope, k, windowSec);
  if (r.n > max) return json({ error: 'too many requests' }, 429, { 'retry-after': String(r.retryAfter) });
  return null;
}

// ---------- পাসওয়ার্ড (PBKDF2) ----------
async function pbkdf2(password, salt, iter) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256));
}
export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const h = await pbkdf2(password, salt, PBKDF2_ITER);
  return 'pbkdf2$' + PBKDF2_ITER + '$' + toHex(salt) + '$' + toHex(h);
}
async function verifyPbkdf2(password, stored) {
  const p = String(stored).split('$');
  if (p.length !== 4 || p[0] !== 'pbkdf2') return false;
  const iter = parseInt(p[1], 10);
  const salt = fromHex(p[2]); const want = fromHex(p[3]);
  if (!(iter >= 1000 && iter <= PBKDF2_ITER) || !salt || !want) return false;
  return safeEqualBytes(await pbkdf2(password, salt, iter), want);
}

export function passwordPolicy(pw) {
  if (typeof pw !== 'string') return 'পাসওয়ার্ড দিন';
  if (pw.length < 10) return 'কমপক্ষে ১০ অক্ষর দিন';
  if (pw.length > 100) return 'সর্বোচ্চ ১০০ অক্ষর';
  if (/^(.)\1+$/.test(pw)) return 'একই অক্ষর বারবার দেওয়া যাবে না';
  if (/^(password|12345678|qwertyuiop|1234567890|iloveyou|admin12345)/i.test(pw)) return 'খুব সহজ পাসওয়ার্ড — অন্যটা দিন';
  return '';
}

// 'ok' | 'bad' | 'unconfigured'
// অগ্রাধিকার: KV-তে প্যানেল থেকে সেট করা পাসওয়ার্ড → Pages Secret OWNER_PASSWORD → (কিছুই না থাকলে বন্ধ)
export async function verifyPassword(env, password) {
  if (typeof password !== 'string' || password.length === 0 || password.length > 200) return 'bad';
  let rec = null, legacy = null;
  try { rec = await env.VISITS.get('pwhash2'); } catch (_) {}
  if (rec) return (await verifyPbkdf2(password, rec)) ? 'ok' : 'bad';
  try { legacy = await env.VISITS.get('pwhash'); } catch (_) {}
  if (legacy) {
    // পুরনো (আনসল্টেড SHA-256) হ্যাশ: মিললে সাথে সাথে নতুন PBKDF2-তে আপগ্রেড
    const ok = safeEqual(await sha256hex(password), legacy);
    if (ok) {
      try { await env.VISITS.put('pwhash2', await hashPassword(password)); await env.VISITS.delete('pwhash'); } catch (_) {}
    }
    return ok ? 'ok' : 'bad';
  }
  if (env.OWNER_PASSWORD) return safeEqual(password, env.OWNER_PASSWORD) ? 'ok' : 'bad';
  return 'unconfigured';
}
export async function setPassword(env, newPassword) {
  await env.VISITS.put('pwhash2', await hashPassword(newPassword));
  try { await env.VISITS.delete('pwhash'); } catch (_) {}
  await rotateSessions(env);
}

// ---------- সেশন টোকেন ----------
async function hmacKey(env) {
  let secret = env.SESSION_SECRET || null;
  if (!secret) {
    try { secret = await env.VISITS.get('sessionkey'); } catch (_) {}
    if (!secret) { secret = randomHex(32); await env.VISITS.put('sessionkey', secret); }
  }
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
}
async function sessionVersion(env) {
  let v = null;
  try { v = await env.VISITS.get('sessv'); } catch (_) {}
  if (!v) { v = randomHex(8); try { await env.VISITS.put('sessv', v); } catch (_) {} }
  return v;
}
export async function rotateSessions(env) { await env.VISITS.put('sessv', randomHex(8)); }

async function uaTag(request) { return (await sha256hex('zar-ua:' + (request.headers.get('user-agent') || ''))).slice(0, 16); }

export async function issueToken(env, request) {
  const payload = { exp: Math.floor(Date.now() / 1000) + SESSION_TTL, v: await sessionVersion(env), n: randomHex(8), u: await uaTag(request) };
  const p = b64url(enc.encode(JSON.stringify(payload)));
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey(env), enc.encode(p)));
  return { token: p + '.' + b64url(sig), expiresIn: SESSION_TTL };
}
export async function checkToken(env, token, request) {
  if (typeof token !== 'string' || token.length > 600) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const given = unb64url(parts[1]);
  if (!given) return false;
  const want = new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey(env), enc.encode(parts[0])));
  if (!safeEqualBytes(given, want)) return false;
  let pl;
  try { pl = JSON.parse(new TextDecoder().decode(unb64url(parts[0]))); } catch (_) { return false; }
  if (!pl || typeof pl.exp !== 'number' || pl.exp < Date.now() / 1000) return false;
  // টোকেন চুরি হলেও অন্য ব্রাউজার/ডিভাইস থেকে চলবে না (User-Agent-এর সাথে বাঁধা)
  if (!safeEqual(pl.u || '', await uaTag(request))) return false;
  return safeEqual(pl.v || '', await sessionVersion(env));
}

// Owner-only এন্ডপয়েন্টের গেট। সফল হলে null, নইলে রেসপন্স।
export async function requireOwner(request, env) {
  const lim = await limit(request, 'write', 120, 60);
  if (lim) return lim;
  const h = request.headers.get('authorization') || '';
  const m = /^Bearer ([A-Za-z0-9_.-]+)$/.exec(h);
  if (!m || !(await checkToken(env, m[1], request))) return json({ error: 'unauthorized' }, 401);
  return null;
}

// ---------- ফাইল টাইপ (magic bytes) ----------
export function sniffImage(u8) {
  if (u8.length > 12 && u8[0] === 0xFF && u8[1] === 0xD8 && u8[2] === 0xFF) return 'image/jpeg';
  if (u8.length > 12 && u8[0] === 0x89 && u8[1] === 0x50 && u8[2] === 0x4E && u8[3] === 0x47 && u8[4] === 0x0D && u8[5] === 0x0A && u8[6] === 0x1A && u8[7] === 0x0A) return 'image/png';
  if (u8.length > 12 && u8[0] === 0x52 && u8[1] === 0x49 && u8[2] === 0x46 && u8[3] === 0x46 && u8[8] === 0x57 && u8[9] === 0x45 && u8[10] === 0x42 && u8[11] === 0x50) return 'image/webp';
  return null;
}
export function sniffAudio(u8) {
  if (u8.length < 12) return null;
  const s = (a, b) => String.fromCharCode.apply(null, Array.from(u8.slice(a, b)));
  if (s(0, 3) === 'ID3') return 'audio/mpeg';
  if (u8[0] === 0xFF && (u8[1] & 0xE0) === 0xE0) return (u8[1] & 0x06) === 0 ? 'audio/aac' : 'audio/mpeg';
  if (s(4, 8) === 'ftyp') return 'audio/mp4';
  if (s(0, 4) === 'OggS') return 'audio/ogg';
  if (s(0, 4) === 'RIFF' && s(8, 12) === 'WAVE') return 'audio/wav';
  if (s(0, 4) === 'fLaC') return 'audio/flac';
  if (u8[0] === 0x1A && u8[1] === 0x45 && u8[2] === 0xDF && u8[3] === 0xA3) return 'audio/webm';
  return null;
}

// ---------- কনটেন্ট JSON যাচাই (Owner সেভ করার সময়) ----------
const TOP_KEYS = ['v', 't', 'lists', 'gallery', 'links', 'site', 'layout', 'custom', 'profile'];
const BAD_KEYS = ['__proto__', 'constructor', 'prototype'];
const BAD_STR = [/<\s*\/?\s*(script|iframe|object|embed|svg|style|link|meta|base)\b/i, /^\s*(javascript|vbscript|data\s*:\s*text\/html)\s*:?/i, /\bon[a-z]{3,20}\s*=\s*["'`]/i];

// সমস্যা থাকলে ইংরেজি বার্তা ফেরত দেয়, ঠিক থাকলে ''
export function validateContent(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return 'bad data';
  for (const k of Object.keys(data)) if (!TOP_KEYS.includes(k)) return 'unknown key: ' + k.slice(0, 30);
  let nodes = 0;
  const walk = (v, depth, isProfileOrImg) => {
    if (++nodes > 30000) return 'too many nodes';
    if (depth > 12) return 'too deep';
    if (v === null || typeof v === 'boolean') return '';
    if (typeof v === 'number') return Number.isFinite(v) ? '' : 'bad number';
    if (typeof v === 'string') {
      if (v.length > 700000) return 'string too long';
      // আপলোড করা ছবি data:image হলে (বড় হতে পারে) স্ট্রিং-প্যাটার্ন স্ক্যান বাদ — শুধু নিরাপদ প্রিফিক্স অনুমোদিত
      if (/^data:/i.test(v)) return /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(v) ? '' : 'bad data uri';
      if (v.length > 20000) return 'string too long';
      for (const re of BAD_STR) if (re.test(v)) return 'unsafe string';
      return '';
    }
    if (Array.isArray(v)) {
      if (v.length > 2000) return 'array too long';
      for (const x of v) { const e = walk(x, depth + 1); if (e) return e; }
      return '';
    }
    if (typeof v === 'object') {
      const keys = Object.keys(v);
      if (keys.length > 2000) return 'object too large';
      for (const k of keys) {
        if (BAD_KEYS.includes(k) || k.length > 200) return 'bad key';
        const e = walk(v[k], depth + 1); if (e) return e;
      }
      return '';
    }
    return 'bad type';
  };
  return walk(data, 0);
}

// ---------- ২-ধাপ যাচাই (TOTP, RFC 6238 — Google/Microsoft Authenticator, Authy ইত্যাদি) ----------
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32(bytes) {
  let bits = 0, val = 0, out = '';
  for (const b of bytes) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += B32[(val << (5 - bits)) & 31];
  return out;
}
export function unbase32(str) {
  let bits = 0, val = 0; const out = [];
  for (const c of String(str).toUpperCase().replace(/[^A-Z2-7]/g, '')) { val = (val << 5) | B32.indexOf(c); bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } }
  return new Uint8Array(out);
}
export async function totpAt(secretB32, step) {
  const key = await crypto.subtle.importKey('raw', unbase32(secretB32), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const msg = new Uint8Array(8); let c = step;
  for (let i = 7; i >= 0; i--) { msg[i] = c & 255; c = Math.floor(c / 256); }
  const h = new Uint8Array(await crypto.subtle.sign('HMAC', key, msg));
  const o = h[19] & 15;
  const n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1000000).padStart(6, '0');
}
export function newTotpSecret() { return base32(crypto.getRandomValues(new Uint8Array(20))); }
// কোড ঠিক থাকলে true; একই কোড দ্বিতীয়বার ব্যবহার (replay) করা যায় না
export async function verifyTotp(env, secretB32, code, consume) {
  code = String(code || '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(code) || !secretB32) return false;
  const now = Math.floor(Date.now() / 30000);
  let last = 0; try { last = parseInt((await env.VISITS.get('totp_last')) || '0', 10) || 0; } catch (_) {}
  let hit = 0;
  for (const d of [0, -1, 1]) {
    const st = now + d;
    if (safeEqual(await totpAt(secretB32, st), code)) hit = st;
  }
  if (!hit) return false;
  if (consume) { if (hit <= last) return false; try { await env.VISITS.put('totp_last', String(hit)); } catch (_) {} }
  return true;
}
