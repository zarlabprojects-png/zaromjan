// সব রিকোয়েস্টের সামনে বসা গার্ড (স্ট্যাটিক ফাইল + /api সবকিছুর জন্য)
//  • স্পর্শকাতর/অপ্রয়োজনীয় ফাইল (README, .git, .env, ব্যাকআপ, সোর্স-ম্যাপ ইত্যাদি) ব্লক
//  • শুধু অনুমোদিত HTTP মেথড
//  • /api-তে বদলানোর রিকোয়েস্ট (POST/PUT/DELETE) শুধু নিজের সাইট থেকে (CSRF / cross-site প্রতিরোধ)
//  • প্রতিটি রেসপন্সে সিকিউরিটি হেডার (CSP, HSTS, X-Frame-Options …)

export const SECURITY_HEADERS = {
  'content-security-policy': [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https://api.qrserver.com",
    "media-src 'self' blob:",
    "connect-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
  ].join('; '),
  'strict-transport-security': 'max-age=31536000',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), magnetometer=(), gyroscope=(), accelerometer=(), interest-cohort=()',
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-resource-policy': 'same-origin',
  'x-permitted-cross-domain-policies': 'none',
  'x-dns-prefetch-control': 'off',
};

// ব্লক করা পাথ: ডটফাইল, README/ডক, কনফিগ, সোর্স-ম্যাপ, ব্যাকআপ, সার্ভার-সোর্স
const BLOCKED = /(^|\/)(\.[^/]*|readme(\.[a-z]+)?|_headers|_redirects|_routes\.json|wrangler\.(toml|json|jsonc)|package(-lock)?\.json|yarn\.lock|pnpm-lock\.yaml|tsconfig\.json|functions(\/.*)?|node_modules(\/.*)?)$|\.(map|bak|old|orig|sql|sqlite|db|env|log|ini|conf|yml|yaml|zip|tar|gz|7z|rar|sh|py|ts|md)$/i;

const METHODS = ['GET', 'HEAD', 'POST', 'PUT', 'DELETE'];

function withHeaders(res) {
  const r = new Response(res.body, res);
  // ফাংশন নিজে কোনো হেডার (যেমন ছবির sandbox CSP) দিলে সেটা আগে; না দিলে ডিফল্ট
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) if (!r.headers.has(k)) r.headers.set(k, v);
  r.headers.delete('server');
  r.headers.delete('x-powered-by');
  return r;
}
function deny(status, msg) {
  return withHeaders(new Response(msg, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } }));
}

export async function onRequest(ctx) {
  const { request } = ctx;
  const url = new URL(request.url);
  let path;
  try { path = decodeURIComponent(url.pathname); } catch (_) { return deny(400, 'Bad request'); }

  // path traversal / লুকানো এনকোডিং
  if (path.includes('..') || path.includes('\\') || path.includes('\0') || /%2e|%2f|%5c/i.test(url.pathname)) return deny(400, 'Bad request');
  if (BLOCKED.test(path)) return deny(404, 'Not found');

  if (!METHODS.includes(request.method)) return deny(405, 'Method not allowed');

  const isApi = path === '/api' || path.startsWith('/api/');
  if (isApi && request.method !== 'GET' && request.method !== 'HEAD') {
    const origin = request.headers.get('origin');
    if (origin && origin !== url.origin) return deny(403, 'Forbidden');
    const site = request.headers.get('sec-fetch-site');
    if (site && site !== 'same-origin' && site !== 'none') return deny(403, 'Forbidden');
    const len = parseInt(request.headers.get('content-length') || '0', 10);
    if (len > 26 * 1024 * 1024) return deny(413, 'Too large');
  }
  if (!isApi && request.method !== 'GET' && request.method !== 'HEAD') return deny(405, 'Method not allowed');

  let res;
  try { res = await ctx.next(); } catch (_) { return deny(500, 'Server error'); }
  return withHeaders(res);
}
