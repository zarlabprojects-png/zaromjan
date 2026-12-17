// সাইটের কনটেন্ট/সেটিংস সেভ-লোড (KV binding: VISITS)
//
// GET    /api/content -> সেভ করা কনটেন্ট (সবাই পড়তে পারবে)
// POST   /api/content -> Owner টোকেন থাকলে সেভ (কঠোর যাচাইসহ)
// DELETE /api/content -> সব কাস্টমাইজেশন মুছে ডিফল্টে ফেরা (শুধু Owner)
import { json, BASE_HEADERS, requireOwner, validateContent } from '../_lib/security.js';

const MAX_BODY = 600000;

export async function onRequest({ request, env }) {
  if (!env.VISITS) return json({ error: 'KV binding "VISITS" not set' }, 500);

  if (request.method === 'GET') {
    const saved = await env.VISITS.get('content');
    return new Response(saved || 'null', { headers: BASE_HEADERS });
  }

  if (request.method === 'POST' || request.method === 'DELETE') {
    const denied = await requireOwner(request, env);
    if (denied) return denied;

    if (request.method === 'DELETE') {
      await env.VISITS.delete('content');
      return json({ ok: true });
    }

    const ct = (request.headers.get('content-type') || '').toLowerCase();
    if (!ct.startsWith('application/json')) return json({ error: 'unsupported type' }, 415);
    const declared = parseInt(request.headers.get('content-length') || '0', 10);
    if (declared > MAX_BODY) return json({ error: 'too large' }, 413);
    const body = await request.text();
    if (body.length > MAX_BODY) return json({ error: 'too large' }, 413);
    let data;
    try { data = JSON.parse(body); } catch (_) { return json({ error: 'bad json' }, 400); }
    const why = validateContent(data);
    if (why) return json({ error: 'rejected: ' + why }, 400);

    // আগের ভার্সনের একটা ব্যাকআপ (ভুল/অনধিকার বদল ফেরাতে KV-তে `content:prev` কী)
    try { const prev = await env.VISITS.get('content'); if (prev) await env.VISITS.put('content:prev', prev); } catch (_) {}
    await env.VISITS.put('content', JSON.stringify(data));
    return json({ ok: true });
  }

  return json({ error: 'method not allowed' }, 405);
}
