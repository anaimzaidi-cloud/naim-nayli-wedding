// Shared helpers for all guest-facing pages (needs config.js; QR needs assets/vendor/qrcode.js).
(function () {
  const C = window.WEDDING;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const params = new URLSearchParams(location.search);

  // ---------- Malaysian phone (+60) ----------
  // Digits after +60, e.g. "0123456789" / "+60123456789" / "12-345 6789" -> "123456789"
  const myDigits = (v) => String(v || '').replace(/\D/g, '').replace(/^(60|0)+/, '').slice(0, 10);
  function formatMY(v) {
    const d = myDigits(v);
    if (!d) return '';
    // Mobile: 1X-XXX XXXX, or 11-XXXX XXXX. Landline: area code (1 digit, 2 for 8X Sabah/Sarawak) - XXX XXXX
    const head = d[0] === '1' || d[0] === '8' ? 2 : 1;
    const mid = d.startsWith('11') ? 4 : 3;
    const a = d.slice(0, head), b = d.slice(head, head + mid), c = d.slice(head + mid, head + mid + 4);
    return a + (b ? '-' + b : '') + (c ? ' ' + c : '');
  }
  function attachPhone(el) {
    el.addEventListener('input', () => {
      // Keep the caret after the same number of digits it was after before formatting
      const digitsBefore = myDigits(el.value.slice(0, el.selectionStart)).length;
      el.value = formatMY(el.value);
      let pos = 0, seen = 0;
      while (pos < el.value.length && seen < digitsBefore) { if (/\d/.test(el.value[pos])) seen++; pos++; }
      el.setSelectionRange(pos, pos);
    });
  }
  const phoneValue = (el) => '0' + myDigits(el.value);

  // ---------- QR ----------
  function qrSvg(text, cell = 6) {
    const qr = window.qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    return qr.createSvgTag({ cellSize: cell, margin: 2, scalable: true });
  }

  // ---------- Identity ----------
  function deviceId() {
    let id = localStorage.getItem('wedding_device_id');
    if (!id) { id = 'd' + Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem('wedding_device_id', id); }
    return id;
  }
  const myRsvp = () => JSON.parse(localStorage.getItem('wedding_my_rsvp') || 'null');
  const saveMyRsvp = (m) => localStorage.setItem('wedding_my_rsvp', JSON.stringify(m));
  const siteBase = () => new URL('./', location.href).href;
  const guestUrl = (id) => siteBase() + 'guest.html?id=' + encodeURIComponent(id);

  // ---------- Language ----------
  let lang = localStorage.getItem('wedding_lang') || (params.get('lang') === 'en' ? 'en' : 'ms');
  let dict = { ms: {}, en: {} };
  const listeners = [];
  const t = (k, vars = {}) => String(dict[lang][k] ?? dict.ms[k] ?? k).replace(/\{(\w+)\}/g, (_, v) => vars[v] ?? '');
  const L = (obj) => (obj && (obj[lang] || obj.ms)) || '';
  function applyLang(silent) {
    document.documentElement.lang = lang;
    $$('[data-i18n]').forEach((el) => { if (dict[lang][el.dataset.i18n] != null || dict.ms[el.dataset.i18n] != null) el.textContent = t(el.dataset.i18n); });
    $$('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
    $$('.lang-switch button').forEach((b) => b.classList.toggle('active', b.dataset.lang === lang));
    if (!silent) listeners.forEach((fn) => fn());
  }
  // onChange runs when the guest switches language (not on the initial apply)
  function initLang(d, onChange) {
    dict = d;
    if (onChange) listeners.push(onChange);
    $$('.lang-switch button').forEach((b) => b.addEventListener('click', () => {
      lang = b.dataset.lang; localStorage.setItem('wedding_lang', lang); applyLang();
    }));
    applyLang(true);
  }

  // Theme class (same rule as index.html)
  document.documentElement.classList.add('theme-' + (params.get('theme') || C.theme || 'classic'));

  // Event-hub content: the version saved from the dashboard, else the defaults in config.js
  const defaultContent = () => JSON.parse(JSON.stringify({ programme: C.programme, ...C.content }));
  async function loadContent() {
    const def = defaultContent();
    try {
      const res = await window.API.content();
      if (res.ok && res.content) return { ...def, ...res.content };
    } catch (e) { console.error(e); }
    return def;
  }

  const couple = (host) => (host === 'bride' ? [C.bride, C.groom] : [C.groom, C.bride]);

  window.Common = {
    $, $$, esc, params, myDigits, formatMY, attachPhone, phoneValue, qrSvg, deviceId, myRsvp, saveMyRsvp, siteBase, guestUrl,
    t, L, initLang, applyLang, couple, loadContent, defaultContent, get lang() { return lang; }
  };
})();
