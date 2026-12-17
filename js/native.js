/* নেটিভ-অ্যাপ আচরণ: জুম লক, ডিফল্ট ব্রাউজার মেনু/সিলেকশন/ড্র্যাগ বন্ধ, স্ক্রিন সবসময় চালু (Wake Lock) */
(function () {
  var passive = { passive: false };
  var editable = 'input, textarea, select, [contenteditable]';

  // ---- জুম লক: পিঞ্চ, ডাবল-ট্যাপ, Ctrl+স্ক্রল, Ctrl +/-/0 ----
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (e) {
    document.addEventListener(e, function (ev) { ev.preventDefault(); }, passive);
  });
  document.addEventListener('touchmove', function (ev) { if (ev.touches && ev.touches.length > 1) ev.preventDefault(); }, passive);
  window.addEventListener('wheel', function (ev) { if (ev.ctrlKey) ev.preventDefault(); }, passive);
  window.addEventListener('keydown', function (ev) {
    if ((ev.ctrlKey || ev.metaKey) && ['+', '=', '-', '_', '0', 'Add', 'Subtract'].indexOf(ev.key) > -1) ev.preventDefault();
  });

  // ---- ব্রাউজারের রাইট-ক্লিক / লং-প্রেস মেনু ও ছবি টানাটানি বন্ধ (লেখার ঘর বাদে) ----
  document.addEventListener('contextmenu', function (ev) {
    if (!(ev.target.closest && ev.target.closest(editable))) ev.preventDefault();
  });
  document.addEventListener('dragstart', function (ev) { ev.preventDefault(); });

  // ---- পোর্ট্রেটে লক (ইনস্টল করা অ্যাপে কাজ করে; অন্যত্র নিঃশব্দে বাদ) ----
  try { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('portrait').catch(function () {}); } catch (_) {}

  // ---- স্ক্রিন সবসময় চালু: Screen Wake Lock ----
  var lock = null;
  function keepAwake() {
    if (!('wakeLock' in navigator) || lock || document.visibilityState !== 'visible') return;
    navigator.wakeLock.request('screen').then(function (l) {
      lock = l;
      l.addEventListener('release', function () { lock = null; });
    }).catch(function () {});
  }
  keepAwake();
  document.addEventListener('visibilitychange', keepAwake);
  window.addEventListener('pageshow', keepAwake);
  // কিছু ব্রাউজার (যেমন Safari) ইউজারের স্পর্শ ছাড়া অনুমতি দেয় না — প্রথম স্পর্শ/কী-তে আবার চেষ্টা
  ['pointerdown', 'touchend', 'keydown'].forEach(function (e) { document.addEventListener(e, keepAwake, { passive: true }); });
})();
