(function () {
  const C = window.WEDDING;
  const { $, esc } = Common;
  const TOKEN_LS = 'wedding_usher_token';
  const QUEUE_LS = 'wedding_gift_queue'; // gift taps not yet sent to the server (survives refresh / no signal)
  let rsvps = [];
  let gifts = { stock: 0, given: 0, remaining: 0 };

  if (API.DEMO) $('#demoBanner').hidden = false;
  const truthy = (v) => v === true || v === 'TRUE' || v === 'true';
  const slotShort = (id) => (C.slots.find((s) => s.id === id) || {}).start || '';
  const toast = (m) => { const el = $('#toast'); el.textContent = m; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (el.hidden = true), 2200); };
  const waNum = (p) => { const d = String(p || '').replace(/\D/g, ''); return d.startsWith('0') ? '6' + d : d; };
  const waLink = (g) => `https://wa.me/${waNum(g.phone)}?text=${encodeURIComponent(
    `Assalamualaikum ${g.name}, terima kasih kerana hadir ke Majlis Walimatul Urus ${C.groom.short} & ${C.bride.short}.\n\n` +
    `Pautan untuk kongsi gambar dan ucapan:\n${Common.guestUrl(g.id)}`)}`;

  // ---------- Device pairing & data ----------
  const showPair = () => { $('#app').hidden = true; $('#login').hidden = false; };
  async function load(silent) {
    try {
      const res = await API.usher('usherData');
      if (!res.ok) {
        if (res.error === 'UNAUTHORIZED') { localStorage.removeItem(TOKEN_LS); showPair(); } // revoked from the dashboard
        return false;
      }
      rsvps = res.rsvps.map((r) => ({ ...r, checkedIn: truthy(r.checkedIn), walkIn: truthy(r.walkIn) }));
      if (res.gifts) gifts = res.gifts;
      $('#login').hidden = true; $('#app').hidden = false;
      $('#usherName').textContent = localStorage.getItem('wedding_usher_name') || '';
      renderGifts(); renderResults();
      return true;
    } catch (e) { console.error(e); if (!silent) toast('Tiada sambungan internet'); return false; }
  }
  const pairParam = Common.params.get('pair');
  if (pairParam) $('#pairCode').value = pairParam.replace(/\D/g, '').slice(0, 6);
  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('#loginErr');
    err.hidden = true;
    const res = await API.call('usherPair', { code: $('#pairCode').value.trim(), name: $('#devName').value.trim(), deviceId: Common.deviceId() });
    if (!res.ok) { err.textContent = res.error === 'CODE_EXPIRED' ? 'Kod telah tamat tempoh. Minta kod baharu.' : 'Kod tidak sah.'; err.hidden = false; return; }
    localStorage.setItem(TOKEN_LS, res.token);
    localStorage.setItem('wedding_usher_name', res.name);
    history.replaceState(null, '', location.pathname + (API.DEMO ? '?demo' : ''));
    load();
  });
  $('#logout').onclick = (e) => {
    e.preventDefault();
    if (queue().length && !confirm('Masih ada rekod cenderahati belum dihantar. Teruskan?')) return;
    if (!confirm('Nyahdaftar peranti ini sebagai petugas?')) return;
    localStorage.removeItem(TOKEN_LS); localStorage.removeItem('wedding_usher_name'); location.reload();
  };

  // ---------- Tabs ----------
  document.querySelectorAll('.k-tabs button').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('.k-tabs button').forEach((x) => x.classList.toggle('active', x === b));
    document.querySelectorAll('[data-panel]').forEach((p) => (p.hidden = p.dataset.panel !== b.dataset.tab));
    if (b.dataset.tab === 'search') $('#q').focus();
  }));

  // ---------- Door gift pad (offline-first) ----------
  const queue = () => JSON.parse(localStorage.getItem(QUEUE_LS) || '[]');
  const setQueue = (q) => localStorage.setItem(QUEUE_LS, JSON.stringify(q));
  const pendingSum = () => queue().reduce((a, e) => a + e.count, 0);
  const eventId = () => 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  let lastEvent = null, syncing = false;

  function renderGifts() {
    const given = gifts.given + pendingSum();
    $('#giftGiven').textContent = given;
    $('#giftLeft').textContent = gifts.stock - given;
    $('#stats').textContent = `${given} orang telah masuk`;
    $('#giftLeft').parentElement.classList.toggle('low', gifts.stock - given <= Math.max(20, gifts.stock * 0.05));
    const n = queue().length;
    $('#syncState').textContent = n ? `● ${n} rekod belum dihantar (akan dihantar automatik bila ada internet)` : '✓ Semua rekod dihantar';
    $('#syncState').classList.toggle('pending', !!n);
  }

  function logGift(count) {
    const e = { id: eventId(), ts: new Date().toISOString(), count };
    setQueue([...queue(), e]);
    if (count > 0) lastEvent = e;
    if (navigator.vibrate) navigator.vibrate(30);
    renderGifts();
    showLast();
    sync();
  }

  function showLast() {
    const el = $('#giftLast');
    if (!lastEvent) { el.hidden = true; return; }
    el.hidden = false;
    el.innerHTML = `<span>✓ +${lastEvent.count} cenderahati</span><button type="button" class="btn-link" id="undoGift">Batal</button>`;
    clearTimeout(showLast.t);
    showLast.t = setTimeout(() => { lastEvent = null; el.hidden = true; }, 8000);
  }

  async function sync() {
    if (syncing || !queue().length) return;
    syncing = true;
    try {
      const batch = queue();
      const res = await API.usher('giftLog', { events: batch });
      if (res.ok) {
        const sent = new Set(batch.map((e) => e.id));
        setQueue(queue().filter((e) => !sent.has(e.id)));
        gifts = res.gifts;
      } else if (res.error === 'UNAUTHORIZED') { localStorage.removeItem(TOKEN_LS); showPair(); }
    } catch (e) { /* offline: keep queue, retry later */ }
    syncing = false;
    renderGifts();
  }

  $('#giftPad').addEventListener('click', (e) => {
    const b = e.target.closest('[data-n]');
    if (b) logGift(Number(b.dataset.n));
  });
  $('[data-panel="gift"]').addEventListener('click', (e) => {
    const m = e.target.closest('[data-more]');
    if (m) $('#giftMore').value = Math.min(50, Math.max(9, Number($('#giftMore').value) + Number(m.dataset.more)));
    if (e.target.id === 'giftMoreBtn') logGift(Number($('#giftMore').value));
    if (e.target.id === 'undoGift' && lastEvent) {
      logGift(-lastEvent.count);
      lastEvent = null; $('#giftLast').hidden = true;
      toast('Dibatalkan');
    }
  });
  window.addEventListener('online', sync);
  setInterval(sync, 5000);

  // ---------- Search (backup: guest asks "am I registered?" / wants album link) ----------
  function renderResults() {
    const q = $('#q').value.trim().toLowerCase();
    const digits = q.replace(/\D/g, '').replace(/^60/, '0');
    if (q.length < 2) { $('#results').innerHTML = '<p class="muted small">Taip sekurang-kurangnya 2 huruf / nombor.</p>'; return; }
    const list = rsvps.filter((r) => r.attending === 'yes' || r.checkedIn || r.reconfirm === 'no')
      .filter((r) => r.name.toLowerCase().includes(q) || (digits.length >= 3 && String(r.phone).includes(digits)))
      .sort((a, b) => Number(a.checkedIn) - Number(b.checkedIn) || a.name.localeCompare(b.name))
      .slice(0, 15);
    $('#results').innerHTML = list.map(card).join('') ||
      '<p class="muted">Tiada rekod. Tidak mengapa — beri cenderahati seperti biasa. Guna <b>+ Baru</b> hanya jika tetamu mahu pautan album.</p>';
  }
  function card(r) {
    const pax = r.checkedIn ? Number(r.arrivedPax) || r.pax : r.pax;
    return `<div class="k-card ${r.checkedIn ? 'done' : ''}">
      <div class="k-info">
        <b>${esc(r.name)}</b>
        <small>${esc(r.phone || '—')}${r.slot ? ' · ' + slotShort(r.slot) : ''} · ${pax} orang${r.walkIn ? ' · walk-in' : ''}${r.reconfirm === 'no' ? ' · batal' : ''}</small>
      </div>
      <div class="k-actions">
        ${r.checkedIn ? '<span class="k-pax">✓ Hadir</span>' : `<button class="btn btn-primary btn-sm" data-in="${esc(r.id)}">Hadir</button>`}
        ${r.phone ? `<a class="k-wa" href="${esc(waLink(r))}" target="_blank" rel="noopener" title="Hantar pautan album melalui WhatsApp">WA</a>` : ''}
      </div>
    </div>`;
  }
  $('#q').addEventListener('input', renderResults);
  $('#results').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-in]');
    if (!btn) return;
    btn.disabled = true;
    const r = rsvps.find((x) => x.id === btn.dataset.in);
    const res = await API.usher('checkin', { id: r.id, value: true, pax: r.pax });
    if (!res.ok) { btn.disabled = false; return toast('Gagal — cuba lagi'); }
    Object.assign(r, res.guest);
    toast(`✓ ${r.name} hadir`);
    renderResults();
  });

  // ---------- New guest (optional: only if they want the album link) ----------
  const W = $('#walkForm').elements;
  Common.attachPhone(W.phone);
  $('#walkForm').addEventListener('click', (e) => {
    const s = e.target.closest('[data-step]');
    if (s) W.pax.value = Math.min(C.maxPax, Math.max(1, Number(W.pax.value) + Number(s.dataset.step)));
  });
  $('#walkForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('#walkErr');
    const phone = W.phone.value.trim() ? Common.phoneValue(W.phone) : '';
    if (!W.name.value.trim() || (phone && phone.length < 9)) { err.textContent = 'Isi nama (dan nombor telefon yang sah jika ada).'; err.hidden = false; return; }
    err.hidden = true;
    const btn = $('#walkForm button[type=submit]'); btn.disabled = true;
    try {
      const res = await API.usher('adminWalkin', { name: W.name.value.trim(), phone, side: W.side.value, pax: Number(W.pax.value) });
      if (!res.ok) { err.textContent = 'Gagal — cuba lagi.'; err.hidden = false; return; }
      const g = { ...res.guest, phone };
      const i = rsvps.findIndex((r) => r.id === g.id);
      if (i >= 0) Object.assign(rsvps[i], g); else rsvps.push({ ...g, attending: 'yes' });
      $('#walkForm').hidden = true;
      $('#walkDone').hidden = false;
      $('#walkDone').innerHTML = `
        <div class="success">
          <div class="tick"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-16"/></svg></div>
          <h2 class="section-title">${esc(g.name)}</h2>
          <p>${res.existing ? 'Rekod RSVP dijumpai — ' : ''}Direkod hadir · <b>${g.arrivedPax || g.pax} orang</b></p>
        </div>
        ${phone ? `<a class="btn btn-primary btn-block btn-big" href="${esc(waLink(g))}" target="_blank" rel="noopener">Hantar Pautan Album (WhatsApp)</a>` : ''}
        <button class="btn btn-outline btn-block btn-big" id="nextWalk">Selesai</button>`;
    } catch (e2) { console.error(e2); err.textContent = 'Tiada sambungan internet.'; err.hidden = false; }
    finally { btn.disabled = false; }
  });
  $('#walkDone').addEventListener('click', (e) => {
    if (e.target.id !== 'nextWalk') return;
    $('#walkForm').reset(); W.pax.value = 1;
    $('#walkDone').hidden = true; $('#walkForm').hidden = false;
  });

  // ---------- Boot ----------
  if (API.usherToken()) load(true).then(sync);
  else showPair();
  setInterval(() => { if (!$('#app').hidden && !document.hidden) load(true); }, 30000);
})();
