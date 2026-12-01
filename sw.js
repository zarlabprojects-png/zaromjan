// Service Worker — অফলাইন সাপোর্ট ও দ্রুত লোড
// কনটেন্ট বদলালে নিচের VERSION বাড়িয়ে দিন (যেমন v2)
const VERSION = 'zar-v13';
const CORE = ['./', 'index.html', 'icons-extra.css', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png',
  'js/zar-site.js', 'js/native.js', 'js/theme-early.js', 'js/main.js', 'js/owner.js'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // অন্য সাইটের (cross-origin) রিকোয়েস্ট কখনো ক্যাশ/হস্তক্ষেপ নয় — ক্যাশ পয়জনিং ও ডেটা লিক ঠেকাতে
  if (url.origin !== self.location.origin) return;

  // API (ভিজিটর কাউন্টার), গান (Range রিকুয়েস্ট) ও অন্য সব কিছু নেটওয়ার্ক থেকেই যাবে
  if (url.pathname.startsWith('/api/') || url.pathname.endsWith('.mp3') || req.headers.has('range')) return;

  // পেজ: আগে নেটওয়ার্ক (সবসময় নতুন ভার্সন), না পেলে ক্যাশ
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(VERSION).then((c) => c.put('index.html', copy)); }
          return res;
        })
        .catch(() => caches.match('index.html'))
    );
    return;
  }

  // ছবি, ফন্ট, আইকন: ক্যাশ থেকে সাথে সাথে, পেছনে আপডেট
  e.respondWith(
    caches.match(req).then((cached) => {
      const fresh = fetch(req)
        .then((res) => {
          if (res && res.ok && res.type === 'basic') {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || fresh;
    })
  );
});
