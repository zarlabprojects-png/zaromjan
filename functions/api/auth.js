// Owner লগইন / সেশন / পাসওয়ার্ড বদল / ২-ধাপ যাচাই (2FA)
//
// POST   /api/auth {password, code?}                 -> লগইন → { ok, token } ; 2FA চালু থাকলে code লাগে (না দিলে 401 + need2fa)
// PUT    /api/auth {currentPassword,newPassword}     -> পাসওয়ার্ড বদল (টোকেন + বর্তমান পাসওয়ার্ড [+ 2FA কোড])
// DELETE /api/auth                                   -> সব সেশন বাতিল (লগআউট)
// POST   /api/auth?action=2fa-status                 -> { enabled }                       (টোকেন)
// POST   /api/auth?action=2fa-start   {currentPassword}        -> { secret, uri }          (টোকেন)
// POST   /api/auth?action=2fa-confirm {code}                   -> 2FA চালু                 (টোকেন)
// POST   /api/auth?action=2fa-disable {currentPassword, code}  -> 2FA বন্ধ                 (টোকেন)
import {
  json, limit, clientKey, rlPeek, rlBump, rlClear, verifyPassword, setPassword, passwordPolicy,
  issueToken, checkToken, rotateSessions, verifyTotp, newTotpSecret,
} from '../_lib/security.js';

const MAX_FAILS = 5;          // এই সংখ্যক ভুলের পর ব্লক (পাসওয়ার্ড + 2FA কোড মিলিয়ে)
const LOCK_SEC = 15 * 60;     // ব্লকের সময়

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fail(request) {
  const key = await clientKey(request);
  await rlBump('loginfail', key, LOCK_SEC);
  // সারা সাইটে মোট ব্যর্থ চেষ্টা বাড়লে (ছড়ানো/বটনেট আক্রমণ) প্রতিটি ভুলে দেরি বাড়ে — আসল মালিক ব্লক হয় না, শুধু আক্রমণ ধীর হয়
  const g = await rlBump('loginfail-global', 'all', 10 * 60);
  await sleep(Math.min(4000, 400 + g.n * 40));
  return json({ error: 'unauthorized' }, 401);
}

// পাসওয়ার্ড (+ ঐচ্ছিক 2FA) যাচাই। সফল হলে { ok:true }, নইলে { res }
async function checkCredentials(request, env, password, code) {
  const key = await clientKey(request);
  const st = await rlPeek('loginfail', key);
  if (st.n >= MAX_FAILS) return { res: json({ error: 'too many attempts' }, 429, { 'retry-after': String(st.retryAfter) }) };
  const v = await verifyPassword(env, password);
  if (v === 'unconfigured') return { res: json({ error: 'owner password not configured (set OWNER_PASSWORD secret)' }, 503) };
  if (v !== 'ok') return { res: await fail(request) };
  let secret = null; try { secret = await env.VISITS.get('totp'); } catch (_) {}
  if (secret) {
    if (!code) return { res: json({ error: 'code required', need2fa: true }, 401) };
    if (!(await verifyTotp(env, secret, code, true))) return { res: await fail(request) };
  }
  await rlClear('loginfail', key);
  return { ok: true };
}

export async function onRequest({ request, env }) {
  if (!['POST', 'PUT', 'DELETE'].includes(request.method)) return json({ error: 'method not allowed' }, 405);
  if (!env.VISITS) return json({ error: 'KV binding "VISITS" not set' }, 500);

  const lim = await limit(request, 'auth', 30, 60);
  if (lim) return lim;

  const url = new URL(request.url);
  const action = url.searchParams.get('action') || '';
  const bearer = /^Bearer ([A-Za-z0-9_.-]+)$/.exec(request.headers.get('authorization') || '');
  const authed = async () => !!bearer && (await checkToken(env, bearer[1], request));

  if (request.method === 'DELETE') {
    if (!(await authed())) return json({ error: 'unauthorized' }, 401);
    await rotateSessions(env);
    return json({ ok: true });
  }

  const ct = (request.headers.get('content-type') || '').toLowerCase();
  if (ct && !ct.startsWith('application/json')) return json({ error: 'unsupported type' }, 415);
  let body;
  try {
    const txt = await request.text();
    if (txt.length > 2000) return json({ error: 'too large' }, 413);
    body = txt ? JSON.parse(txt) : {};
  } catch (_) { return json({ error: 'bad json' }, 400); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'bad json' }, 400);

  // ---- লগইন ----
  if (request.method === 'POST' && !action) {
    const r = await checkCredentials(request, env, body.password, body.code);
    if (!r.ok) return r.res;
    return json({ ok: true, ...(await issueToken(env, request)) });
  }

  // বাকি সব কাজে বৈধ টোকেন লাগে
  if (!(await authed())) return json({ error: 'unauthorized' }, 401);

  // ---- 2FA ----
  if (request.method === 'POST' && action === '2fa-status') {
    return json({ enabled: !!(await env.VISITS.get('totp')) });
  }
  if (request.method === 'POST' && action === '2fa-start') {
    if (await env.VISITS.get('totp')) return json({ error: 'already enabled' }, 409);
    const key = await clientKey(request);
    if ((await rlPeek('loginfail', key)).n >= MAX_FAILS) return json({ error: 'too many attempts' }, 429);
    if ((await verifyPassword(env, body.currentPassword)) !== 'ok') return fail(request);
    const secret = newTotpSecret();
    await env.VISITS.put('totp_pending', secret, { expirationTtl: 600 });
    const uri = 'otpauth://totp/Zar%20Portfolio:Owner?secret=' + secret + '&issuer=Zar%20Portfolio&algorithm=SHA1&digits=6&period=30';
    return json({ secret, uri });
  }
  if (request.method === 'POST' && action === '2fa-confirm') {
    const pending = await env.VISITS.get('totp_pending');
    if (!pending) return json({ error: 'no pending setup' }, 400);
    const key = await clientKey(request);
    if ((await rlPeek('loginfail', key)).n >= MAX_FAILS) return json({ error: 'too many attempts' }, 429);
    if (!(await verifyTotp(env, pending, body.code, false))) return fail(request);
    await env.VISITS.put('totp', pending);
    await env.VISITS.delete('totp_pending');
    await rotateSessions(env);
    return json({ ok: true, ...(await issueToken(env, request)) });
  }
  if (request.method === 'POST' && action === '2fa-disable') {
    const r = await checkCredentials(request, env, body.currentPassword, body.code);
    if (!r.ok) return r.res;
    await env.VISITS.delete('totp');
    await rotateSessions(env);
    return json({ ok: true, ...(await issueToken(env, request)) });
  }

  // ---- পাসওয়ার্ড বদল ----
  if (request.method === 'PUT') {
    const r = await checkCredentials(request, env, body.currentPassword, body.code);
    if (!r.ok) return r.res;
    const why = passwordPolicy(body.newPassword);
    if (why) return json({ error: 'weak password', message: why }, 400);
    await setPassword(env, body.newPassword);
    return json({ ok: true, ...(await issueToken(env, request)) });
  }

  return json({ error: 'bad request' }, 400);
}
