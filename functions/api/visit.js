// আসল ভিজিটর কাউন্টার (KV binding: VISITS)
//
// GET  /api/visit -> বর্তমান সংখ্যা
// POST /api/visit -> ১ বাড়ায় (একই ভিজিটর থেকে ৩০ মিনিটে একবারের বেশি নয় — ফেক কাউন্ট ঠেকাতে)
// PUT  /api/visit -> { count: N } দিয়ে সংখ্যা সেট (শুধু Owner)
import { json, requireOwner, limit, clientKey, rlBump } from '../_lib/security.js';

export async function onRequest({ request, env }) {
  if (!env.VISITS) return json({ error: 'KV binding "VISITS" not set' }, 500);

  if (request.method === 'PUT') {
    const denied = await requireOwner(request, env);
    if (denied) return denied;
    let body;
    try { body = JSON.parse(await request.text()); } catch (_) { body = null; }
    const n = body && typeof body.count === 'number' && Number.isFinite(body.count) ? Math.floor(body.count) : NaN;
    if (!(n >= 0 && n <= 1e12)) return json({ error: 'bad count' }, 400);
    await env.VISITS.put('count', String(n));
    return json({ count: n });
  }

  if (request.method !== 'GET' && request.method !== 'POST') return json({ error: 'method not allowed' }, 405);

  let count = parseInt((await env.VISITS.get('count')) || '0', 10) || 0;

  if (request.method === 'POST') {
    const burst = await limit(request, 'visit-burst', 20, 60);
    if (burst) return burst;
    const seen = await rlBump('visit', await clientKey(request), 30 * 60);
    if (seen.n === 1) {
      count += 1;
      await env.VISITS.put('count', String(count));
    }
  }
  return json({ count });
}
