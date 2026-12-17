// ব্যাকগ্রাউন্ড গান (KV binding: VISITS)
//
// GET    /api/music?id=...  -> গান স্ট্রিম (Range সাপোর্ট — iPhone/Safari-তে সিক করার জন্য জরুরি)
// POST   /api/music         -> নতুন গান আপলোড (শুধু Owner); ফাইলের আসল ধরন magic-byte দিয়ে যাচাই
// DELETE /api/music?id=...  -> গান মুছে ফেলা (শুধু Owner)
import { json, ID_RE, requireOwner, sniffAudio } from '../_lib/security.js';

const MAX_BYTES = 20 * 1024 * 1024; // KV এর সীমা 25MB
const AUDIO_TYPES = ['audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/ogg', 'audio/wav', 'audio/webm', 'audio/flac'];

export async function onRequest({ request, env }) {
  if (!env.VISITS) return json({ error: 'KV binding "VISITS" not set' }, 500);

  const url = new URL(request.url);
  const id = url.searchParams.get('id') || '';

  if (request.method === 'GET' || request.method === 'HEAD') {
    if (!ID_RE.test(id)) return json({ error: 'bad id' }, 400);
    const { value, metadata } = await env.VISITS.getWithMetadata('music:' + id, 'arrayBuffer');
    if (!value) return json({ error: 'not found' }, 404);
    const total = value.byteLength;
    const base = {
      'content-type': metadata && AUDIO_TYPES.includes(metadata.ct) ? metadata.ct : 'application/octet-stream',
      'accept-ranges': 'bytes',
      'cache-control': 'public, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; sandbox",
      'cross-origin-resource-policy': 'same-origin',
    };
    const range = request.headers.get('range');
    const m = range && /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (m && (m[1] !== '' || m[2] !== '')) {
      let start, end;
      if (m[1] === '') { start = Math.max(0, total - parseInt(m[2], 10)); end = total - 1; }
      else { start = parseInt(m[1], 10); end = m[2] === '' ? total - 1 : Math.min(parseInt(m[2], 10), total - 1); }
      if (!(start <= end) || start >= total) {
        return new Response(null, { status: 416, headers: { ...base, 'content-range': 'bytes */' + total } });
      }
      return new Response(request.method === 'HEAD' ? null : value.slice(start, end + 1), {
        status: 206,
        headers: { ...base, 'content-range': 'bytes ' + start + '-' + end + '/' + total, 'content-length': String(end - start + 1) },
      });
    }
    return new Response(request.method === 'HEAD' ? null : value, { headers: { ...base, 'content-length': String(total) } });
  }

  if (request.method === 'POST' || request.method === 'DELETE') {
    const denied = await requireOwner(request, env);
    if (denied) return denied;

    if (request.method === 'DELETE') {
      if (!ID_RE.test(id)) return json({ error: 'bad id' }, 400);
      await env.VISITS.delete('music:' + id);
      return json({ ok: true });
    }

    const declared = parseInt(request.headers.get('content-length') || '0', 10);
    if (declared > MAX_BYTES) return json({ error: 'bad size (max 20MB)' }, 413);
    const buf = await request.arrayBuffer();
    if (buf.byteLength === 0 || buf.byteLength > MAX_BYTES) return json({ error: 'bad size (max 20MB)' }, 413);
    const real = sniffAudio(new Uint8Array(buf, 0, Math.min(32, buf.byteLength)));
    if (!real) return json({ error: 'unsupported type' }, 415);
    const newId = crypto.randomUUID();
    await env.VISITS.put('music:' + newId, buf, { metadata: { ct: real } });
    return json({ id: newId, size: buf.byteLength });
  }

  return json({ error: 'method not allowed' }, 405);
}
