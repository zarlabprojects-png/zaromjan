/* ===== ZarSite: সাইটের সেটিংস (থিম রং, গান, ফিচার অন/অফ, আইডেন্টিটি) — সবার জন্য, সেভ করা কনটেন্ট থেকে প্রয়োগ হয় ===== */
(function () {
  var DEF_LIGHT = { bg: '#EDE6D6', text: '#4A1F1A', muted: '#6B5A4E', accent: '#7A5A12', accent2: '#4A1F1A', accent3: '#8A3A2E' };
  var DEF_DARK  = { bg: '#1a1c23', text: '#f2ece0', muted: '#a8a293', accent: '#d9a62e', accent2: '#f2cc6b', accent3: '#cf8a5f' };
  var SHOW_KEYS = ['counter', 'clock', 'status', 'search', 'quicknav', 'wa', 'fabCopy', 'fabQr', 'fabRead', 'fabCard', 'net', 'footer', 'strip', 'music', 'lang', 'themeBtn', 'pdf', 'vcard', 'share', 'ownerBtn', 'click'];
  var FONTS = {
    '': '',
    'system': "system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans Bengali', sans-serif",
    'serif': "Georgia, 'Noto Serif Bengali', 'Times New Roman', serif",
    'mono': "ui-monospace, Menlo, Consolas, 'Noto Sans Bengali', monospace"
  };
  function defaults() {
    return {
      title: '', desc: '',
      theme: { def: '', light: Object.assign({}, DEF_LIGHT), dark: Object.assign({}, DEF_DARK), font: '', scale: 100, radius: 30 },
      music: { src: 'default', id: '', name: '', volume: 100, autoplay: true },
      id: { tagline: 'Power Systems | Graphics & Web Design | Consumer Electronics', location: 'Sariakandi, Bogura, Bangladesh', note: 'Blood Group: O+ | NID: 1530750228', birth: '2001-12-30', hideAge: false },
      show: {},
      hiddenLinks: [],
      extraLinks: []
    };
  }
  var hex = function (v, d) { return (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)) ? v : d; };
  var num = function (v, d, lo, hi) { v = Number(v); return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
  var txt = function (v, d, n) { return typeof v === 'string' ? v.slice(0, n || 300) : d; };
  function clean(raw) {
    var c = defaults();
    if (!raw || typeof raw !== 'object') return c;
    c.title = txt(raw.title, '', 150); c.desc = txt(raw.desc, '', 300);
    var t = raw.theme || {};
    c.theme.def = t.def === 'dark' || t.def === 'light' ? t.def : '';
    ['light', 'dark'].forEach(function (k) {
      var src = t[k] || {}, d = k === 'light' ? DEF_LIGHT : DEF_DARK;
      Object.keys(d).forEach(function (f) { c.theme[k][f] = hex(src[f], d[f]); });
    });
    c.theme.font = FONTS.hasOwnProperty(t.font) ? t.font : '';
    c.theme.scale = num(t.scale, 100, 80, 130); c.theme.radius = num(t.radius, 30, 0, 40);
    var m = raw.music || {};
    c.music.src = m.src === 'custom' && /^[a-z0-9-]{8,40}$/.test(m.id || '') ? 'custom' : 'default';
    c.music.id = c.music.src === 'custom' ? m.id : ''; c.music.name = txt(m.name, '', 120);
    c.music.volume = num(m.volume, 100, 0, 100); c.music.autoplay = m.autoplay !== false;
    var i = raw.id || {};
    c.id.tagline = txt(i.tagline, c.id.tagline, 200); c.id.location = txt(i.location, c.id.location, 200); c.id.note = txt(i.note, c.id.note, 300);
    c.id.birth = /^\d{4}-\d{2}-\d{2}$/.test(i.birth || '') ? i.birth : c.id.birth; c.id.hideAge = !!i.hideAge;
    var s = raw.show || {};
    SHOW_KEYS.forEach(function (k) { if (s[k] === false) c.show[k] = false; });
    c.hiddenLinks = Array.isArray(raw.hiddenLinks) ? raw.hiddenLinks.filter(function (x) { return typeof x === 'string'; }).slice(0, 20) : [];
    c.extraLinks = (Array.isArray(raw.extraLinks) ? raw.extraLinks : []).slice(0, 20).map(function (l) {
      l = l || {}; return { icon: txt(l.icon, 'fa-link', 20), url: txt(l.url, '', 500), label: txt(l.label, '', 40) };
    });
    return c;
  }
  // ---- রং হিসাব ----
  function rgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function toHex(a) { return '#' + a.map(function (x) { return Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0'); }).join(''); }
  function mix(a, b, t) { var x = rgb(a), y = rgb(b); return toHex([0, 1, 2].map(function (i) { return x[i] + (y[i] - x[i]) * t; })); }
  function lum(h) { var c = rgb(h); return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255; }
  function themeVars(p) {
    var bg = p.bg, light = lum(bg) > 0.5, hi, lo, nl, nd, card = bg;
    if (light) { hi = mix(bg, '#ffffff', 0.35); lo = mix(bg, '#000000', 0.06); nl = mix(bg, '#ffffff', 0.85); nd = mix(bg, '#000000', 0.2); card = mix(bg, '#ffffff', 0.25); }
    else { hi = mix(bg, '#ffffff', 0.06); lo = mix(bg, '#000000', 0.25); nl = mix(bg, '#ffffff', 0.12); nd = mix(bg, '#000000', 0.7); }
    var d = rgb(nd);
    return '--nm-bg:' + bg + ';--bg-main:' + bg + ';--card-bg:' + card + ';--card-inner-bg:' + bg + ';--card-inner-hover:' + bg +
      ';--text-main:' + p.text + ';--text-muted:' + p.muted + ';--gold-primary:' + p.accent + ';--gold-light:' + p.accent2 + ';--pink-accent:' + p.accent3 +
      ';--nm-light:' + nl + ';--nm-dark:' + nd + ';--nm-hi:' + hi + ';--nm-lo:' + lo + ';--edge-lo:rgba(' + d[0] + ',' + d[1] + ',' + d[2] + ',0.3);--nm-line:rgba(' + d[0] + ',' + d[1] + ',' + d[2] + ',0.3)';
  }
  var S = { origTitle: document.title, cfg: clean(null), DEF_LIGHT: DEF_LIGHT, DEF_DARK: DEF_DARK, FONTS: FONTS, SHOW_KEYS: SHOW_KEYS, clean: clean, defaults: defaults, mix: mix, lum: lum, pending: { music: null, oldMusic: [] } };

  S.set = function (raw) { S.cfg = clean(raw); };
  S.isLight = function () { return document.body ? document.body.classList.contains('light-theme') : true; };
  S.bgFor = function (light) { return (light ? S.cfg.theme.light : S.cfg.theme.dark).bg; };

  S.applyTheme = function () {
    var t = S.cfg.theme, css = '';
    var diff = function (a, b) { return Object.keys(b).some(function (k) { return a[k].toLowerCase() !== b[k].toLowerCase(); }); };
    if (diff(t.dark, DEF_DARK)) css += ':root{' + themeVars(t.dark) + '}\n';
    if (diff(t.light, DEF_LIGHT)) css += 'body.light-theme{' + themeVars(t.light) + '}\n';
    if (t.radius !== 30) css += ':root{--radius-xl:' + t.radius + 'px;--radius-lg:' + Math.round(t.radius * 0.67) + 'px;--radius-md:' + Math.round(t.radius * 0.4) + 'px}\n';
    if (t.font && FONTS[t.font]) css += 'body{font-family:' + FONTS[t.font] + '}\n';
    if (t.scale !== 100) css += 'html{font-size:' + t.scale + '%}\n';
    var st = document.getElementById('zarThemeStyle');
    if (!st) { st = document.createElement('style'); st.id = 'zarThemeStyle'; document.head.appendChild(st); }
    st.textContent = css;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', S.bgFor(S.isLight()));
  };

  function storedTheme() { try { return localStorage.getItem('zihad_biodata_theme'); } catch (_) { return null; } }
  S.wantDark = function () { var t = storedTheme(); return t ? t === 'dark' : S.cfg.theme.def === 'dark'; };

  S.applyDom = function () {
    var b = document.body; if (!b) return;
    var c = S.cfg;
    document.title = c.title || S.origTitle;
    if (c.desc) {
      var md = document.querySelector('meta[name="description"]');
      if (!md) { md = document.createElement('meta'); md.setAttribute('name', 'description'); document.head.appendChild(md); }
      md.setAttribute('content', c.desc);
    }
    SHOW_KEYS.forEach(function (k) { b.classList.toggle('zs-hide-' + k, c.show[k] === false); });
    // ডিফল্ট মোড (ভিজিটর নিজে বেছে না থাকলে)
    if (!storedTheme()) {
      var dark = c.theme.def === 'dark';
      b.classList.toggle('light-theme', !dark);
      var tb = document.getElementById('themeToggleBtn');
      if (tb) tb.innerHTML = dark ? '<i class="fas fa-moon"></i>' : '<i class="fas fa-sun"></i>';
    }
    S.applyTheme();
    // হেডারের লিংক বাটন লুকানো + অতিরিক্ত লিংক
    var hdr = document.querySelector('.header-actions-wow');
    if (hdr) {
      Array.prototype.forEach.call(hdr.querySelectorAll('[data-link]'), function (a) { a.classList.toggle('zs-lh', c.hiddenLinks.indexOf(a.getAttribute('data-link')) >= 0); });
      Array.prototype.forEach.call(hdr.querySelectorAll('.zs-xl'), function (a) { a.remove(); });
      c.extraLinks.forEach(function (l, idx) {
        var u = l.url; if (!u) return;
        var a = document.createElement('a'); a.className = 'zs-xl';
        a.setAttribute('data-xlink', String(idx));
        if (/^(tel:|mailto:)/i.test(u)) a.setAttribute('href', u);
        else { if (!/^https?:\/\//i.test(u)) u = 'https://' + u; if (!/^https?:\/\/[^\s<>"']+$/i.test(u)) return; a.setAttribute('href', u); a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); }
        a.setAttribute('aria-label', l.label || 'Link'); if (l.label) a.setAttribute('title', l.label);
        if (/^fa-[a-z0-9-]+$/.test(l.icon)) { var i = document.createElement('i'); i.className = 'fas ' + l.icon; a.appendChild(i); }
        else { a.textContent = l.icon.slice(0, 3); a.style.fontSize = '0.85rem'; }
        hdr.appendChild(a);
      });
    }
    // বয়স লুকানো
    var ab = document.querySelector('.age-badge'); if (ab) ab.style.display = c.id.hideAge ? 'none' : '';
    S.applyMusic();
    if (window.zarAfterSite) window.zarAfterSite();
  };

  S.musicUrl = function () { return S.cfg.music.src === 'custom' ? '/api/music?id=' + S.cfg.music.id : 'song.mp3'; };
  S.applyMusic = function () {
    var a = document.getElementById('bgMusic'); if (!a) return;
    var m = S.cfg.music;
    if (!S.previewing) {
      var src = S.musicUrl();
      if (a.getAttribute('data-src') !== src) {
        var was = !a.paused;
        a.setAttribute('data-src', src); a.setAttribute('src', src);
        if (was) { try { a.play().catch(function () {}); } catch (_) {} }
      }
    }
    a.volume = Math.min(1, Math.max(0, m.volume / 100));
    var btn = document.getElementById('musicToggleBtn');
    if (btn) btn.title = m.name ? 'Music: ' + m.name : 'Music Play/Pause';
  };

  window.ZarSite = S;
  // ক্যাশ থেকে সাথে সাথে থিম (ফ্ল্যাশ কমাতে)
  try {
    var c = JSON.parse(localStorage.getItem('zar_cache_v2') || 'null');
    if (c && c.site) { S.set(c.site); S.applyTheme(); }
    window.__zarCache = c;
  } catch (_) {}
})();
