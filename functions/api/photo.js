// গ্যালারির ছবি সংরক্ষণ (KV binding: VISITS)
//
// GET    /api/photo?id=...  -> ছবি দেখানো (সবাই)
// POST   /api/photo         -> নতুন ছবি আপলোড (শুধু Owner); ফাইলের আসল ধরন magic-byte দিয়ে যাচাই
// DELETE /api/photo?id=...  -> ছবি মুছে ফেলা (শুধু Owner)
import { json, ID_RE, requireOwner, sniffImage } from '../_lib/security.js';

const MAX_BYTES = 4 * 1024 * 1024;
const IMG_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export async function onRequest({ request, env }) {
  if (!env.VISITS) return json({ error: 'KV binding "VISITS" not set' }, 500);

  const url = new URL(request.url);
  const id = url.searchParams.get('id') || '';

  if (request.method === 'GET') {
    if (!ID_RE.test(id)) return json({ error: 'bad id' }, 400);
    const { value, metadata } = await env.VISITS.getWithMetadata('photo:' + id, 'arrayBuffer');
    if (!value) return json({ error: 'not found' }, 404);
    const ct = metadata && IMG_TYPES.includes(metadata.ct) ? metadata.ct : 'application/octet-stream';
    return new Response(value, {
      headers: {
        'content-type': ct,
        'cache-control': 'public, max-age=31536000, immutable',
        'x-content-type-options': 'nosniff',
        'content-security-policy': "default-src 'none'; sandbox",
        'cross-origin-resource-policy': 'same-origin',
      },
    });
  }

  if (request.method === 'POST' || request.method === 'DELETE') {
    const denied = await requireOwner(request, env);
    if (denied) return denied;

    if (request.method === 'DELETE') {
      if (!ID_RE.test(id)) return json({ error: 'bad id' }, 400);
      await env.VISITS.delete('photo:' + id);
      return json({ ok: true });
    }

    const declared = parseInt(request.headers.get('content-length') || '0', 10);
    if (declared > MAX_BYTES) return json({ error: 'bad size' }, 413);
    const buf = await request.arrayBuffer();
    if (buf.byteLength === 0 || buf.byteLength > MAX_BYTES) return json({ error: 'bad size' }, 413);
    const real = sniffImage(new Uint8Array(buf, 0, Math.min(32, buf.byteLength)));
    if (!real) return json({ error: 'unsupported type' }, 415);
    const newId = crypto.randomUUID();
    await env.VISITS.put('photo:' + newId, buf, { metadata: { ct: real } });
    return json({ id: newId });
  }

  return json({ error: 'method not allowed' }, 405);
}
