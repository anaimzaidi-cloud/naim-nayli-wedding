(function () {
  const C = window.WEDDING;
  const { $, esc } = Common;
  const TOKEN_LS = 'wedding_usher_token';
  const QUEUE_LS = 'wedding_gift_queue';     // taps not yet sent to the server (survives refresh / no signal)
  const HIST_LS = 'wedding_gift_history';    // this tablet's taps, for undo
  let rsvps = [], gifts = { stock: 0, given: 0, remaining: 0 }, serverEvents = [], pendingPhotos = 0;
  let photos = [], photoFilter = 'pending', lastLoad = 0;

  if (API.DEMO) $('#demoBanner').hidden = false;
  const truthy = (v) => v === true || v === 'TRUE' || v === 'true';
  const slotShort = (id) => (C.slots.find((s) => s.id === id) || {}).start || '';
  const hhmm = (iso) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kuala_Lumpur' });
  const toast = (m) => { const el = $('#toast'); el.textContent = m; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (el.hidden = true), 2200); };
  const waNum = (p) => { const d = String(p || '').replace(/\D/g, ''); return d.startsWith('0') ? '6' + d : d; };
  const waLink = (g) => `https://wa.me/${waNum(g.phone)}?text=${encodeURIComponent(
    `Assalamualaikum ${g.name}, terima kasih kerana hadir ke Majlis Walimatul Urus ${C.groom.short} & ${C.bride.short}.\n\n` +
    `Album, menu & aturcara majlis:\n${Common.siteBase()}photos.html`)}`;

  // ---------- Pairing & data ----------
  const showPair = () => { $('#app').hidden = true; $('#login').hidden = false; };
  async function load(silent) {
    try {
      const res = await API.usher('usherData');
      if (!res.ok) {
        if (res.error === 'UNAUTHORIZED') { localStorage.removeItem(TOKEN_LS); showPair(); }
        return false;
      }
      rsvps = res.rsvps.map((r) => ({ ...r, checkedIn: truthy(r.checkedIn), walkIn: truthy(r.walkIn) }));
      gifts = res.gifts || gifts;
      serverEvents = res.giftEvents || [];
      pendingPhotos = res.pendingPhotos || 0;
      lastLoad = Date.now();
      $('#login').hidden = true; $('#app').hidden = false;
      $('#usherName').textContent = localStorage.getItem('wedding_usher_name') || 'Kaunter Petugas';
      renderAll();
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
  let tab = 'gift';
  document.querySelectorAll('.k-tabs button').forEach((b) => b.addEventListener('click', () => {
    tab = b.dataset.tab;
    document.querySelectorAll('.k-tabs button').forEach((x) => x.classList.toggle('active', x === b));
    document.querySelectorAll('[data-panel]').forEach((p) => (p.hidden = p.dataset.panel !== tab));
    if (tab === 'search') $('#q').focus();
    if (tab === 'photos') loadPhotos();
    if (tab === 'status') renderStatus();
  }));

  // ---------- Gift pad (offline-first, with history & undo) ----------
  const queue = () => JSON.parse(localStorage.getItem(QUEUE_LS) || '[]');
  const setQueue = (q) => localStorage.setItem(QUEUE_LS, JSON.stringify(q));
  const hist = () => JSON.parse(localStorage.getItem(HIST_LS) || '[]');
  const setHist = (h) => localStorage.setItem(HIST_LS, JSON.stringify(h.slice(-200)));
  const pendingSum = () => queue().reduce((a, e) => a + e.count, 0);
  const eventId = () => 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  let syncing = false, syncFailed = false;

  function logGift(count, kind = 'tap', undoOf = '') {
    const e = { id: eventId(), ts: new Date().toISOString(), count };
    setQueue([...queue(), e]);
    setHist([...hist(), { ...e, kind, undoOf, undone: false }]);
    if (navigator.vibrate) navigator.vibrate(25);
    renderGifts();
    sync();
    return e;
  }

  function renderGifts() {
    const given = gifts.given + pendingSum();
    $('#headDoor').textContent = given;
    $('#headLeft').textContent = gifts.stock - given;
    $('#headLeft').parentElement.classList.toggle('low', gifts.stock > 0 && gifts.stock - given <= Math.max(20, gifts.stock * 0.1));
    const n = queue().length;
    $('#syncDot').className = 'k-sync ' + (n ? (syncFailed ? 'bad' : 'wait') : 'ok');
    $('#syncState').textContent = n ? `● ${n} rekod belum dihantar — akan dihantar automatik bila ada internet` : '✓ Semua rekod telah dihantar';
    const rows = hist().slice().reverse().filter((h) => h.kind !== 'undo').slice(0, 12);
    $('#history').innerHTML = rows.map((h) => `
      <li class="${h.undone ? 'undone' : ''}">
        <span class="k-h-time">${hhmm(h.ts)}</span>
        <span class="k-h-count">${h.count > 0 ? '+' : ''}${h.count}</span>
        <span class="k-h-kind">${h.kind === 'fix' ? 'pembetulan' : 'cenderahati'}</span>
        ${h.undone ? '<span class="k-h-undone">dibatalkan</span>' : `<button type="button" class="k-undo" data-undo="${h.id}">Batal</button>`}
      </li>`).join('') || '<li class="muted">Belum ada rekod.</li>';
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
        serverEvents = serverEvents.concat(batch.map((e) => ({ timestamp: e.ts, count: e.count })));
        syncFailed = false;
      } else if (res.error === 'UNAUTHORIZED') { localStorage.removeItem(TOKEN_LS); showPair(); }
    } catch (e) { syncFailed = true; }
    syncing = false;
    renderGifts();
    if (tab === 'status') renderStatus();
  }

  $('#giftPad').addEventListener('click', (e) => {
    const b = e.target.closest('[data-n]');
    if (!b) return;
    logGift(Number(b.dataset.n));
    toast(`✓ +${b.dataset.n} cenderahati`);
  });
  $('[data-panel="gift"]').addEventListener('click', (e) => {
    const m = e.target.closest('[data-more]');
    if (m) $('#giftMore').value = Math.min(50, Math.max(9, Number($('#giftMore').value) + Number(m.dataset.more)));
    if (e.target.id === 'giftMoreBtn') { logGift(Number($('#giftMore').value)); toast(`✓ +${$('#giftMore').value} cenderahati`); }
    const f = e.target.closest('[data-fix]');
    if (f) { logGift(Number(f.dataset.fix), 'fix'); toast(`Pembetulan ${Number(f.dataset.fix) > 0 ? '+' : ''}${f.dataset.fix}`); }
    const u = e.target.closest('[data-undo]');
    if (u) {
      const h = hist().find((x) => x.id === u.dataset.undo);
      if (!h || h.undone) return;
      if (!confirm(`Batalkan rekod ${h.count > 0 ? '+' : ''}${h.count} (${hhmm(h.ts)})?`)) return;
      setHist(hist().map((x) => (x.id === h.id ? { ...x, undone: true } : x)));
      logGift(-h.count, 'undo', h.id);
      toast('Dibatalkan');
    }
  });
  window.addEventListener('online', sync);
  setInterval(sync, 5000);

  // ---------- Status: live insights for quick decisions ----------
  function renderStatus() {
    const local = queue().map((e) => ({ timestamp: e.ts, count: e.count }));
    const giv = gifts.given + pendingSum();
    const ins = Insights.compute({ rsvps, gifts: { stock: gifts.stock, given: giv, remaining: gifts.stock - giv }, giftEvents: serverEvents.concat(local), pendingPhotos });
    const badAlerts = ins.alerts.filter((a) => a.level === 'warn' || a.level === 'danger').length;
    $('#alertBadge').textContent = badAlerts; $('#alertBadge').hidden = !badAlerts;
    $('#alerts').innerHTML = ins.alerts.map((a) => `<div class="k-alert ${a.level}">${esc(a.ms)}</div>`).join('');
    const cur = ins.current ? ins.bySlot[ins.current.id] : null;
    const nxt = ins.next ? ins.bySlot[ins.next.id] : null;
    const tile = (label, value, sub = '', cls = '') => `<div class="k-tile ${cls}"><span>${label}</span><b>${value}</b><small>${sub}</small></div>`;
    $('#tiles').innerHTML = [
      tile('Masuk (orang)', ins.door, `RSVP dijangka ${ins.expectedTotal}`),
      tile('Baki cenderahati', ins.remaining, `stok ${ins.stock}`, ins.remaining <= Math.max(20, ins.stock * 0.1) ? 'low' : ''),
      tile('Kadar 10 minit', ins.rate10, ins.etaMin !== null ? `stok habis ~${ins.etaMin} min` : 'orang / 10 min'),
      cur ? tile('Slot semasa', `${cur.door} / ${cur.expected}`, `${ins.current.label.ms} · masuk / dijangka`) : tile('Slot semasa', '—', ins.phase === 'before' ? 'majlis belum bermula' : 'majlis tamat'),
      nxt ? tile('Slot seterusnya', nxt.expected, `${ins.next.label.ms}${ins.minsToNext !== null ? ` · dalam ${ins.minsToNext} min` : ''}`) : tile('Slot seterusnya', '—', ''),
      tile('Foto menunggu', ins.pendingPhotos, 'tekan tab Foto', ins.pendingPhotos ? 'attn' : '')
    ].join('');
    $('#slotBars').innerHTML = C.slots.map((s) => {
      const b = ins.bySlot[s.id], max = Math.max(b.expected, b.door, 1);
      const isCur = ins.current && ins.current.id === s.id;
      return `<div class="k-bar ${isCur ? 'cur' : ''}">
        <span class="k-bar-label">${esc(s.start)}–${esc(s.end)}</span>
        <div class="k-bar-track"><i class="exp" style="width:${(b.expected / max) * 100}%"></i><i class="door" style="width:${(b.door / max) * 100}%"></i></div>
        <span class="k-bar-val"><b>${b.door}</b> / ${b.expected}</span>
      </div>`;
    }).join('') + '<p class="small muted">Hijau = masuk · Kelabu = dijangka (RSVP)</p>';
    $('#statusUpdated').textContent = `Dikemas kini ${new Date(lastLoad || Date.now()).toLocaleTimeString('en-GB', { timeZone: 'Asia/Kuala_Lumpur' })}`;
  }

  // ---------- Photos: approve what appears on the hall screen ----------
  const thumb = (p, w) => p.dataUrl || `https://drive.google.com/thumbnail?id=${encodeURIComponent(p.fileId)}&sz=w${w}`;
  async function loadPhotos() {
    try {
      const res = await API.usher('photosAdmin');
      if (!res.ok) return;
      photos = res.photos.filter((p) => p.fileId).sort((a, b) => String(b.uploaded || b.timestamp).localeCompare(String(a.uploaded || a.timestamp)));
      pendingPhotos = photos.filter((p) => p.status === 'pending').length;
      renderPhotos();
    } catch (e) { toast('Tiada sambungan internet'); }
  }
  function renderPhotos() {
    $('#photoBadge').textContent = pendingPhotos; $('#photoBadge').hidden = !pendingPhotos;
    document.querySelectorAll('#photoFilter button').forEach((b) => b.classList.toggle('active', b.dataset.f === photoFilter));
    const list = photos.filter((p) => p.status === photoFilter);
    $('#photoGrid').innerHTML = list.map((p) => `
      <div class="k-photo">
        <button type="button" class="k-photo-img" data-view="${esc(p.id)}"><img loading="lazy" src="${esc(thumb(p, 400))}" alt="" onerror="this.style.visibility='hidden'">${p.type === 'video' ? '<span class="play">▶</span>' : ''}</button>
        <div class="k-photo-meta"><b>${esc(p.name)}</b>${p.table ? ` · Meja ${esc(p.table)}` : ''}${p.caption ? `<small>${esc(p.caption)}</small>` : ''}</div>
        <div class="k-photo-act">
          ${p.status !== 'approved' ? `<button class="btn btn-primary btn-sm" data-ps="approved" data-pid="${esc(p.id)}">Papar</button>` : ''}
          ${p.status !== 'hidden' ? `<button class="btn btn-outline btn-sm" data-ps="hidden" data-pid="${esc(p.id)}">Sembunyi</button>` : ''}
          ${p.status === 'hidden' ? `<button class="btn btn-outline btn-sm" data-ps="pending" data-pid="${esc(p.id)}">Kembalikan</button>` : ''}
        </div>
      </div>`).join('') || `<p class="muted">${photoFilter === 'pending' ? 'Tiada foto menunggu kelulusan.' : 'Tiada foto.'}</p>`;
  }
  $('#photoFilter').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (b) { photoFilter = b.dataset.f; renderPhotos(); } });
  document.addEventListener('click', async (e) => {
    const s = e.target.closest('[data-ps]');
    if (s) {
      s.disabled = true;
      const res = await API.usher('setPhotoStatus', { id: s.dataset.pid, status: s.dataset.ps });
      if (!res.ok) { s.disabled = false; return toast('Gagal — cuba lagi'); }
      const p = photos.find((x) => x.id === s.dataset.pid);
      const prev = p.status; p.status = s.dataset.ps;
      pendingPhotos = photos.filter((x) => x.status === 'pending').length;
      renderPhotos();
      toast(s.dataset.ps === 'approved' ? '✓ Dipaparkan di skrin' : s.dataset.ps === 'hidden' ? 'Disembunyikan' : 'Dikembalikan');
      showUndoPhoto(p.id, prev);
    }
    const v = e.target.closest('[data-view]');
    if (v) {
      const p = photos.find((x) => x.id === v.dataset.view);
      $('#lbBody').innerHTML = p.type === 'video' && !p.dataUrl
        ? `<iframe src="https://drive.google.com/file/d/${encodeURIComponent(p.fileId)}/preview" allow="autoplay; fullscreen" allowfullscreen></iframe>`
        : `<img src="${esc(thumb(p, 1600))}" alt="">`;
      $('#lightbox').hidden = false;
    }
  });
  // Undo for photo decisions: a toast-style bar for 6 seconds
  function showUndoPhoto(id, prev) {
    const el = $('#toast');
    el.innerHTML = `Selesai · <button type="button" class="k-undo" id="photoUndo">Batal</button>`;
    el.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => (el.hidden = true), 6000);
    $('#photoUndo').onclick = async () => {
      const res = await API.usher('setPhotoStatus', { id, status: prev });
      if (res.ok) { photos.find((x) => x.id === id).status = prev; pendingPhotos = photos.filter((x) => x.status === 'pending').length; renderPhotos(); toast('Dibatalkan'); }
    };
  }
  $('#lbClose').onclick = () => { $('#lightbox').hidden = true; $('#lbBody').innerHTML = ''; };

  // ---------- Search ----------
  function renderResults() {
    const q = $('#q').value.trim().toLowerCase();
    const digits = q.replace(/\D/g, '').replace(/^60/, '0');
    if (q.length < 2) { $('#results').innerHTML = '<p class="muted small">Taip sekurang-kurangnya 2 huruf / nombor.</p>'; return; }
    const list = rsvps.filter((r) => r.attending === 'yes' || r.checkedIn || r.reconfirm === 'no')
      .filter((r) => r.name.toLowerCase().includes(q) || (digits.length >= 3 && String(r.phone).includes(digits)))
      .sort((a, b) => a.name.localeCompare(b.name)).slice(0, 15);
    $('#results').innerHTML = list.map((r) => `
      <div class="k-card">
        <div class="k-info"><b>${esc(r.name)}</b>
          <small>${esc(r.phone || '—')}${r.slot ? ' · slot ' + slotShort(r.slot) : ''} · ${r.pax} orang${r.walkIn ? ' · walk-in' : ''}${r.reconfirm === 'no' ? ' · tidak hadir' : ''}</small></div>
        <div class="k-actions">${r.attending === 'yes' ? '<span class="k-pax">✓ RSVP</span>' : '<span class="k-gift">tidak hadir</span>'}
          ${r.phone ? `<a class="k-wa" href="${esc(waLink(r))}" target="_blank" rel="noopener" title="Hantar pautan album">WA</a>` : ''}</div>
      </div>`).join('') || '<p class="muted">Tiada rekod. Tidak mengapa — beri cenderahati seperti biasa.</p>';
  }
  $('#q').addEventListener('input', renderResults);

  // ---------- New guest (optional) ----------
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
      $('#walkForm').hidden = true; $('#walkDone').hidden = false;
      $('#walkDone').innerHTML = `
        <div class="success">
          <div class="tick"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-16"/></svg></div>
          <h2 class="section-title">${esc(g.name)}</h2><p>Direkod · <b>${g.arrivedPax || g.pax} orang</b></p>
        </div>
        ${phone ? `<a class="btn btn-primary btn-block btn-big" href="${esc(waLink(g))}" target="_blank" rel="noopener">Hantar Pautan Album (WhatsApp)</a>` : ''}
        <button class="btn btn-outline btn-block btn-big" id="nextWalk">Selesai</button>`;
    } catch (e2) { err.textContent = 'Tiada sambungan internet.'; err.hidden = false; }
    finally { btn.disabled = false; }
  });
  $('#walkDone').addEventListener('click', (e) => {
    if (e.target.id !== 'nextWalk') return;
    $('#walkForm').reset(); W.pax.value = 1;
    $('#walkDone').hidden = true; $('#walkForm').hidden = false;
  });

  function renderAll() {
    renderGifts(); renderResults(); renderStatus();
    $('#photoBadge').textContent = pendingPhotos; $('#photoBadge').hidden = !pendingPhotos;
  }

  // ---------- Boot ----------
  if (API.usherToken()) load(true).then(sync);
  else showPair();
  setInterval(() => {
    if ($('#app').hidden || document.hidden) return;
    load(true);
    if (tab === 'photos') loadPhotos();
  }, 30000);
})();
