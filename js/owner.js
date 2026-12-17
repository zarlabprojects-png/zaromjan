// ================= OWNER / EDIT MODE =================
(function () {
  var LS_KEY = 'zar_owner_content_v1';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // ---------- বাটনের লিংক: অন্য জায়গা (ফর্ম, vCard, ডিজিটাল কার্ড) থেকেও পড়া যায় ----------
  window.zarLink = function (key, fb) {
    var el = document.querySelector('[data-link="' + key + '"]');
    return (el && el.getAttribute('href')) || fb || '';
  };
  window.zarWaPhone = function (fb) {
    var u = window.zarLink('whatsapp', ''), m = u.match(/[?&]phone=\+?(\d+)/) || u.match(/wa\.me\/\+?(\d+)/);
    if (!m) return fb;
    return m[1].replace(/^880(?=1)/, '0');
  };
  window.zarWaUrl = function (encodedText) {
    var u = window.zarLink('whatsapp', ''), m = u.match(/[?&]phone=\+?(\d+)/) || u.match(/wa\.me\/\+?(\d+)/);
    if (m) return 'https://api.whatsapp.com/send?phone=' + m[1] + '&text=' + encodedText;
    return u || ('https://api.whatsapp.com/send?phone=8801782435316&text=' + encodedText);
  };

  function init() {
    var ownerBtn = document.getElementById('ownerBtn');
    var root = document.getElementById('biodataContainer');
    if (!ownerBtn || !root) return;

    var editing = false, ownerPw = '', bar = null;

    var curLang = function () { var b = $('#langBtnText'); return b && b.innerText.trim() === 'EN' ? 'bn' : 'en'; };
    var str = function (v) { return String(v == null ? '' : v).slice(0, 600); };
    var rd = function (el) { return { en: el.getAttribute('data-en') || '', bn: el.getAttribute('data-bn') || '' }; };
    function setBi(el, v) {
      el.setAttribute('data-en', str(v.en)); el.setAttribute('data-bn', str(v.bn));
      el.textContent = str(v[curLang()]);
    }
    var SKIP_ICON = ['fa-solid', 'fa-regular', 'fa-brands', 'fa-fw', 'fa-inverse', 'fa-spin', 'fa-pulse'];
    function iconOf(el) {
      if (!el) return 'fa-star';
      var c = Array.prototype.slice.call(el.classList).filter(function (x) { return /^fa-/.test(x) && SKIP_ICON.indexOf(x) < 0; })[0];
      return c || 'fa-star';
    }
    function ICON(c) { var i = document.createElement('i'); i.className = 'fas ' + (/^fa-[a-z0-9-]+$/.test(c) ? c : 'fa-star'); return i; }
    function D(cls) { var d = document.createElement('div'); if (cls) d.className = cls; return d; }
    function T(tag, cls, v) { var e = document.createElement(tag); if (cls) e.className = cls; setBi(e, v); if (e.getAttribute('data-en') === e.getAttribute('data-bn')) e.setAttribute('data-new', '1'); return e; }
    var arr = function (a) { return Array.isArray(a) ? a : []; };
    var bi = function (v, d) { return (v && typeof v === 'object') ? { en: str(v.en), bn: str(v.bn) } : d; };

    // ---------- প্রজেক্ট: থাম্বনেইল + ওয়েবসাইট লিংক ----------
    function cleanUrl(u) {
      u = String(u == null ? '' : u).trim().slice(0, 500);
      if (!u) return '';
      if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = 'https://' + u;
      return /^https?:\/\/[^\s<>"']+$/i.test(u) ? u : '';
    }
    function projSetImg(card, src) {
      var th = $('.proj-thumb', card); if (!th) return;
      while (th.firstChild) th.removeChild(th.firstChild);
      var im = document.createElement('img'); im.setAttribute('src', src); im.alt = ''; im.loading = 'lazy'; im.decoding = 'async';
      th.appendChild(im);
    }
    function projSetUrl(card, url) {
      url = cleanUrl(url);
      if (url) card.setAttribute('data-url', url); else card.removeAttribute('data-url');
      var th = $('.proj-thumb', card);
      if (th) {
        var want = url ? 'A' : 'DIV';
        if (th.tagName !== want) {
          var nt = document.createElement(want.toLowerCase()); nt.className = 'proj-thumb';
          while (th.firstChild) nt.appendChild(th.firstChild);
          th.parentNode.replaceChild(nt, th); th = nt;
        }
        if (url) { th.setAttribute('href', url); th.setAttribute('target', '_blank'); th.setAttribute('rel', 'noopener noreferrer'); th.setAttribute('aria-label', 'ওয়েবসাইট দেখুন'); }
      }
      var old = $('.proj-visit', card); if (old) old.remove();
      if (url) {
        var a = document.createElement('a'); a.className = 'proj-visit'; a.setAttribute('href', url); a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener noreferrer');
        a.appendChild(ICON('fa-external-link-alt')); a.appendChild(document.createTextNode(' '));
        var lb = document.createElement('span'); lb.className = 'nx'; lb.setAttribute('data-en', 'Visit site'); lb.setAttribute('data-bn', 'সাইট দেখুন');
        lb.textContent = curLang() === 'bn' ? 'সাইট দেখুন' : 'Visit site'; a.appendChild(lb);
        var tg = $('.proj-tags', card); if (tg) tg.insertAdjacentElement('afterend', a); else card.appendChild(a);
      }
    }
    function projRemoveServerImg(card) {
      var im = $('.proj-thumb img, .cert-thumb', card), s = im && im.getAttribute('src');
      if (s && /^\/api\/photo\?id=/.test(s)) removedPhotos.push(s);
    }
    function certSetImg(card, src) {
      var im = $('.cert-thumb', card);
      if (!im) { im = document.createElement('img'); im.className = 'cert-thumb'; im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; var ico = $('.cert-ico', card); if (ico) ico.remove(); card.insertBefore(im, card.firstChild); }
      im.setAttribute('src', src);
    }
    function certClearImg(card) {
      var im = $('.cert-thumb', card); if (!im) return;
      var ico = D('cert-ico'); ico.appendChild(ICON('fa-certificate')); card.insertBefore(ico, im); im.remove();
    }
    function decorateCerts() {
      $$('[data-list]', root).forEach(function (b) {
        var k = b.getAttribute('data-list'); if (!LISTS[k] || !LISTS[k].img) return;
        $$(LISTS[k].item, b).forEach(function (it) {
          if ($('.owner-pc', it)) return;
          var bar = D('owner-ui owner-pc');
          var bt = document.createElement('button'); bt.type = 'button'; bt.textContent = '🖼 ছবি';
          var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.style.display = 'none'; inp.className = 'owner-ui';
          bt.addEventListener('click', function (ev) { ev.stopPropagation(); inp.click(); });
          inp.addEventListener('change', async function () {
            var f = inp.files && inp.files[0]; inp.value = ''; if (!f) return;
            try {
              var blob = await compress(f, 1000, 0.78);
              if (!it._blob) projRemoveServerImg(it);
              certSetImg(it, URL.createObjectURL(blob)); it._blob = blob;
              toast('ছবি বসেছে — "সেভ করুন" চাপুন');
            } catch (_) { toast('ছবি পড়া যায়নি'); }
          });
          var bx = document.createElement('button'); bx.type = 'button'; bx.className = 'pc-del'; bx.textContent = '✕ ছবি সরান';
          bx.addEventListener('click', function (ev) { ev.stopPropagation(); if (!it._blob) projRemoveServerImg(it); it._blob = null; certClearImg(it); });
          bar.appendChild(bt); bar.appendChild(bx); bar.appendChild(inp); it.appendChild(bar);
        });
      });
    }
    function decorateProjects() {
      var b = box('projects'); if (!b) return;
      $$('.proj-card', b).forEach(function (it) {
        if ($('.owner-pc', it)) return;
        var bar = D('owner-ui owner-pc');
        var bt = document.createElement('button'); bt.type = 'button'; bt.textContent = '🖼 থাম্বনেইল';
        var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.style.display = 'none'; inp.className = 'owner-ui';
        bt.addEventListener('click', function (ev) { ev.stopPropagation(); inp.click(); });
        inp.addEventListener('change', async function () {
          var f = inp.files && inp.files[0]; inp.value = ''; if (!f) return;
          try {
            var blob = await compress(f, 1000, 0.78);
            if (!it._blob) projRemoveServerImg(it);
            projSetImg(it, URL.createObjectURL(blob)); it._blob = blob;
            toast('থাম্বনেইল বসেছে — "সেভ করুন" চাপুন');
          } catch (_) { toast('ছবি পড়া যায়নি'); }
        });
        var bl = document.createElement('button'); bl.type = 'button'; bl.textContent = '🔗 লিংক';
        bl.addEventListener('click', function (ev) {
          ev.stopPropagation();
          var v = prompt('ওয়েবসাইটের লিংক দিন (যেমন https://example.com)\nখালি রাখলে লিংক মুছে যাবে', it.getAttribute('data-url') || 'https://');
          if (v === null) return;
          v = v.trim();
          if (v === '' || v === 'https://') { projSetUrl(it, ''); toast('লিংক সরানো হয়েছে'); return; }
          var u = cleanUrl(v);
          if (!u) { toast('সঠিক লিংক নয় — http:// বা https:// দিয়ে দিন'); return; }
          projSetUrl(it, u); toast('লিংক বসেছে — "সেভ করুন" চাপুন');
        });
        bar.appendChild(bt); bar.appendChild(bl); bar.appendChild(inp);
        it.appendChild(bar);
      });
    }

    // ---------- তালিকা (add / delete যোগ্য অংশ) ----------
    var LISTS = {
      projects: {
        item: '.proj-card',
        read: function (el) {
          var im = $('.proj-thumb img', el);
          return { icon: iconOf($('.proj-ico i, .proj-ico svg', el)), t: rd($('h3', el)), d: rd($('p', el)), tags: $$('.proj-tags span', el).map(function (s) { return s.textContent.trim(); }).filter(Boolean), url: el.getAttribute('data-url') || '', img: im ? (im.getAttribute('src') || '') : '' };
        },
        make: function (m) {
          var c = D('proj-card'), th = D('proj-thumb'), ico = D('proj-ico'); ico.appendChild(ICON(m.icon)); th.appendChild(ico); c.appendChild(th);
          c.appendChild(T('h3', '', bi(m.t, { en: '', bn: '' }))); c.appendChild(T('p', '', bi(m.d, { en: '', bn: '' })));
          var tg = D('proj-tags'); arr(m.tags).slice(0, 8).forEach(function (x) { var s = document.createElement('span'); s.textContent = str(x); tg.appendChild(s); });
          c.appendChild(tg);
          if (m.img && okSrc(m.img)) projSetImg(c, m.img);
          projSetUrl(c, m.url);
          return c;
        },
        blank: function () { return { icon: 'fa-code', t: { en: 'New Project', bn: 'নতুন প্রজেক্ট' }, d: { en: 'Write a short description.', bn: 'সংক্ষিপ্ত বিবরণ লিখুন।' }, tags: ['Tag'], url: '', img: '' }; }
      },
      certs: {
        item: '.cert-card',
        img: true,
        read: function (el) { var im = $('.cert-thumb', el); return { icon: iconOf($('.cert-ico i, .cert-ico svg', el)), t: rd($('h3', el)), s: rd($('p', el)), img: im ? (im.getAttribute('src') || '') : '' }; },
        make: function (m) {
          var c = D('cert-card'), ico = D('cert-ico'); ico.appendChild(ICON(m.icon)); c.appendChild(ico);
          c.appendChild(T('h3', '', bi(m.t, { en: '', bn: '' }))); c.appendChild(T('p', '', bi(m.s, { en: '', bn: '' })));
          if (m.img && okSrc(m.img)) certSetImg(c, m.img);
          return c;
        },
        blank: function () { return { icon: 'fa-certificate', t: { en: 'New Certificate', bn: 'নতুন সার্টিফিকেট' }, s: { en: 'Institute name', bn: 'প্রতিষ্ঠানের নাম' }, img: '' }; }
      },
      timeline: {
        item: '.tl-item',
        read: function (el) { var tag = $('.tl-tag', el); return { cur: el.classList.contains('current'), t: rd($('.tl-title', el)), s: rd($('.tl-sub', el)), tag: tag ? rd(tag) : null }; },
        make: function (m) {
          var c = D('tl-item' + (m.cur ? ' current' : ''));
          c.appendChild(T('div', 'tl-title', bi(m.t, { en: '', bn: '' }))); c.appendChild(T('div', 'tl-sub', bi(m.s, { en: '', bn: '' })));
          if (m.tag) c.appendChild(T('span', 'tl-tag', bi(m.tag, { en: '', bn: '' })));
          return c;
        },
        blank: function () { return { cur: false, t: { en: 'New Step', bn: 'নতুন ধাপ' }, s: { en: 'Details / Year', bn: 'বিবরণ / সাল' }, tag: null }; }
      },
      personal: { item: '.info-row', read: rowRead, make: rowMake, blank: rowBlank },
      address: { item: '.info-row', read: rowRead, make: rowMake, blank: rowBlank },
      skills: { item: '.skill-badge', read: skillRead, make: skillMake, blank: function () { return { icon: 'fa-star', t: { en: 'New Skill', bn: 'নতুন দক্ষতা' } }; } },
      langs: { item: '.skill-badge', read: skillRead, make: skillMake, blank: function () { return { icon: 'fa-check-circle', t: { en: 'New Language', bn: 'নতুন ভাষা' } }; } }
    };
    function rowRead(el) {
      var v = $('.value', el), lab = $('.label', el);
      var o = { icon: iconOf($('i, svg', el)), label: lab ? rd(lab) : { en: '', bn: '' }, copy: el.getAttribute('data-copy') || '' };
      if (v && v.hasAttribute('data-en') && v.hasAttribute('data-bn')) o.value = rd(v); else o.vtext = v ? v.textContent.trim() : '';
      return o;
    }
    function rowMake(m) {
      var c = D('info-row'); c.setAttribute('data-copy', str(m.copy));
      c.appendChild(ICON(m.icon));
      c.appendChild(T('span', 'label', bi(m.label, { en: '', bn: '' })));
      if (m.value && typeof m.value === 'object') c.appendChild(T('span', 'value', bi(m.value, { en: '', bn: '' })));
      else { var v = document.createElement('span'); v.className = 'value'; v.textContent = str(m.vtext); c.appendChild(v); }
      return c;
    }
    function rowBlank() { return { icon: 'fa-info-circle', label: { en: 'Title', bn: 'শিরোনাম' }, value: { en: 'Details', bn: 'বিবরণ' }, copy: 'বিবরণ' }; }
    function skillRead(el) { return { icon: iconOf($('i, svg', el)), t: rd($('[data-en]', el)) }; }
    function skillMake(m) {
      var c = document.createElement('span'); c.className = 'skill-badge';
      c.appendChild(ICON(m.icon)); c.appendChild(document.createTextNode(' ')); c.appendChild(T('span', '', bi(m.t, { en: '', bn: '' }))); return c;
    }
    function box(k) { return $('[data-list="' + k + '"]', root); }

    // ---------- যোগাযোগ নম্বর / ব্যাংক তালিকা ----------
    function pillRead(el) {
      var b = $('[data-en][data-bn]', el), t;
      if (b) t = rd(b); else { var x = el.textContent.trim().replace(/\s+/g, ' '); t = { en: x, bn: x }; }
      return { icon: iconOf($('i,svg', el)), t: t, copy: el.getAttribute('data-copy') || '' };
    }
    function pillMake(cls) {
      return function (m) {
        var c = document.createElement('span'); if (cls) c.className = cls; c.setAttribute('data-copy', str(m.copy));
        c.appendChild(ICON(m.icon)); c.appendChild(document.createTextNode(' ')); c.appendChild(T('span', '', bi(m.t, { en: '', bn: '' }))); return c;
      };
    }
    function bankRead(el) {
      var all = $$('[data-en][data-bn]', el), nm = $('.bk-name', el) || all[0], rl = $('.bk-role', el) || (all.length > 1 ? all[all.length - 1] : null);
      return { icon: iconOf($('i,svg', el)), name: nm ? rd(nm) : { en: '', bn: '' }, acct: el.getAttribute('data-copy') || '', role: rl && rl !== nm ? rd(rl) : { en: '', bn: '' } };
    }
    function bankMake(m) {
      var c = D('bank-card'); c.setAttribute('data-copy', str(m.acct));
      var l = document.createElement('span'); l.style.cssText = 'font-weight: 500; color: var(--gold-light);';
      l.appendChild(ICON(m.icon)); l.appendChild(document.createTextNode(' ')); var n = T('span', 'bk-name', bi(m.name, { en: '', bn: '' })); l.appendChild(n);
      var r = document.createElement('span'); r.style.cssText = 'font-size: 0.85rem; color: var(--text-muted);';
      var a = T('span', 'bk-acct', { en: str(m.acct), bn: str(m.acct) }); r.appendChild(a);
      var role = bi(m.role, { en: '', bn: '' });
      if (role.en || role.bn) { r.appendChild(document.createTextNode(' (')); r.appendChild(T('span', 'bk-role', role)); r.appendChild(document.createTextNode(')')); }
      c.appendChild(l); c.appendChild(r); return c;
    }
    LISTS.contacts = { item: ':scope > .pill', read: pillRead, make: pillMake('pill'), blank: function () { return { icon: 'fa-phone-alt', t: { en: '01XXXXXXXXX', bn: '01XXXXXXXXX' }, copy: '01XXXXXXXXX' }; } };
    LISTS.mobbank = { item: ':scope > span', read: pillRead, make: pillMake(''), blank: function () { return { icon: 'fa-mobile-alt', t: { en: 'bKash: 01XXXXXXXXX', bn: 'bKash: 01XXXXXXXXX' }, copy: '01XXXXXXXXX' }; } };
    LISTS.banks = { item: ':scope > .bank-card', read: bankRead, make: bankMake, blank: function () { return { icon: 'fa-building', name: { en: 'Bank Name', bn: 'ব্যাংকের নাম' }, acct: '0000000000', role: { en: 'Personal', bn: 'ব্যক্তিগত' } }; } };

    // ---------- সোশ্যাল / অ্যাকশন বাটনের লিংক ----------
    var LINK_KEYS = {
      call:      { name: 'ফোন কল', hint: 'ফোন নম্বর লিখুন (যেমন 01712345678)' },
      whatsapp:  { name: 'হোয়াটসঅ্যাপ', hint: 'নম্বর (01712345678) অথবা wa.me / হোয়াটসঅ্যাপ লিংক দিন। উপরের বাটন ও ভাসমান বাটন — দুটোতেই বসবে।' },
      linkedin:  { name: 'লিংকডইন', hint: 'প্রোফাইল লিংক দিন (যেমন linkedin.com/in/নাম)' },
      x:         { name: 'এক্স (টুইটার)', hint: 'প্রোফাইল লিংক দিন (যেমন x.com/নাম)' },
      facebook:  { name: 'ফেসবুক', hint: 'নতুন আইডি/পেজের লিংক দিন (যেমন facebook.com/নাম)' },
      instagram: { name: 'ইনস্টাগ্রাম', hint: 'প্রোফাইল লিংক দিন (যেমন instagram.com/নাম)' }
    };
    var linkOrig = {};
    Object.keys(LINK_KEYS).forEach(function (k) { var el = $('[data-link="' + k + '"]'); linkOrig[k] = el ? el.getAttribute('href') : ''; });
    function normLink(key, v) {
      v = String(v == null ? '' : v).trim().slice(0, 500);
      if (!v) return '';
      var digits = v.replace(/[\s\-().]/g, '');
      if (key === 'call' || key === 'whatsapp') {
        if (/^\+?\d{8,15}$/.test(digits)) {
          var p = digits.replace(/^\+/, '');
          if (/^01\d{9}$/.test(p)) p = '88' + p;
          return key === 'call' ? 'tel:+' + p : 'https://api.whatsapp.com/send?phone=' + p;
        }
        if (key === 'call') return /^tel:\+?\d{6,16}$/i.test(digits) ? digits.toLowerCase() : '';
      }
      if (!/^[a-z][a-z0-9+.-]*:/i.test(v)) v = 'https://' + v;
      if (!/^https?:\/\/[^\s<>"']+$/i.test(v)) return '';
      try { var h = new URL(v).hostname; if (h.indexOf('.') < 1) return ''; } catch (_) { return ''; }
      return v;
    }
    function setLink(key, url) {
      $$('[data-link="' + key + '"]').forEach(function (el) { el.setAttribute('href', url); });
    }
    function applyLinks(m) {
      if (!m || typeof m !== 'object') return;
      Object.keys(LINK_KEYS).forEach(function (k) {
        if (typeof m[k] !== 'string') return;
        var u = normLink(k, m[k]); if (u) setLink(k, u);
      });
    }
    function collectLinks() {
      var out = {};
      Object.keys(LINK_KEYS).forEach(function (k) {
        var el = $('[data-link="' + k + '"]'), cur = el ? el.getAttribute('href') : '';
        if (cur && cur !== linkOrig[k]) out[k] = cur;
      });
      return out;
    }
    function editLink(key) {
      var info = LINK_KEYS[key]; if (!info) return;
      var cur = window.zarLink(key, '');
      var ov = D('owner-ov owner-ui'), bx = D('owner-box');
      var h = document.createElement('h3'); h.textContent = '🔗 ' + info.name + ' লিংক';
      var hint = D('owner-hint'); hint.textContent = info.hint;
      var inp = document.createElement('input'); inp.type = 'text'; inp.autocomplete = 'off'; inp.setAttribute('autocapitalize', 'off'); inp.spellcheck = false;
      inp.value = key === 'call' ? cur.replace(/^tel:/i, '') : cur;
      var now = D('owner-cur'); now.textContent = 'এখন: ' + cur;
      var er = D('owner-err'), ac = D('owner-actions');
      var rs = document.createElement('button'); rs.type = 'button'; rs.className = 'oa-reset'; rs.textContent = 'আগেরটা';
      var no = document.createElement('button'); no.type = 'button'; no.className = 'oa-no'; no.textContent = 'বাতিল';
      var ok = document.createElement('button'); ok.type = 'button'; ok.className = 'oa-ok'; ok.textContent = 'বসান';
      ac.appendChild(rs); ac.appendChild(no); ac.appendChild(ok);
      bx.appendChild(h); bx.appendChild(hint); bx.appendChild(inp); bx.appendChild(now); bx.appendChild(er); bx.appendChild(ac); ov.appendChild(bx);
      document.body.appendChild(ov); inp.focus(); inp.select();
      var close = function () { ov.remove(); };
      function submit() {
        var u = normLink(key, inp.value);
        if (!u) { er.textContent = key === 'call' ? 'সঠিক ফোন নম্বর দিন' : 'সঠিক লিংক বা নম্বর দিন (যেমন example.com/নাম)'; return; }
        setLink(key, u); close(); toast(info.name + ' লিংক বসেছে — "সেভ করুন" চাপুন');
      }
      ok.addEventListener('click', submit); no.addEventListener('click', close);
      rs.addEventListener('click', function () { setLink(key, linkOrig[key]); close(); toast('আগের লিংক ফিরে এসেছে'); });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); else if (e.key === 'Escape') close(); });
      ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    }

    // ---------- ফটো গ্যালারি ----------
    var deck = $('.card-deck', root);
    var origSrcs = deck ? $$('.card-item img', deck).map(function (i) { return i.getAttribute('src'); }) : [];
    var removedPhotos = [];
    var profileImg = $('.profile-img', root) || $('.profile-img');
    var origProfile = profileImg ? profileImg.getAttribute('src') : null;
    var pendingProfile = null;
    var MAX_PHOTOS = 40;
    var layout = function () { if (window.zarLayoutDeck) window.zarLayoutDeck(); };
    function okSrc(s) {
      return typeof s === 'string' && s.length < 2000000 && (
        /^data:image\/(jpeg|png|webp|gif);base64,/.test(s) ||
        /^\/api\/photo\?id=[a-z0-9-]{8,40}$/.test(s) ||
        /^[A-Za-z0-9._~ ()\-]+\.(jpe?g|png|webp|gif)$/i.test(s));
    }
    function makeCard(src) {
      var c = D('card-item'), im = document.createElement('img');
      im.setAttribute('src', src); im.alt = 'Photo'; im.loading = 'lazy'; im.decoding = 'async';
      c.appendChild(im); return c;
    }
    function renderGallery(list) {
      if (!deck) return;
      while (deck.firstChild) deck.removeChild(deck.firstChild);
      list.slice(0, 60).forEach(function (s) {
        if (typeof s === 'string' && s.indexOf('orig:') === 0) s = origSrcs[parseInt(s.slice(5), 10)];
        if (okSrc(s)) deck.appendChild(makeCard(s));
      });
      layout();
    }
    function compress(file, max, q) {
      return new Promise(function (res, rej) {
        var img = new Image(), u = URL.createObjectURL(file);
        img.onload = function () {
          var w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, max / Math.max(w, h));
          w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k));
          var c = document.createElement('canvas'); c.width = w; c.height = h;
          c.getContext('2d').drawImage(img, 0, 0, w, h); URL.revokeObjectURL(u);
          c.toBlob(function (b) { b ? res(b) : rej(new Error('blob')); }, 'image/jpeg', q);
        };
        img.onerror = function () { URL.revokeObjectURL(u); rej(new Error('img')); };
        img.src = u;
      });
    }
    function toDataUrl(blob) {
      return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = rej; r.readAsDataURL(blob); });
    }
    async function resolvePhotos() {
      var items = $$('.card-item, .proj-card, .cert-card', root).filter(function (i) { return i._blob; });
      var serverOK = true;
      if (pendingProfile) {
        var purl = null;
        try {
          var pr0 = await fetch('/api/photo', { method: 'POST', headers: { 'content-type': 'image/jpeg', 'authorization': 'Bearer ' + ownerPw }, body: pendingProfile });
          if (pr0.status === 401) return { auth: false };
          if (!pr0.ok) throw new Error('upload');
          var pd = await pr0.json(); if (!pd || !pd.id) throw new Error('id');
          purl = '/api/photo?id=' + pd.id; serverOK = true;
        } catch (_) { serverOK = false; }
        if (!purl) purl = await toDataUrl(await compress(pendingProfile, 600, 0.7));
        profileImg.setAttribute('src', purl); pendingProfile = null;
      }
      for (var n = 0; n < items.length; n++) {
        var it = items[n], url = null;
        if (serverOK) {
          try {
            var r = await fetch('/api/photo', { method: 'POST', headers: { 'content-type': 'image/jpeg', 'authorization': 'Bearer ' + ownerPw }, body: it._blob });
            if (r.status === 401) return { auth: false };
            if (!r.ok) throw new Error('upload');
            var d = await r.json(); if (!d || !d.id) throw new Error('id');
            url = '/api/photo?id=' + d.id;
          } catch (_) { serverOK = false; }
        }
        if (!url) url = await toDataUrl(await compress(it._blob, 900, 0.65));
        var tgtImg = $('.proj-thumb img', it) || $('img', it); if (tgtImg) tgtImg.setAttribute('src', url); it._blob = null;
      }
      return { auth: true };
    }
    function decorateProfile() {
      var wrap = profileImg && profileImg.parentElement;
      if (!wrap || $('.owner-cam', wrap)) return;
      var cam = document.createElement('button'); cam.type = 'button'; cam.className = 'owner-ui owner-cam'; cam.setAttribute('aria-label', 'প্রোফাইল ছবি বদলান');
      cam.appendChild(ICON('fa-camera'));
      var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.className = 'owner-ui'; inp.style.display = 'none';
      cam.addEventListener('click', function (ev) { ev.stopPropagation(); inp.click(); });
      inp.addEventListener('change', async function () {
        var f = inp.files && inp.files[0]; inp.value = ''; if (!f) return;
        try {
          var blob = await compress(f, 800, 0.82);
          var cur = profileImg.getAttribute('src');
          if (!pendingProfile && /^\/api\/photo\?id=/.test(cur)) removedPhotos.push(cur);
          pendingProfile = blob; profileImg.setAttribute('src', URL.createObjectURL(blob));
          toast('নতুন প্রোফাইল ছবি বসেছে — "সেভ করুন" চাপুন');
        } catch (_) { toast('ছবি পড়া যায়নি'); }
      });
      wrap.appendChild(cam); wrap.appendChild(inp);
    }
    function decorateGallery() {
      if (!deck) return;
      $$('.card-item', deck).forEach(function (it) {
        if ($('.owner-del', it)) return;
        var x = document.createElement('button'); x.type = 'button'; x.className = 'owner-ui owner-del'; x.textContent = '×'; x.setAttribute('aria-label', 'ছবি মুছুন');
        x.addEventListener('click', function (ev) {
          ev.stopPropagation();
          if (!confirm('এই ছবিটি মুছে ফেলবেন?')) return;
          var im = $('img', it), s = im && im.getAttribute('src');
          if (s && /^\/api\/photo\?id=/.test(s)) removedPhotos.push(s);
          it.remove(); layout();
        });
        it.appendChild(x);
        var mv = function (cls, txt, dir) {
          var b = document.createElement('button'); b.type = 'button'; b.className = 'owner-ui owner-mv ' + cls; b.textContent = txt; b.setAttribute('aria-label', 'সরান');
          b.addEventListener('click', function (ev) {
            ev.stopPropagation();
            var sib = dir < 0 ? it.previousElementSibling : it.nextElementSibling; if (!sib) return;
            if (dir < 0) deck.insertBefore(it, sib); else deck.insertBefore(sib, it); layout();
          });
          it.appendChild(b);
        };
        mv('mv-l', '◀', -1); mv('mv-r', '▶', 1);
      });
      var wrap = deck.parentElement;
      if (wrap.nextElementSibling && wrap.nextElementSibling.classList.contains('owner-add')) return;
      var add = document.createElement('button'); add.type = 'button'; add.className = 'owner-ui owner-add'; add.textContent = '＋ ফটো যোগ করুন';
      var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true; inp.className = 'owner-ui'; inp.style.display = 'none';
      add.addEventListener('click', function () { inp.click(); });
      inp.addEventListener('change', async function () {
        var files = Array.prototype.slice.call(inp.files || []); inp.value = '';
        for (var f = 0; f < files.length; f++) {
          if ($$('.card-item', deck).length >= MAX_PHOTOS) { toast('সর্বোচ্চ ' + MAX_PHOTOS + 'টি ছবি রাখা যাবে'); break; }
          try {
            var blob = await compress(files[f], 1400, 0.78);
            var c = makeCard(URL.createObjectURL(blob)); c._blob = blob; deck.appendChild(c);
            decorateGallery(); layout();
          } catch (_) { toast('একটি ছবি পড়া যায়নি'); }
        }
      });
      wrap.insertAdjacentElement('afterend', add); add.insertAdjacentElement('afterend', inp);
    }
    function renderList(k, items) {
      var b = box(k); if (!b) return;
      while (b.firstChild) b.removeChild(b.firstChild);
      items.slice(0, 60).forEach(function (m) { if (m && typeof m === 'object') b.appendChild(LISTS[k].make(m)); });
    }

    // ---------- সেকশন সাজানো / লুকানো / নতুন সেকশন ----------
    var lp = $('.left-panel', root), rp = $('.right-wow', root), gridEl = $('.grid-wow', root);
    var SEC_L = ['about', 'personal', 'address', 'langs'], SEC_R = ['skills', 'edu', 'contact', 'msg', 'bank', 'timeline', 'projects', 'certs', 'gallery'];
    if (lp) $$(':scope > section', lp).forEach(function (e, i) { e.setAttribute('data-sec', SEC_L[i] || ('l' + i)); });
    if (rp) $$(':scope > section', rp).forEach(function (e, i) { e.setAttribute('data-sec', SEC_R[i] || ('r' + i)); });
    var secEl = function (id) { return $('[data-sec="' + id + '"]', root); };
    var isSec = function (e) { return e && e.matches && e.matches('section[data-sec]'); };
    function secIds(col) { return col ? $$(':scope > section[data-sec]', col).map(function (e) { return e.getAttribute('data-sec'); }) : []; }
    function layoutState() {
      return { left: secIds(lp), right: secIds(rp), hidden: $$('[data-sec].sec-hidden', root).map(function (e) { return e.getAttribute('data-sec'); }) };
    }
    function placeSec(e, col) {
      col.appendChild(e);
      if (!e.hasAttribute('data-custom')) { e.classList.toggle('block-wow', col === lp); e.classList.toggle('card-wow', col !== lp); }
    }
    function updateCols() {
      if (!lp || !rp) return;
      var lv = $$(':scope > section:not(.sec-hidden)', lp).length, rv = $$(':scope > section:not(.sec-hidden)', rp).length;
      lp.classList.toggle('col-empty', !lv); rp.classList.toggle('col-empty', !rv);
      if (gridEl) gridEl.classList.toggle('one-col', !lv || !rv);
      $$('[data-nav-target]').forEach(function (b) {
        var t = document.getElementById(b.getAttribute('data-nav-target'));
        b.style.display = t && t.classList.contains('sec-hidden') ? 'none' : '';
      });
    }
    function applyLayout(l) {
      if (!lp || !rp) return;
      l = l || {};
      var placed = {};
      [['left', lp], ['right', rp]].forEach(function (pair) {
        var rest = $$(':scope > section[data-sec]', pair[1]).filter(function (e) { return arr(l.left).concat(arr(l.right)).indexOf(e.getAttribute('data-sec')) < 0; });
        arr(l[pair[0]]).forEach(function (id) { var e = secEl(id); if (e && !placed[id]) { placeSec(e, pair[1]); placed[id] = 1; } });
        rest.forEach(function (e) { placeSec(e, pair[1]); });
      });
      $$('[data-sec]', root).forEach(function (e) { e.classList.toggle('sec-hidden', arr(l.hidden).indexOf(e.getAttribute('data-sec')) >= 0); });
      updateCols();
    }
    var defaultLayout = layoutState();

    // কাস্টম সেকশন
    var CX_KINDS = {
      text:  { name: 'লেখা (প্যারাগ্রাফ)', base: null },
      rows:  { name: 'তথ্য তালিকা (লেবেল + মান)', base: 'personal' },
      pills: { name: 'ট্যাগ / স্কিল ব্যাজ', base: 'skills' },
      cards: { name: 'কার্ড (ছবি + শিরোনাম + বিবরণ)', base: 'certs' }
    };
    function buildCustom(def) {
      var id = String(def.id || '').replace(/[^a-z0-9-]/g, '').slice(0, 30); if (!id) return null;
      var kind = CX_KINDS[def.kind] ? def.kind : 'text';
      var sec = document.createElement('section'); sec.className = 'card-wow searchable'; sec.setAttribute('data-sec', id); sec.setAttribute('data-custom', kind);
      var h = document.createElement('h2'); h.className = 'section-title'; h.appendChild(ICON(def.icon || 'fa-star')); h.appendChild(document.createTextNode(' '));
      h.appendChild(T('span', '', bi(def.t, { en: 'New Section', bn: 'নতুন সেকশন' }))); sec.appendChild(h);
      if (kind === 'text') {
        sec.appendChild(T('p', 'about-text cx-text', bi(def.body, { en: 'Write here…', bn: 'এখানে লিখুন…' })));
      } else {
        var base = LISTS[CX_KINDS[kind].base];
        var b = D(kind === 'pills' ? 'skills-pills' : kind === 'cards' ? 'cert-grid' : 'cx-rows'); b.setAttribute('data-list', id);
        sec.appendChild(b);
        LISTS[id] = { item: base.item, read: base.read, make: base.make, blank: base.blank, img: base.img, custom: true };
      }
      return sec;
    }
    function customDefs() {
      return $$('[data-custom]', root).map(function (e) {
        var ti = $('.section-title [data-en]', e), ic = $('.section-title i', e), p = $('.cx-text', e);
        var o = { id: e.getAttribute('data-sec'), kind: e.getAttribute('data-custom'), icon: iconOf(ic), t: ti ? rd(ti) : { en: '', bn: '' } };
        if (p) o.body = rd(p);
        return o;
      });
    }
    function removeCustoms() {
      $$('[data-custom]', root).forEach(function (e) { delete LISTS[e.getAttribute('data-sec')]; e.remove(); });
    }
    function applyCustoms(list) {
      removeCustoms();
      arr(list).slice(0, 30).forEach(function (d) { if (d && typeof d === 'object') { var e = buildCustom(d); if (e && rp) { rp.appendChild(e); } } });
    }
    function addCustom(kind) {
      var id = 'cx-' + Date.now().toString(36) + Math.floor(Math.random() * 100).toString(36);
      var e = buildCustom({ id: id, kind: kind, icon: 'fa-star', t: { en: 'New Section', bn: 'নতুন সেকশন' } });
      if (!e) return;
      e.setAttribute('data-newsec', '1');
      rp.appendChild(e);
      if (kind !== 'text') { var b = box(id); b.appendChild(LISTS[id].make(LISTS[id].blank())); }
      updateCols(); redecorate();
      e.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    function secTitle(e) { var t = $('.section-title [data-en]', e) || $('.section-title', e); return t ? t.textContent.trim() : e.getAttribute('data-sec'); }
    function sectionsInfo() {
      return $$('[data-sec]', root).map(function (e) {
        return { id: e.getAttribute('data-sec'), title: secTitle(e), col: e.parentNode === lp ? 'left' : 'right', hidden: e.classList.contains('sec-hidden'), custom: e.hasAttribute('data-custom') };
      });
    }
    function moveSec(id, dir) {
      var e = secEl(id); if (!e) return;
      var sib = dir < 0 ? e.previousElementSibling : e.nextElementSibling;
      while (sib && !isSec(sib)) sib = dir < 0 ? sib.previousElementSibling : sib.nextElementSibling;
      if (!sib) return;
      if (dir < 0) e.parentNode.insertBefore(e, sib); else e.parentNode.insertBefore(sib, e);
      afterSecChange();
    }
    function moveCol(id) { var e = secEl(id); if (!e) return; placeSec(e, e.parentNode === lp ? rp : lp); afterSecChange(); }
    function toggleHide(id) { var e = secEl(id); if (!e) return; e.classList.toggle('sec-hidden'); afterSecChange(); }
    function deleteSec(id) {
      var e = secEl(id); if (!e || !e.hasAttribute('data-custom')) return;
      if (!confirm('এই সেকশনটি পুরোপুরি মুছে ফেলবেন?')) return;
      $$('.cert-thumb', e).forEach(function (im) { var s = im.getAttribute('src'); if (s && /^\/api\/photo\?id=/.test(s)) removedPhotos.push(s); });
      delete LISTS[id]; e.remove(); afterSecChange();
    }
    function afterSecChange() { updateCols(); if (editing) refreshSecUI(); if (window.ZarAdmin && ZarAdmin.refresh) ZarAdmin.refresh(); }
    function refreshSecUI() {
      $$('.owner-st, .sec-badge-hidden', root).forEach(function (x) { x.remove(); });
      $$('[data-sec]', root).forEach(function (e) {
        var id = e.getAttribute('data-sec');
        var bar = D('owner-st owner-ui');
        var mk = function (txt, title, fn, cls) { var b = document.createElement('button'); b.type = 'button'; b.textContent = txt; b.title = title; if (cls) b.className = cls; b.addEventListener('click', function (ev) { ev.stopPropagation(); ev.preventDefault(); fn(); }); bar.appendChild(b); return b; };
        mk('▲', 'উপরে সরান', function () { moveSec(id, -1); });
        mk('▼', 'নিচে সরান', function () { moveSec(id, 1); });
        mk('⇄', 'অন্য কলামে নিন', function () { moveCol(id); });
        mk(e.classList.contains('sec-hidden') ? '👁' : '🚫', e.classList.contains('sec-hidden') ? 'দেখান' : 'ভিজিটরদের থেকে লুকান', function () { toggleHide(id); });
        if (e.hasAttribute('data-custom')) mk('✕', 'সেকশন মুছুন', function () { deleteSec(id); }, 'st-del');
        e.insertBefore(bar, e.firstChild);
        if (e.classList.contains('sec-hidden')) { var bd = D('sec-badge-hidden owner-ui'); bd.textContent = 'লুকানো (ভিজিটর দেখবে না)'; e.insertBefore(bd, e.firstChild); }
      });
    }
    function addSecChooser() {
      var ov = D('owner-ov owner-ui'), bx = D('owner-box');
      var h = document.createElement('h3'); h.textContent = '➕ নতুন সেকশনের ধরন'; bx.appendChild(h);
      Object.keys(CX_KINDS).forEach(function (k) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'oa-ok'; b.style.cssText = 'display:block;width:100%;margin-bottom:8px;text-align:left;padding:.7rem 1rem;border:none;border-radius:14px;font-weight:700;font-family:inherit;cursor:pointer;';
        b.textContent = CX_KINDS[k].name; b.addEventListener('click', function () { ov.remove(); addCustom(k); }); bx.appendChild(b);
      });
      var no = document.createElement('button'); no.type = 'button'; no.className = 'oa-no'; no.textContent = 'বাতিল'; no.style.cssText = 'border:none;border-radius:20px;padding:.5rem 1.2rem;font-weight:700;font-family:inherit;cursor:pointer;';
      no.addEventListener('click', function () { ov.remove(); }); bx.appendChild(no); ov.appendChild(bx); document.body.appendChild(ov);
      ov.addEventListener('click', function (e) { if (e.target === ov) ov.remove(); });
    }

    // ---------- আইকন পিকার (পেজে থাকা সব আইকন স্টাইলশিট থেকে পড়া হয়) ----------
    var ICON_CACHE = null;
    function iconNames() {
      if (ICON_CACHE && ICON_CACHE.length > 60) return ICON_CACHE;
      var set = {};
      Array.prototype.forEach.call(document.styleSheets, function (ss) {
        var rules; try { rules = ss.cssRules; } catch (_) { return; }
        if (!rules) return;
        Array.prototype.forEach.call(rules, function (r) {
          if (!r.selectorText || !r.style || !r.style.getPropertyValue('--fa')) return;
          r.selectorText.split(',').forEach(function (sel) {
            var m = /^\s*\.fa-([a-z0-9-]+)\s*$/.exec(sel);
            if (m && ['solid', 'regular', 'brands', 'fw'].indexOf(m[1]) < 0) set[m[1]] = 1;
          });
        });
      });
      ICON_CACHE = Object.keys(set).sort();
      return ICON_CACHE;
    }
    function pickIcon(current, cb, opts) {
      opts = opts || {};
      var ov = D('owner-ov owner-ui'), bx = D('owner-box'); bx.style.maxWidth = '420px';
      var h = document.createElement('h3'); h.textContent = '🎨 আইকন বেছে নিন';
      var q = document.createElement('input'); q.type = 'text'; q.placeholder = 'খুঁজুন (ইংরেজিতে, যেমন phone, book…)'; q.autocomplete = 'off';
      var g = D(''); g.style.cssText = 'display:grid;grid-template-columns:repeat(6,1fr);gap:6px;max-height:46vh;overflow:auto;margin-top:10px;padding:4px;';
      var er = D('owner-err'), ac = D('owner-actions');
      var no = document.createElement('button'); no.type = 'button'; no.className = 'oa-no'; no.textContent = 'বাতিল'; ac.appendChild(no);
      var emoji;
      if (opts.allowText) {
        emoji = document.createElement('input'); emoji.type = 'text'; emoji.maxLength = 3; emoji.placeholder = 'অথবা ইমোজি/অক্ষর লিখুন (যেমন ✈️)'; emoji.style.marginTop = '8px';
        var okb = document.createElement('button'); okb.type = 'button'; okb.className = 'oa-ok'; okb.textContent = 'ইমোজি বসান'; ac.appendChild(okb);
        okb.addEventListener('click', function () { var v = emoji.value.trim(); if (v) { ov.remove(); cb(v); } });
      }
      function draw() {
        var f = q.value.trim().toLowerCase(); while (g.firstChild) g.removeChild(g.firstChild);
        iconNames().filter(function (n) { return !f || n.indexOf(f) >= 0; }).forEach(function (n) {
          var b = document.createElement('button'); b.type = 'button'; b.title = n; b.setAttribute('data-ic', n);
          b.style.cssText = 'height:42px;border-radius:10px;border:1px solid ' + (current === 'fa-' + n ? 'var(--gold-primary)' : 'transparent') + ';background:var(--nm-bg);color:var(--gold-primary);cursor:pointer;font-size:1.05rem;';
          b.appendChild(ICON('fa-' + n)); b.addEventListener('click', function () { ov.remove(); cb('fa-' + n); }); g.appendChild(b);
        });
        if (!g.firstChild) { g.textContent = 'কিছু পাওয়া যায়নি'; }
      }
      q.addEventListener('input', draw); draw();
      bx.appendChild(h); bx.appendChild(q); bx.appendChild(g); if (emoji) bx.appendChild(emoji); bx.appendChild(er); bx.appendChild(ac); ov.appendChild(bx);
      document.body.appendChild(ov);
      no.addEventListener('click', function () { ov.remove(); });
      ov.addEventListener('click', function (e) { if (e.target === ov) ov.remove(); });
    }

    // ---------- স্ট্যাটিক এডিটযোগ্য লেখা ----------
    var entries = [], seen = {};
    var SKIP_CLOSEST = 'button,.quick-nav-bar,.gallery-header,.extra-features-bar,.header-actions-wow,.top-controls,.search-container,.contact-form,.footer-wow,.last-updated-strip,[data-list]';
    function plainText(el) { return el.textContent.trim(); }
    function reg(el, kind) {
      var base = kind === 'bi' ? el.getAttribute('data-en') : plainText(el);
      var n = seen[base] = (seen[base] || 0) + 1;
      entries.push({ el: el, kind: kind, key: base + '|' + n, orig: kind === 'bi' ? rd(el) : plainText(el) });
    }
    $$('[data-en][data-bn]', root).forEach(function (el) {
      if (el.children.length || el.id === 'calculatedAge' || el.closest(SKIP_CLOSEST)) return;
      reg(el, 'bi');
    });
    $$('.info-row .value:not([data-en]), .contact-pills .pill[data-copy], .mobile-bank-pills > span[data-copy]', root).forEach(function (el) {
      if (el.querySelector('[data-en]') || el.closest('[data-list]')) return;
      reg(el, 'plain');
    });
    function setPlain(el, txt) {
      var hasIcon = !!el.querySelector('i,svg'), done = false;
      for (var i = el.childNodes.length - 1; i >= 0; i--) {
        var n = el.childNodes[i];
        if (n.nodeType === 3 && n.nodeValue.trim()) { n.nodeValue = (hasIcon ? ' ' : '') + txt; done = true; break; }
      }
      if (!done) { if (hasIcon) el.appendChild(document.createTextNode(' ' + txt)); else el.textContent = txt; }
    }
    function syncCopy(el) {
      var txt = el.textContent.trim();
      var row = el.closest('.info-row[data-copy]');
      if (row && el.classList.contains('value')) { row.setAttribute('data-copy', txt); return; }
      var bank = el.closest('.mobile-bank-pills > [data-copy]');
      if (bank) { bank.setAttribute('data-copy', txt.replace(/^[^:]*:\s*/, '').trim()); return; }
      var bk = el.closest('.bank-card[data-copy]');
      if (bk && el.classList.contains('bk-acct')) { bk.setAttribute('data-copy', txt); return; }
      var pill = el.closest('.pill[data-copy]');
      if (pill) { var d = txt.replace(/[^0-9+]/g, ''); if (d) pill.setAttribute('data-copy', d); }
    }

    // যোগাযোগ/ব্যাংক তালিকা: প্লেইন মার্কআপ থেকে এডিটযোগ্য আইটেমে রূপান্তর, আর আসল অবস্থা মনে রাখা
    ['contacts', 'mobbank', 'banks'].forEach(function (k) {
      var b = box(k); if (!b) return;
      var items = $$(LISTS[k].item, b).map(LISTS[k].read);
      while (b.firstChild) b.removeChild(b.firstChild);
      items.forEach(function (m) { b.appendChild(LISTS[k].make(m)); });
    });
    var origLists = {};
    Object.keys(LISTS).forEach(function (k) { var b = box(k); if (b) origLists[k] = b.innerHTML; });
    var applied = false;
    function resetAll() {
      entries.forEach(function (e) { if (e.kind === 'bi') setBi(e.el, e.orig); else setPlain(e.el, e.orig); syncCopy(e.el); });
      Object.keys(LINK_KEYS).forEach(function (k) { if (linkOrig[k]) setLink(k, linkOrig[k]); });
      if (profileImg && origProfile) profileImg.setAttribute('src', origProfile);
      renderGallery(origSrcs);
      removeCustoms();
      Object.keys(origLists).forEach(function (k) { var b = box(k); if (b) b.innerHTML = origLists[k]; });
      applyLayout(defaultLayout);
    }

    // ---------- সেভ করা কনটেন্ট প্রয়োগ ----------
    function applyContent(m) {
      if (!m || typeof m !== 'object') m = {};
      if (applied) resetAll();
      applied = true;
      if (m.t && typeof m.t === 'object') {
        entries.forEach(function (e) {
          var v = m.t[e.key]; if (v == null) return;
          if (e.kind === 'bi' && typeof v === 'object') { setBi(e.el, v); syncCopy(e.el); }
          else if (e.kind === 'plain' && typeof v === 'string') { setPlain(e.el, str(v)); syncCopy(e.el); }
        });
      }
      if (typeof m.profile === 'string' && profileImg && okSrc(m.profile)) profileImg.setAttribute('src', m.profile);
      if (m.links) applyLinks(m.links);
      if (window.ZarSite) { ZarSite.set(m.site); ZarSite.applyDom(); }
      applyCustoms(m.custom);
      if (Array.isArray(m.gallery)) renderGallery(m.gallery);
      if (m.lists && typeof m.lists === 'object') {
        Object.keys(LISTS).forEach(function (k) { if (Array.isArray(m.lists[k])) renderList(k, m.lists[k]); });
      }
      applyLayout(m.layout && typeof m.layout === 'object' ? m.layout : defaultLayout);
    }
    function collect() {
      var t = {};
      entries.forEach(function (e) {
        if (e.kind === 'bi') { var v = rd(e.el); if (v.en !== e.orig.en || v.bn !== e.orig.bn) t[e.key] = v; }
        else { var p = plainText(e.el); if (p !== e.orig) t[e.key] = p; }
      });
      var lists = {};
      Object.keys(LISTS).forEach(function (k) {
        var b = box(k); if (!b) return;
        lists[k] = $$(LISTS[k].item, b).map(LISTS[k].read);
      });
      var gallery = deck ? $$('.card-item img', deck).map(function (i) {
        var s = i.getAttribute('src'), k = origSrcs.indexOf(s); return k >= 0 ? 'orig:' + k : s;
      }) : [];
      var ps = profileImg ? profileImg.getAttribute('src') : null;
      var out = { v: 2, t: t, lists: lists, gallery: gallery, links: collectLinks(), site: window.ZarSite ? ZarSite.cfg : {}, layout: layoutState(), custom: customDefs() };
      if (ps && ps !== origProfile) out.profile = ps;
      return out;
    }

    // ---------- UI ----------
    function toast(msg) {
      var d = document.createElement('div'); d.className = 'owner-toast'; d.textContent = msg;
      document.body.appendChild(d); setTimeout(function () { d.remove(); }, 3000);
    }
    var probe = document.createElement('div'); probe.contentEditable = 'plaintext-only';
    var EDIT_MODE = probe.contentEditable === 'plaintext-only' ? 'plaintext-only' : 'true';
    function editables() {
      var a = entries.map(function (e) { return e.el; });
      $$('[data-list] [data-en][data-bn]:not(.nx), [data-list] .proj-tags span, [data-list] .info-row .value:not([data-en]), [data-custom] [data-en][data-bn]:not(.nx)', root).forEach(function (x) { if (a.indexOf(x) < 0) a.push(x); });
      return a;
    }
    function decorateLists() {
      Object.keys(LISTS).forEach(function (k) {
        var b = box(k); if (!b) return;
        $$(LISTS[k].item, b).forEach(function (it) {
          if ($('.owner-del', it)) return;
          var x = document.createElement('button'); x.type = 'button'; x.className = 'owner-ui owner-del'; x.textContent = '×'; x.setAttribute('aria-label', 'মুছুন');
          x.addEventListener('click', function (ev) {
            ev.stopPropagation();
            if (confirm('এই আইটেমটি মুছে ফেলবেন?')) { if (k === 'projects' && !it._blob) projRemoveServerImg(it); it.remove(); }
          });
          it.appendChild(x);
        });
        if (!b.nextElementSibling || !b.nextElementSibling.classList.contains('owner-add')) {
          var add = document.createElement('button'); add.type = 'button'; add.className = 'owner-ui owner-add';
          add.textContent = '＋ নতুন যোগ করুন';
          add.addEventListener('click', function () {
            var node = LISTS[k].make(LISTS[k].blank()); node.setAttribute('data-new', '1');
            $$('[data-en][data-bn]', node).forEach(function (n) { n.setAttribute('data-new', '1'); });
            b.appendChild(node); decorateLists(); decorateProjects(); decorateCerts(); markEditable();
            var first = $('[data-en][data-bn]', node); if (first) { first.focus(); }
          });
          b.insertAdjacentElement('afterend', add);
        }
      });
    }
    function redecorate() {
      markEditable(); decorateLists(); decorateProjects(); decorateCerts(); decorateGallery(); decorateProfile(); refreshSecUI();
      if (gridEl && !$('[data-addsec]')) {
        var ab = document.createElement('button'); ab.type = 'button'; ab.className = 'owner-ui owner-add'; ab.setAttribute('data-addsec', '1'); ab.textContent = '＋ নতুন সেকশন যোগ করুন';
        ab.addEventListener('click', addSecChooser); gridEl.insertAdjacentElement('afterend', ab);
      }
    }
    function openPanel() {
      if (window.ZarAdmin) { ZarAdmin.open(); return; }
      var sc = document.createElement('script'); sc.src = 'admin.js?v=1';
      sc.onload = function () { window.ZarAdmin.open(); };
      sc.onerror = function () { toast('সেটিংস প্যানেল লোড হয়নি — ইন্টারনেট দেখুন'); };
      document.head.appendChild(sc);
    }
    function markEditable() {
      editables().forEach(function (el) { el.setAttribute('contenteditable', EDIT_MODE); el.setAttribute('spellcheck', 'false'); });
    }
    function enterEdit(pw) {
      if (editing) return;
      editing = true; ownerPw = pw;
      document.body.classList.add('owner-edit');
      redecorate();
      bar = D('owner-bar owner-ui');
      var lbl = document.createElement('span'); lbl.textContent = '✏️ এডিট মোড';
      var sv = document.createElement('button'); sv.type = 'button'; sv.className = 'ob-save'; sv.textContent = 'সেভ করুন';
      var cn = document.createElement('button'); cn.type = 'button'; cn.className = 'ob-cancel'; cn.textContent = 'বাতিল';
      var st = document.createElement('button'); st.type = 'button'; st.className = 'ob-save'; st.textContent = '⚙️ সেটিংস';
      st.addEventListener('click', openPanel);
      sv.addEventListener('click', save);
      cn.addEventListener('click', function () {
        if (!confirm('সেভ না করা পরিবর্তন বাদ যাবে। বের হবেন?')) return;
        try { fetch('/api/auth', { method: 'DELETE', headers: { 'authorization': 'Bearer ' + ownerPw }, keepalive: true }).catch(function () {}); } catch (_) {}
        setTimeout(function () { location.reload(); }, 150);
      });
      bar.appendChild(lbl); bar.appendChild(st); bar.appendChild(sv); bar.appendChild(cn);
      document.body.appendChild(bar);
      toast('এডিট মোড চালু — লেখায় ট্যাপ করে বদলান, 🔗 চিহ্নিত বাটনে ট্যাপ করে লিংক বসান');
    }
    function exitEdit() {
      if (ownerPw) { try { fetch('/api/auth', { method: 'DELETE', headers: { 'authorization': 'Bearer ' + ownerPw }, keepalive: true }).catch(function () {}); } catch (_) {} }
      editing = false; ownerPw = '';
      document.body.classList.remove('owner-edit');
      $$('[contenteditable]').forEach(function (el) { el.removeAttribute('contenteditable'); el.removeAttribute('spellcheck'); });
      $$('.owner-ui').forEach(function (el) { el.remove(); });
      bar = null;
      if (window.ZarSite) { ZarSite.previewing = false; ZarSite.pending.music = null; ZarSite.pending.oldMusic = []; ZarSite.applyMusic(); }
      if (window.ZarAdmin && ZarAdmin.close) ZarAdmin.close();
      updateCols();
    }
    var MIME = { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', oga: 'audio/ogg', wav: 'audio/wav', webm: 'audio/webm', flac: 'audio/flac', mp4: 'audio/mp4' };
    async function uploadMusic() {
      var P = window.ZarSite && ZarSite.pending, f = P && P.music;
      if (!f || typeof f !== 'object' || !f.size) return 'ok';
      var ext = (f.name.split('.').pop() || '').toLowerCase();
      var ct = /^audio\//.test(f.type || '') ? f.type : (MIME[ext] || 'audio/mpeg');
      toast('গান আপলোড হচ্ছে… একটু অপেক্ষা করুন');
      try {
        var r = await fetch('/api/music', { method: 'POST', headers: { 'content-type': ct, 'authorization': 'Bearer ' + ownerPw, 'x-file-name': encodeURIComponent(f.name) }, body: f });
        if (r.status === 401) return 'auth';
        if (!r.ok) return 'fail';
        var d = await r.json(); if (!d || !d.id) return 'fail';
        ZarSite.cfg.music.src = 'custom'; ZarSite.cfg.music.id = d.id; ZarSite.cfg.music.name = ZarSite.cfg.music.name || f.name;
        P.music = null; ZarSite.previewing = false;
        return 'ok';
      } catch (_) { return 'fail'; }
    }
    function cacheSet(m) { try { localStorage.setItem('zar_cache_v2', JSON.stringify(m)); } catch (_) { try { localStorage.removeItem('zar_cache_v2'); } catch (__) {} } }
    async function save() {
      var sb = $('.ob-save');
      if (sb) { sb.disabled = true; sb.textContent = 'সেভ হচ্ছে…'; }
      var undo = function () { if (sb) { sb.disabled = false; sb.textContent = 'সেভ করুন'; } };
      var pr;
      try { pr = await resolvePhotos(); } catch (_) { toast('ছবি প্রসেস করা যায়নি'); undo(); return; }
      if (pr && pr.auth === false) { toast('সেশনের মেয়াদ শেষ (৪ ঘণ্টা) — সেভ হয়নি। এডিট মোড থেকে বেরিয়ে আবার লগইন করুন'); undo(); return; }
      var mu = await uploadMusic();
      if (mu === 'auth') { toast('সেশনের মেয়াদ শেষ (৪ ঘণ্টা) — সেভ হয়নি। এডিট মোড থেকে বেরিয়ে আবার লগইন করুন'); undo(); return; }
      if (mu === 'fail') { toast('গান আপলোড হয়নি (সার্ভার/সাইজ ২০MB এর বেশি?) — সেভ হয়নি'); undo(); return; }
      var m = collect();
      try {
        var r = await fetch('/api/content', { method: 'POST', headers: { 'content-type': 'application/json', 'authorization': 'Bearer ' + ownerPw }, body: JSON.stringify(m) });
        if (r.status === 401) { toast('সেশনের মেয়াদ শেষ (৪ ঘণ্টা) — সেভ হয়নি। এডিট মোড থেকে বেরিয়ে আবার লগইন করুন'); undo(); return; }
        if (!r.ok) throw new Error('save failed');
        try { localStorage.removeItem(LS_KEY); } catch (_) {}
        // সার্ভারে সেভ হলে মুছে ফেলা ছবিগুলোও সার্ভার থেকে সরানো হবে
        for (var i = 0; i < removedPhotos.length; i++) {
          try { await fetch(removedPhotos[i], { method: 'DELETE', headers: { 'authorization': 'Bearer ' + ownerPw } }); } catch (_) {}
        }
        removedPhotos = [];
        if (window.ZarSite) {
          var om = ZarSite.pending.oldMusic.filter(function (id) { return id && id !== ZarSite.cfg.music.id; });
          for (var j = 0; j < om.length; j++) { try { await fetch('/api/music?id=' + om[j], { method: 'DELETE', headers: { 'authorization': 'Bearer ' + ownerPw } }); } catch (_) {} }
          ZarSite.pending.oldMusic = [];
        }
        cacheSet(m);
        toast('সেভ হয়েছে ✅ এখন সবাই নতুন কনটেন্ট দেখবে');
      } catch (_) {
        try { localStorage.setItem(LS_KEY, JSON.stringify(m)); toast('সার্ভার পাওয়া যায়নি — শুধু এই ব্রাউজারে সেভ হয়েছে'); }
        catch (__) { toast('জায়গা ভরে গেছে — সেভ করা যায়নি (ছবি কমান)'); undo(); return; }
      }
      exitEdit(); layout();
    }

    // টাইপ করলে ডেটা অ্যাট্রিবিউটে সিঙ্ক
    document.addEventListener('input', function (e) {
      if (!editing) return;
      var el = e.target; if (!el || !el.getAttribute || !el.hasAttribute('contenteditable')) return;
      var txt = (el.innerText || '').replace(/\s*\n\s*/g, ' ').replace(/\s+$/, '').replace(/^\s{21,}/, '                    ');
      if (el.hasAttribute('data-en') && el.hasAttribute('data-bn')) {
        if (el.getAttribute('data-new') === '1') { el.setAttribute('data-en', txt); el.setAttribute('data-bn', txt); }
        else el.setAttribute('data-' + curLang(), txt);
      }
      syncCopy(el);
    });
    document.addEventListener('keydown', function (e) {
      if (editing && e.key === 'Enter' && e.target && e.target.hasAttribute && e.target.hasAttribute('contenteditable')) { e.preventDefault(); }
    });
    document.addEventListener('paste', function (e) {
      if (!editing || !e.target || !e.target.hasAttribute || !e.target.hasAttribute('contenteditable')) return;
      e.preventDefault();
      var t = (e.clipboardData || window.clipboardData).getData('text/plain').replace(/\s*\n\s*/g, ' ');
      document.execCommand('insertText', false, t);
    });
    // এডিট মোডে কপি/ক্লিক হ্যান্ডলার বন্ধ
    document.addEventListener('click', function (e) {
      if (!editing) return;
      if (e.target.closest('.owner-ui,.owner-ov')) return;
      var ic = e.target.closest('i.fas, i.fab');
      if (ic && ic.closest('.section-title, .info-row, .skill-badge, .proj-ico, .cert-ico, .sub, .pill, .mobile-bank-pills, .bank-card') && !ic.closest('.header-actions-wow,.top-controls,.extra-fab-stack,.quick-nav-bar')) {
        e.preventDefault(); e.stopPropagation();
        var old = iconOf(ic);
        pickIcon(old, function (c) { ic.classList.remove(old); ic.classList.add(c); toast('আইকন বদলেছে — "সেভ করুন" চাপুন'); });
        return;
      }
      var lk = e.target.closest('[data-link]');
      if (lk) { e.preventDefault(); e.stopPropagation(); editLink(lk.getAttribute('data-link')); return; }
      if (e.target.closest('.proj-thumb, .proj-visit')) { e.preventDefault(); return; }
      if (e.target.closest('[data-copy],.info-row,.pill')) e.stopPropagation();
    }, true);

    // পাসওয়ার্ড মোডাল — পাসওয়ার্ড শুধু একবার সার্ভারে যায়; বদলে ৪ ঘণ্টার সই-করা টোকেন পাওয়া যায় (মেমরিতেই থাকে, কোথাও সেভ হয় না)
    async function verifyPw(pw, code) {
      try {
        var r = await fetch('/api/auth', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: pw, code: code || undefined }), cache: 'no-store' });
        if (r.status === 200) { var d = await r.json(); if (d && d.token) return { s: 'ok', token: d.token }; return { s: 'error' }; }
        if (r.status === 401) { var e = await r.json().catch(function () { return {}; }); return { s: e && e.need2fa ? 'need2fa' : 'bad' }; }
        if (r.status === 429) return { s: 'blocked' };
        if (r.status === 503) return { s: 'unconfigured' };
      } catch (_) {}
      return { s: 'error' };
    }
    // লুকানো প্রবেশ: টানা ৫ বার ক্লিক (প্রতি ক্লিকের মাঝে ১.৫ সেকেন্ডের বেশি বিরতি হলে গোনা আবার শুরু) — একবার ক্লিকে কিছুই হয় না
    var tapCount = 0, tapTime = 0;
    ownerBtn.addEventListener('click', function () {
      if (editing) { toast('এডিট মোড আগে থেকেই চালু আছে'); return; }
      var now = Date.now(); tapCount = (now - tapTime <= 1500) ? tapCount + 1 : 1; tapTime = now;
      if (tapCount < 5) return;
      tapCount = 0;
      var ov = D('owner-ov owner-ui'), bx = D('owner-box');
      var h = document.createElement('h3'); h.textContent = '🔐 Owner লগইন';
      var inp = document.createElement('input'); inp.type = 'password'; inp.placeholder = 'পাসওয়ার্ড দিন'; inp.autocomplete = 'off';
      var er = D('owner-err'); var ac = D('owner-actions');
      var no = document.createElement('button'); no.type = 'button'; no.className = 'oa-no'; no.textContent = 'বাতিল';
      var ok = document.createElement('button'); ok.type = 'button'; ok.className = 'oa-ok'; ok.textContent = 'প্রবেশ';
      ac.appendChild(no); ac.appendChild(ok);
      bx.appendChild(h); bx.appendChild(inp); bx.appendChild(er); bx.appendChild(ac); ov.appendChild(bx);
      document.body.appendChild(ov); inp.focus();
      var close = function () { ov.remove(); };
      var codeInp = null, savedPw = '';
      async function submit() {
        var pw = codeInp ? savedPw : inp.value;
        try {
          if (!(window.crypto && crypto.subtle)) { er.textContent = 'নিরাপদ (HTTPS) সংযোগ প্রয়োজন'; return; }
          var v = await verifyPw(pw, codeInp ? codeInp.value : '');
          if (v.s === 'need2fa') {
            savedPw = pw; inp.value = ''; inp.style.display = 'none';
            codeInp = document.createElement('input'); codeInp.type = 'text'; codeInp.inputMode = 'numeric'; codeInp.maxLength = 7; codeInp.autocomplete = 'one-time-code'; codeInp.placeholder = 'Authenticator-এর ৬ সংখ্যার কোড';
            codeInp.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); else if (e.key === 'Escape') close(); });
            bx.insertBefore(codeInp, er); codeInp.focus(); er.textContent = '২-ধাপ যাচাই: অ্যাপের কোডটি দিন';
            return;
          }
          inp.value = ''; if (codeInp) codeInp.value = ''; savedPw = ''; pw = '';
          if (v.s === 'ok') { close(); enterEdit(v.token); }
          else if (v.s === 'blocked') { er.textContent = 'অনেকবার ভুল দেওয়া হয়েছে — ১৫ মিনিট পরে চেষ্টা করুন'; }
          else if (v.s === 'unconfigured') { er.textContent = 'সার্ভারে OWNER_PASSWORD সেট করা নেই (README দেখুন)'; }
          else if (v.s === 'error') { er.textContent = 'সার্ভারে সংযোগ করা যায়নি — ইন্টারনেট/KV সেটআপ দেখুন'; }
          else { er.textContent = 'পাসওয়ার্ড বা কোড ভুল — আবার চেষ্টা করুন'; if (codeInp) { codeInp.remove(); codeInp = null; } inp.style.display = ''; inp.focus(); }
        } catch (_) { er.textContent = 'যাচাই করা যায়নি'; }
      }
      ok.addEventListener('click', submit); no.addEventListener('click', close);
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); else if (e.key === 'Escape') close(); });
      ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    });

    // ---------- অ্যাডমিন প্যানেলের জন্য API ----------
    window.ZarOwner = {
      pw: function () { return ownerPw; }, setPw: function (p) { ownerPw = p; },
      toast: toast, $: $, $$: $$, D: D, ICON: ICON, pickIcon: pickIcon, iconNames: iconNames,
      sections: sectionsInfo, moveSec: moveSec, moveCol: moveCol, toggleHide: toggleHide, deleteSec: deleteSec, addCustom: addCustom, kinds: CX_KINDS,
      collect: collect, curLang: curLang, editing: function () { return editing; }, editLink: editLink, linkKeys: LINK_KEYS, linkOrig: linkOrig,
      importData: function (m) { applyContent(m); if (editing) redecorate(); },
      cacheSet: cacheSet
    };

    // সেভ করা কনটেন্ট লোড: আগে ক্যাশ (ঝলক ছাড়া), তারপর সার্ভার; সার্ভার না পেলে এই ব্রাউজারের কপি
    (async function () {
      var cached = window.__zarCache, cstr = null;
      if (cached && typeof cached === 'object') { try { cstr = JSON.stringify(cached); } catch (_) {} applyContent(cached); }
      else if (window.ZarSite) ZarSite.applyDom();
      var m = null, ok = false;
      try {
        var r = await fetch('/api/content', { cache: 'no-store' });
        if (r.ok) { ok = true; var d = await r.json(); if (d && typeof d === 'object') m = d; }
      } catch (_) {}
      if (editing) return;
      if (m) {
        var str = JSON.stringify(m);
        if (str !== cstr) applyContent(m);
        cacheSet(m);
        return;
      }
      if (ok && cstr) { try { localStorage.removeItem('zar_cache_v2'); } catch (_) {} applyContent({}); return; }
      if (!cstr) { try { var s2 = localStorage.getItem(LS_KEY); if (s2) applyContent(JSON.parse(s2)); } catch (_) {} }
    })();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
