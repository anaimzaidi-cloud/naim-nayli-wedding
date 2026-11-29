(function () {
  const C = window.WEDDING;
  const { $, esc } = Common;
  const TOKEN_LS = 'wedding_usher_token';
  let rsvps = [];

  if (API.DEMO) $('#demoBanner').hidden = false;
  const truthy = (v) => v === true || v === 'TRUE' || v === 'true';
  const slotShort = (id) => (C.slots.find((s) => s.id === id) || {}).start || '';
  const toast = (m) => { const el = $('#toast'); el.textContent = m; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (el.hidden = true), 2200); };
  const waNum = (p) => { const d = String(p || '').replace(/\D/g, ''); return d.startsWith('0') ? '6' + d : d; };
  const waLink = (g) => `https://wa.me/${waNum(g.phone)}?text=${encodeURIComponent(
    `Assalamualaikum ${g.name}, terima kasih kerana hadir ke Majlis Walimatul Urus ${C.groom.short} & ${C.bride.short}.\n\n` +
    `Pas masuk anda & pautan untuk kongsi gambar dan ucapan:\n${Common.guestUrl(g.id)}`)}`;

  // ---------- Device pairing & data ----------
  const showPair = () => { $('#app').hidden = true; $('#login').hidden = false; };
  async function load(silent) {
    try {
      const res = await API.usher('usherData');
      if (!res.ok) {
        if (res.error === 'UNAUTHORIZED') { localStorage.removeItem(TOKEN_LS); showPair(); } // revoked from the dashboard
        return false;
      }
      rsvps = res.rsvps.map((r) => ({ ...r, checkedIn: truthy(r.checkedIn), walkIn: truthy(r.walkIn), goodies: !!r.goodies }));
      $('#login').hidden = true; $('#app').hidden = false;
      $('#usherName').textContent = localStorage.getItem('wedding_usher_name') || '';
      renderStats(); renderResults();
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
    if (!confirm('Nyahdaftar peranti ini sebagai petugas?')) return;
    localStorage.removeItem(TOKEN_LS); localStorage.removeItem('wedding_usher_name'); location.reload();
  };

  function renderStats() {
    const yes = rsvps.filter((r) => r.attending === 'yes');
    const exp = yes.reduce((a, r) => a + (Number(r.pax) || 0), 0);
    const arr = rsvps.filter((r) => r.checkedIn).reduce((a, r) => a + (Number(r.arrivedPax) || Number(r.pax) || 0), 0);
    const gifts = rsvps.filter((r) => r.goodies).length;
    $('#stats').textContent = `Hadir ${arr} / ${exp} orang · Cenderahati ${gifts}`;
  }

  // ---------- Tabs ----------
  document.querySelectorAll('.k-tabs button').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('.k-tabs button').forEach((x) => x.classList.toggle('active', x === b));
    document.querySelectorAll('[data-panel]').forEach((p) => (p.hidden = p.dataset.panel !== b.dataset.tab));
    if (b.dataset.tab === 'search') $('#q').focus();
  }));

  // ---------- Search ----------
  function renderResults() {
    const q = $('#q').value.trim().toLowerCase();
    const digits = q.replace(/\D/g, '').replace(/^60/, '0');
    if (q.length < 2) { $('#results').innerHTML = '<p class="muted small">Taip sekurang-kurangnya 2 huruf / nombor.</p>'; return; }
    const list = rsvps.filter((r) => r.attending === 'yes' || r.checkedIn || r.reconfirm === 'no')
      .filter((r) => r.name.toLowerCase().includes(q) || (digits.length >= 3 && String(r.phone).includes(digits)))
      .sort((a, b) => Number(a.checkedIn) - Number(b.checkedIn) || a.name.localeCompare(b.name))
      .slice(0, 15);
    $('#results').innerHTML = list.map(card).join('') ||
      '<p class="muted">Tiada rekod. Guna tab <b>+ Tetamu Baru</b> untuk daftar.</p>';
  }
  function card(r) {
    const pax = r.checkedIn ? Number(r.arrivedPax) || r.pax : r.pax;
    return `<div class="k-card ${r.checkedIn ? 'done' : ''}">
      <div class="k-info">
        <b>${esc(r.name)}</b>
        <small>${esc(r.phone || '—')}${r.slot ? ' · ' + slotShort(r.slot) : ''}${r.walkIn ? ' · walk-in' : ''}${r.reconfirm === 'no' ? ' · batal' : ''}</small>
      </div>
      <div class="k-actions">
        ${r.checkedIn
          ? `<span class="k-pax">✓ ${pax}</span>
             ${r.goodies ? '<span class="k-gift">✓ Cenderahati</span>' : `<button class="btn btn-outline btn-sm" data-gift="${esc(r.id)}">Cenderahati</button>`}`
          : `<div class="k-mini-step"><button data-pax="${esc(r.id)}" data-d="-1">−</button><b id="px-${esc(r.id)}">${r.pax || 1}</b><button data-pax="${esc(r.id)}" data-d="1">+</button></div>
             <button class="btn btn-primary btn-sm" data-in="${esc(r.id)}">Masuk</button>`}
        ${r.phone ? `<a class="k-wa" href="${esc(waLink(r))}" target="_blank" rel="noopener" title="Hantar pas melalui WhatsApp">WA</a>` : ''}
      </div>
    </div>`;
  }
  $('#q').addEventListener('input', renderResults);

  $('#results').addEventListener('click', async (e) => {
    const p = e.target.closest('[data-pax]');
    if (p) {
      const el = $('#px-' + p.dataset.pax);
      el.textContent = Math.min(C.maxPax, Math.max(1, Number(el.textContent) + Number(p.dataset.d)));
      return;
    }
    const inBtn = e.target.closest('[data-in]'), gift = e.target.closest('[data-gift]');
    const btn = inBtn || gift;
    if (!btn) return;
    btn.disabled = true;
    const id = btn.dataset.in || btn.dataset.gift;
    const res = inBtn
      ? await API.usher('checkin', { id, value: true, pax: Number($('#px-' + id).textContent) })
      : await API.usher('goodies', { id, value: true });
    if (!res.ok) { btn.disabled = false; return toast('Gagal — cuba lagi'); }
    Object.assign(rsvps.find((r) => r.id === id), res.guest, { goodies: res.guest.goodies });
    toast(inBtn ? `✓ ${res.guest.name} masuk` : '✓ Cenderahati direkod');
    renderStats(); renderResults();
  });

  // ---------- Walk-in ----------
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
      renderStats();
      $('#walkForm').hidden = true;
      $('#walkDone').hidden = false;
      $('#walkDone').innerHTML = `
        <div class="success">
          <div class="tick"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-16"/></svg></div>
          <h2 class="section-title">${esc(g.name)}</h2>
          <p>${res.existing ? 'Rekod RSVP dijumpai — ' : ''}Didaftar masuk · <b>${g.arrivedPax || g.pax} orang</b></p>
        </div>
        ${phone ? `<a class="btn btn-primary btn-block btn-big" href="${esc(waLink(g))}" target="_blank" rel="noopener">Hantar Pas &amp; Album (WhatsApp)</a>` : '<p class="muted small">Tiada no. telefon — tetamu boleh terus masuk.</p>'}
        <button class="btn btn-outline btn-block btn-big" data-walk-gift="${esc(g.id)}">Beri Cenderahati</button>
        <button class="btn btn-outline btn-block btn-big" id="nextWalk">Daftar Seterusnya</button>`;
    } catch (e2) { console.error(e2); err.textContent = 'Tiada sambungan internet.'; err.hidden = false; }
    finally { btn.disabled = false; }
  });
  $('#walkDone').addEventListener('click', async (e) => {
    if (e.target.id === 'nextWalk') {
      $('#walkForm').reset(); W.pax.value = 1;
      $('#walkDone').hidden = true; $('#walkForm').hidden = false; W.name.focus();
    }
    const g = e.target.closest('[data-walk-gift]');
    if (g) {
      g.disabled = true;
      const res = await API.usher('goodies', { id: g.dataset.walkGift, value: true });
      if (res.ok) { g.textContent = '✓ Cenderahati direkod'; const r = rsvps.find((x) => x.id === g.dataset.walkGift); if (r) r.goodies = true; renderStats(); }
      else { g.disabled = false; toast('Gagal — cuba lagi'); }
    }
  });

  // ---------- Boot ----------
  if (API.usherToken()) load(true).then((ok) => { if (!ok && !navigator.onLine) toast('Tiada sambungan internet'); });
  else showPair();
  setInterval(() => { if (!$('#app').hidden && !document.hidden) load(true); }, 30000);
})();
