(function () {
  const C = window.WEDDING;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KEY_LS = 'wedding_admin_key';
  const INVITE_URL = new URL('./', location.href).href;
  const SIDES = { groom: 'Groom', bride: 'Bride' };
  const slotLabel = (id) => (C.slots.find((s) => s.id === id) || {}).label?.en || id || '—';
  const relLabel = (id) => (C.relations.find((r) => r.id === id) || {}).en || id || '—';
  const sum = (arr, f) => arr.reduce((a, x) => a + (Number(f(x)) || 0), 0);
  const isChecked = (r) => r.checkedIn === true || r.checkedIn === 'TRUE' || r.checkedIn === 'true';
  const arrivedPax = (r) => (isChecked(r) ? Number(r.arrivedPax) || Number(r.pax) || 0 : 0);
  const isWalkIn = (r) => r.walkIn === true || r.walkIn === 'TRUE' || r.walkIn === 'true';
  const fmtTime = (iso) => iso ? new Date(iso).toLocaleString('en-MY', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';

  let key = localStorage.getItem(KEY_LS) || '';
  let data = { rsvps: [], groups: [], capacity: {}, defaultCapacity: C.defaultCapacity };
  let busy = false;

  const toast = (msg) => {
    const el = $('#toast'); el.textContent = msg; el.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => (el.hidden = true), 2200);
  };

  // ---------- Auth ----------
  if (API.DEMO) $('#demoHint').hidden = false;
  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    key = $('#keyInput').value.trim();
    if (await load()) localStorage.setItem(KEY_LS, key);
  });
  $('#logoutBtn').onclick = () => { localStorage.removeItem(KEY_LS); location.reload(); };

  async function load(silent) {
    if (busy) return false;
    busy = true;
    try {
      const res = await API.admin(key, 'admin', { siteUrl: INVITE_URL });
      if (!res.ok) {
        if (res.error === 'UNAUTHORIZED') {
          $('#app').hidden = true; $('#login').hidden = false;
          const el = $('#loginError'); el.textContent = 'Invalid admin key'; el.hidden = !key || silent;
        }
        return false;
      }
      data = res;
      $('#login').hidden = true; $('#app').hidden = false;
      $('#updated').textContent = 'Updated ' + new Date().toLocaleTimeString('en-MY');
      render();
      return true;
    } catch (err) {
      console.error(err); toast('Failed to load data');
      return false;
    } finally { busy = false; }
  }

  async function action(name, payload) {
    const res = await API.admin(key, name, payload);
    if (!res.ok) toast('Error: ' + (res.error || 'failed'));
    return res;
  }

  // ---------- Tabs ----------
  $$('#tabs button').forEach((b) => b.addEventListener('click', () => {
    $$('#tabs button').forEach((x) => x.classList.toggle('active', x === b));
    $$('[data-panel]').forEach((p) => (p.hidden = p.dataset.panel !== b.dataset.tab));
    if (b.dataset.tab === 'photos') loadPhotos();
    if (b.dataset.tab === 'checkin') loadUshers();
  }));
  $('#refreshBtn').onclick = () => load().then((ok) => ok && toast('Refreshed'));

  // ---------- Select options ----------
  const slotOpts = (first) => `<option value="">${first}</option>` + C.slots.map((s) => `<option value="${s.id}">${esc(s.label.en)}</option>`).join('');
  $('#fSlot').innerHTML = slotOpts('All slots');
  $('#cSlot').innerHTML = slotOpts('All slots');
  $('#gSlot').innerHTML = C.slots.map((s) => `<option value="${s.id}">${esc(s.label.en)}</option>`).join('');
  (function defaultCheckinSlot() {
    const now = new Date();
    const today = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kuala_Lumpur' });
    if (today !== C.date) return;
    const hm = now.toLocaleTimeString('en-GB', { timeZone: 'Asia/Kuala_Lumpur', hour: '2-digit', minute: '2-digit' });
    const s = C.slots.find((x) => hm >= x.start && hm < x.end);
    if (s) $('#cSlot').value = s.id;
  })();

  // ---------- Render ----------
  function render() {
    renderOverview(); renderGuests(); renderGroups(); renderCheckin(); renderReminders(); renderGifts();
  }

  const barClass = (pct) => (pct >= 100 ? 'over' : pct >= 80 ? 'warn' : '');
  const barRow = (label, value, max, extra = '', cls = '') => {
    const pct = max ? Math.min(100, (value / max) * 100) : 0;
    return `<div class="bar-row"><div class="label">${label}</div><div class="bar"><i class="${cls}" style="width:${pct}%"></i></div><div class="val">${extra || value}</div></div>`;
  };

  function renderOverview() {
    const rs = data.rsvps, yes = rs.filter((r) => r.attending === 'yes'), no = rs.filter((r) => r.attending === 'no');
    const pax = sum(yes, (r) => r.pax), checked = sum(rs, arrivedPax);
    const totalCap = sum(C.slots, (s) => data.capacity[s.id]);
    const reYes = yes.filter((r) => r.reconfirm === 'yes').length, lateNo = rs.filter((r) => r.reconfirm === 'no').length;
    const walkIns = rs.filter(isWalkIn);
    $('#kpis').innerHTML = [
      ['Responses', rs.length, `${data.groups.length} groups`],
      ['Expected guests (pax)', pax, `${totalCap ? Math.round((pax / totalCap) * 100) : 0}% of ${totalCap} capacity`],
      ['Attending households', yes.length, yes.length ? `avg ${(pax / yes.length).toFixed(1)} pax` : ''],
      ['Not attending', no.length, lateNo ? `${lateNo} cancelled after reminder` : ''],
      ['Reconfirmed', `${reYes}/${yes.length}`, 'households via reminder link'],
      ['Arrived (pax)', (data.gifts && data.gifts.given) || checked, `door gift count · ${checked} self checked-in · ${sum(walkIns, arrivedPax)} walk-in`]
    ].map(([l, v, s]) => `<div class="kpi"><span>${l}</span><b>${v}</b><small>${s}</small></div>`).join('');

    $('#slotStats').innerHTML = C.slots.map((s) => {
      const list = yes.filter((r) => r.slot === s.id);
      const used = sum(list, (r) => r.pax), cap = Number(data.capacity[s.id]) || 0;
      const pct = cap ? (used / cap) * 100 : 100;
      const ci = sum(list.filter(isChecked), (r) => r.pax);
      return `<div class="bar-row slot-row">
        <div class="label">${esc(s.label.en)}<small>${list.length} households · ${ci} arrived</small></div>
        <div class="bar"><i class="${barClass(pct)}" style="width:${Math.min(100, pct)}%"></i></div>
        <div class="val"><b>${used}</b> / ${cap}</div>
        <div><input class="cap-input" type="number" min="0" value="${cap}" data-cap="${s.id}"><button class="btn sm" data-save-cap="${s.id}">Save</button></div>
      </div>`;
    }).join('');
    $('#defaultCap').value = data.defaultCapacity;

    const maxSide = Math.max(1, ...Object.keys(SIDES).map((k) => sum(yes.filter((r) => r.side === k), (r) => r.pax)));
    $('#sideStats').innerHTML = Object.entries(SIDES).map(([k, l]) => {
      const list = yes.filter((r) => r.side === k), p = sum(list, (r) => r.pax);
      return barRow(`${l}<small>${list.length} households</small>`, p, maxSide, `<b>${p}</b> pax`, k === 'bride' ? 'pink' : '');
    }).join('');

    const rels = C.relations.map((r) => ({ l: r.en, p: sum(yes.filter((x) => x.relation === r.id), (x) => x.pax), n: rs.filter((x) => x.relation === r.id).length }));
    const maxRel = Math.max(1, ...rels.map((r) => r.p));
    $('#relationStats').innerHTML = rels.map((r) => barRow(`${r.l}<small>${r.n} responses</small>`, r.p, maxRel, `<b>${r.p}</b> pax`)).join('');

    const groups = [...data.groups, { code: '', name: '(Direct link — no group)', side: '', slot: '' }];
    $('#groupStats').innerHTML = `<thead><tr><th>Group</th><th>Side</th><th>Suggested slot</th><th class="num">Responses</th><th class="num">Attending</th><th class="num">Pax</th><th class="num">Not attending</th><th>Slots chosen</th></tr></thead><tbody>` +
      groups.map((g) => {
        const list = rs.filter((r) => (r.group || '') === g.code), y = list.filter((r) => r.attending === 'yes');
        const bySlot = C.slots.map((s) => [s, sum(y.filter((r) => r.slot === s.id), (r) => r.pax)]).filter(([, p]) => p).map(([s, p]) => `${s.start}: ${p}`).join(', ');
        return `<tr><td><b>${esc(g.name)}</b></td><td>${g.side ? `<span class="pill ${g.side}">${SIDES[g.side]}</span>` : ''}</td><td>${g.slot ? esc(slotLabel(g.slot)) : ''}</td>
          <td class="num">${list.length}</td><td class="num">${y.length}</td><td class="num"><b>${sum(y, (r) => r.pax)}</b></td><td class="num">${list.length - y.length}</td><td class="small">${bySlot || '—'}</td></tr>`;
      }).join('') + '</tbody>';

    $('#matrix').innerHTML = `<thead><tr><th>Slot</th><th class="num">Groom</th><th class="num">Bride</th><th class="num">Total</th><th class="num">Capacity</th><th class="num">Remaining</th></tr></thead><tbody>` +
      C.slots.map((s) => {
        const list = yes.filter((r) => r.slot === s.id);
        const g = sum(list.filter((r) => r.side === 'groom'), (r) => r.pax), b = sum(list.filter((r) => r.side === 'bride'), (r) => r.pax);
        const cap = Number(data.capacity[s.id]) || 0;
        return `<tr><td>${esc(s.label.en)}</td><td class="num">${g}</td><td class="num">${b}</td><td class="num"><b>${g + b}</b></td><td class="num">${cap}</td><td class="num">${cap - g - b}</td></tr>`;
      }).join('') + '</tbody>';
  }

  document.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-save-cap]');
    if (!t) return;
    const slot = t.dataset.saveCap, val = document.querySelector(`[data-cap="${slot}"]`).value;
    if ((await action('setCapacity', { slot, capacity: val })).ok) { toast('Capacity saved'); load(); }
  });
  $('#saveDefaultCap').onclick = async () => {
    if ((await action('setCapacity', { slot: 'default', capacity: $('#defaultCap').value })).ok) { toast('Default capacity saved'); load(); }
  };

  // ---------- Guests ----------
  const groupName = (code) => (data.groups.find((g) => g.code === code) || {}).name || (code ? code : '—');
  function filteredGuests() {
    const q = $('#fSearch').value.trim().toLowerCase();
    const f = { attending: $('#fAttending').value, side: $('#fSide').value, slot: $('#fSlot').value, group: $('#fGroup').value, checked: $('#fChecked').value };
    return data.rsvps.filter((r) =>
      (!q || [r.name, r.phone, r.message].join(' ').toLowerCase().includes(q)) &&
      (!f.attending || r.attending === f.attending) && (!f.side || r.side === f.side) && (!f.slot || r.slot === f.slot) &&
      (!f.group || (f.group === '__none' ? !r.group : r.group === f.group)) &&
      (!f.checked || (f.checked === '1') === isChecked(r))
    ).sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));
  }

  function renderGuests() {
    const cur = $('#fGroup').value;
    $('#fGroup').innerHTML = '<option value="">All groups</option><option value="__none">Direct link</option>' + data.groups.map((g) => `<option value="${esc(g.code)}">${esc(g.name)}</option>`).join('');
    $('#fGroup').value = cur;
    const list = filteredGuests();
    $('#guestSummary').textContent = `${list.length} responses · ${sum(list.filter((r) => r.attending === 'yes'), (r) => r.pax)} pax attending`;
    $('#guestTable').innerHTML = `<thead><tr><th>Submitted</th><th>Name</th><th>Phone</th><th>Status</th><th class="num">Pax</th><th>Side</th><th>Relation</th><th>Group</th><th>Slot</th><th>Message</th><th>Arrived</th><th></th></tr></thead><tbody>` +
      list.map((r) => `<tr>
        <td class="small">${fmtTime(r.timestamp)}</td>
        <td><b>${esc(r.name)}</b></td>
        <td><a href="https://wa.me/${esc(waNum(r.phone))}" target="_blank" rel="noopener">${esc(r.phone)}</a></td>
        <td><span class="pill ${r.attending === 'yes' ? '' : 'no'}">${r.attending === 'yes' ? 'Attending' : 'Not attending'}</span></td>
        <td class="num">${r.attending === 'yes' ? r.pax : '—'}</td>
        <td><span class="pill ${r.side}">${SIDES[r.side] || ''}</span></td>
        <td>${esc(relLabel(r.relation))}</td>
        <td>${esc(groupName(r.group))}</td>
        <td class="small">${r.attending === 'yes' ? esc(slotLabel(r.slot)) : '—'}</td>
        <td class="msg">${esc(r.message)}</td>
        <td>${r.attending === 'yes' ? `<input type="checkbox" data-checkin="${esc(r.id)}" ${isChecked(r) ? 'checked' : ''}>` : ''}</td>
        <td><button class="btn sm danger" data-del-rsvp="${esc(r.id)}" title="Delete">&times;</button></td>
      </tr>`).join('') + '</tbody>';
  }
  const waNum = (p) => { const d = String(p || '').replace(/\D/g, ''); return d.startsWith('0') ? '6' + d : d; };
  ['#fSearch', '#fAttending', '#fSide', '#fSlot', '#fGroup', '#fChecked'].forEach((s) => $(s).addEventListener('input', renderGuests));

  $('#exportBtn').onclick = () => {
    const cols = ['timestamp', 'name', 'phone', 'attending', 'pax', 'side', 'relation', 'group', 'slot', 'message', 'reconfirm', 'reminderSent', 'checkedIn', 'checkInTime', 'arrivedPax', 'walkIn', 'goodies'];
    const rows = filteredGuests().map((r) => cols.map((c) => c === 'slot' ? slotLabel(r.slot) : c === 'group' ? groupName(r.group) : c === 'relation' ? relLabel(r.relation) : r[c]));
    const csv = [cols, ...rows].map((row) => row.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `wedding-guests-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  async function setCheckin(id, value) {
    const r = data.rsvps.find((x) => x.id === id);
    if (!r) return;
    const prev = [r.checkedIn, r.checkInTime, r.arrivedPax];
    r.checkedIn = value; r.checkInTime = value ? new Date().toISOString() : ''; r.arrivedPax = value ? r.arrivedPax || r.pax : '';
    renderOverview(); renderGuests(); renderCheckin();
    const res = await action('checkin', { id, value, pax: r.arrivedPax || r.pax });
    if (!res.ok) { [r.checkedIn, r.checkInTime, r.arrivedPax] = prev; render(); }
    else toast(value ? `${r.name} checked in` : `${r.name} unchecked`);
  }

  document.addEventListener('change', (e) => {
    const id = e.target.dataset && e.target.dataset.checkin;
    if (id) setCheckin(id, e.target.checked);
  });
  document.addEventListener('click', async (e) => {
    const del = e.target.closest('[data-del-rsvp]');
    if (del) {
      const r = data.rsvps.find((x) => x.id === del.dataset.delRsvp);
      if (r && confirm(`Delete response from "${r.name}"? This cannot be undone.`) && (await action('deleteRsvp', { id: r.id })).ok) { toast('Deleted'); load(); }
    }
    const ci = e.target.closest('[data-ci]');
    if (ci) setCheckin(ci.dataset.ci, ci.dataset.val === '1');
  });

  // ---------- Groups ----------
  const groupLink = (code, to, host) => {
    const u = new URL(INVITE_URL);
    if (code) u.searchParams.set('g', code);
    if (host) u.searchParams.set('host', host);
    if (to) u.searchParams.set('to', to);
    return u.href;
  };
  const coupleFor = (host) => (host === 'bride' ? [C.bride, C.groom] : [C.groom, C.bride]).map((p) => p.short).join(' & ');
  const waMessage = (link, host) =>
    `Assalamualaikum & salam sejahtera.\n\nDengan penuh kesyukuran, kami menjemput anda sekeluarga ke Majlis Walimatul Urus ${coupleFor(host)} pada Sabtu, 5 Jun 2027 di ${C.venue.name}, Sungai Petani.\n\nMohon sahkan kehadiran & pilih slot masa di pautan ini:\n${link}\n\n${C.hashtag}\nTerima kasih!`;
  const waShare = (link, host) => 'https://wa.me/?text=' + encodeURIComponent(waMessage(link, host));
  const linkButtons = (link, host) => `<div class="link-cell"><button class="btn sm" data-copy="${esc(link)}">Copy link</button><a class="btn sm wa" target="_blank" rel="noopener" href="${esc(waShare(link, host))}">WhatsApp</a><a class="btn sm" target="_blank" href="${esc(link)}">Open</a></div>`;

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); toast('Link copied'); }
    catch { prompt('Copy this link:', text); }
  }

  function renderGroups() {
    $('#groupTable').innerHTML = `<thead><tr><th>Name</th><th>Side</th><th>Suggested slot</th><th>Note</th><th class="num">Responses</th><th class="num">Pax</th><th>Link</th><th></th></tr></thead><tbody>` +
      (data.groups.length ? data.groups.map((g) => {
        const list = data.rsvps.filter((r) => r.group === g.code), link = groupLink(g.code, '', g.side);
        return `<tr><td><b>${esc(g.name)}</b><div class="code">${esc(g.code)}</div></td>
          <td><span class="pill ${g.side}">${SIDES[g.side] || ''}</span></td><td>${esc(slotLabel(g.slot))}</td><td class="small">${esc(g.note)}</td>
          <td class="num">${list.length}</td><td class="num">${sum(list.filter((r) => r.attending === 'yes'), (r) => r.pax)}</td>
          <td>${linkButtons(link, g.side)}</td>
          <td><button class="btn sm danger" data-del-group="${esc(g.code)}">Delete</button></td></tr>`;
      }).join('') : '<tr><td colspan="8" class="muted">No groups yet. Create one above.</td></tr>') + '</tbody>';

    $('#mainLinks').innerHTML = '<thead><tr><th>Invitation from</th><th>Wording</th><th>Link</th></tr></thead><tbody>' +
      [['groom', "Naim's family", `${C.groomParents.father} & ${C.groomParents.mother} — "putera kami"`],
       ['bride', "Nayli's family", `${C.brideParents.father} & ${C.brideParents.mother} — "puteri kami"`]]
        .map(([h, l, w]) => `<tr><td><span class="pill ${h}">${l}</span><div class="small muted">${esc(coupleFor(h))}</div></td><td class="small">${esc(w)}</td><td>${linkButtons(groupLink('', '', h), h)}</td></tr>`).join('') + '</tbody>';

    const cur = $('#pGroup').value;
    $('#pGroup').innerHTML = '<option value="">(No group)</option>' + data.groups.map((g) => `<option value="${esc(g.code)}">${esc(g.name)}</option>`).join('');
    $('#pGroup').value = cur;
    updatePersonal();
  }

  function updatePersonal() {
    const f = $('#personalForm').elements;
    const link = groupLink(f.pgroup.value, f.pname.value.trim(), f.phost.value);
    $('#personalLink').value = link;
    $('#waPersonal').href = waShare(link, f.phost.value);
  }
  $('#personalForm').addEventListener('input', (e) => {
    const g = e.target.name === 'pgroup' && data.groups.find((x) => x.code === e.target.value);
    if (g) $('#personalForm').elements.phost.value = g.side;
    updatePersonal();
  });
  $('#copyPersonal').onclick = () => copy($('#personalLink').value);

  document.addEventListener('click', async (e) => {
    const c = e.target.closest('[data-copy]');
    if (c) copy(c.dataset.copy);
    const d = e.target.closest('[data-del-group]');
    if (d && confirm('Delete this group? Existing RSVPs keep their group code.') && (await action('deleteGroup', { code: d.dataset.delGroup })).ok) { toast('Group deleted'); load(); }
  });

  $('#groupForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target.elements;
    const res = await action('addGroup', { name: f.gname.value.trim(), side: f.gside.value, slot: f.gslot.value, note: f.gnote.value.trim() });
    if (res.ok) { e.target.reset(); toast('Group created'); await load(); copy(groupLink(res.group.code, '', res.group.side)); }
  });

  // ---------- Check-in ----------
  function renderCheckin() {
    const q = $('#cSearch').value.trim().toLowerCase(), slot = $('#cSlot').value;
    const yes = data.rsvps.filter((r) => r.attending === 'yes' && (!slot || r.slot === slot));
    const list = yes.filter((r) => !q || (r.name + ' ' + r.phone).toLowerCase().includes(q))
      .sort((a, b) => Number(isChecked(a)) - Number(isChecked(b)) || a.name.localeCompare(b.name));
    const exp = sum(yes, (r) => r.pax), arrived = sum(yes, arrivedPax);
    const pendingPax = sum(yes.filter((r) => !isChecked(r)), (r) => r.pax);
    $('#checkinSummary').innerHTML = `<div>Expected <b>${exp}</b> pax</div><div>Arrived <b>${arrived}</b> pax</div><div>Not yet arrived <b>${pendingPax}</b> pax</div><div>Households <b>${yes.filter(isChecked).length}/${yes.length}</b></div><div>Walk-ins <b>${yes.filter(isWalkIn).length}</b></div><div>Gifts given <b>${data.rsvps.filter((r) => r.goodies).length}</b></div>`;
    $('#checkinList').innerHTML = list.map((r) => {
      const done = isChecked(r);
      return `<div class="guest-card ${done ? 'done' : ''}">
        <div><b>${esc(r.name)}</b>${isWalkIn(r) ? ' <span class="pill">Walk-in</span>' : ''}<small>${esc(r.slot ? slotLabel(r.slot) : '—')} · ${SIDES[r.side] || ''} · ${esc(groupName(r.group))}${done && r.checkInTime ? ' · ' + fmtTime(r.checkInTime) : ''}</small></div>
        <div style="display:flex;align-items:center;gap:6px">
          ${done ? `<input class="cap-input" type="number" min="1" max="${C.maxPax}" value="${arrivedPax(r)}" data-arrived="${esc(r.id)}" title="Arrived pax">` : `<span class="pax">${r.pax}</span>`}
          <button class="btn ${done ? '' : 'primary'}" data-ci="${esc(r.id)}" data-val="${done ? 0 : 1}">${done ? 'Undo' : 'Check in'}</button></div>
      </div>`;
    }).join('') || '<p class="muted">No guests match.</p>';
    $('#checkinMode').value = data.checkinMode || 'auto';
    $('#checkinState').textContent = data.checkinOpen ? '● Self check-in is OPEN' : '○ Self check-in is closed';
  }
  ['#cSearch', '#cSlot'].forEach((s) => $(s).addEventListener('input', renderCheckin));
  $('#checkinMode').addEventListener('change', async (e) => {
    const res = await action('setCheckinMode', { mode: e.target.value });
    if (res.ok) { toast('Check-in mode saved'); load(); }
  });
  document.addEventListener('change', async (e) => {
    const id = e.target.dataset && e.target.dataset.arrived;
    if (!id) return;
    const r = data.rsvps.find((x) => x.id === id);
    const pax = Math.min(C.maxPax, Math.max(1, parseInt(e.target.value, 10) || 1));
    if ((await action('checkin', { id, value: true, pax })).ok) { r.arrivedPax = pax; renderOverview(); renderCheckin(); toast('Arrived pax updated'); }
  });

  // ---------- Door gifts & headcount ----------
  // Which slot a timestamp falls into (Malaysia time); before the first slot counts as slot 1, after the last as the last slot
  function slotAt(iso) {
    const hm = new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Asia/Kuala_Lumpur', hour: '2-digit', minute: '2-digit' });
    return (C.slots.find((s) => hm >= s.start && hm < s.end) || (hm < C.slots[0].start ? C.slots[0] : C.slots[C.slots.length - 1])).id;
  }
  function renderGifts() {
    const g = data.gifts || { stock: 0, given: 0, remaining: 0 };
    const yes = data.rsvps.filter((r) => r.attending === 'yes' && !isWalkIn(r));
    const expected = sum(yes, (r) => r.pax);
    const need = Math.max(expected, g.given);
    const left = g.stock - need;
    $('#giftKpis').innerHTML = [
      ['Through the door (pax)', g.given, `${sum(data.rsvps, arrivedPax)} also self checked-in`],
      ['Gifts remaining', g.remaining, `of ${g.stock} stock`],
      ['RSVP expected (pax)', expected, 'attending, excl. walk-ins'],
      ['Projected left over', left, left < 0 ? `⚠ short by ${-left} — prepare more` : 'stock − max(RSVP, given)']
    ].map(([l, v, s]) => `<div class="kpi"><span>${l}</span><b>${v}</b><small>${s}</small></div>`).join('');
    if (document.activeElement !== $('#giftStock')) $('#giftStock').value = g.stock;
    const bySlot = {};
    (data.giftEvents || []).forEach((e) => { const s = slotAt(e.timestamp); bySlot[s] = (bySlot[s] || 0) + e.count; });
    $('#giftSlots').innerHTML = '<thead><tr><th>Slot</th><th class="num">RSVP pax</th><th class="num">Through door</th><th class="num">Difference</th></tr></thead><tbody>' +
      C.slots.map((s) => {
        const rs = sum(yes.filter((r) => r.slot === s.id), (r) => r.pax), door = bySlot[s.id] || 0;
        return `<tr><td>${esc(s.label.en)}</td><td class="num">${rs}</td><td class="num"><b>${door}</b></td><td class="num">${door - rs > 0 ? '+' : ''}${door - rs}</td></tr>`;
      }).join('') + '</tbody>';
  }
  $('#saveGiftStock').onclick = async () => {
    const res = await action('setGiftStock', { stock: $('#giftStock').value });
    if (res.ok) { data.gifts = res.gifts; renderGifts(); toast('Gift stock saved'); }
  };

  // ---------- Usher devices ----------
  async function loadUshers() {
    const res = await API.admin(key, 'ushers', {});
    if (!res.ok) return;
    const list = res.ushers.slice().sort((a, b) => Number(a.revoked) - Number(b.revoked) || String(b.created).localeCompare(String(a.created)));
    $('#usherTable').innerHTML = '<thead><tr><th>Device</th><th>Paired</th><th>Last active</th><th>Status</th><th></th></tr></thead><tbody>' +
      (list.map((u) => `<tr>
        <td><b>${esc(u.name)}</b></td><td class="small">${fmtTime(u.created)}</td><td class="small">${fmtTime(u.lastSeen)}</td>
        <td>${u.revoked ? '<span class="pill no">Revoked</span>' : '<span class="pill">Active</span>'}</td>
        <td>${u.revoked ? '' : `<button class="btn sm danger" data-revoke="${esc(u.token)}">Revoke</button>`}</td>
      </tr>`).join('') || '<tr><td colspan="5" class="muted">No usher devices yet. Press “Add usher device”.</td></tr>') + '</tbody>';
  }
  $('#pairBtn').onclick = async () => {
    const res = await action('pairCode', {});
    if (!res.ok) return;
    const link = INVITE_URL + 'kaunter.html?pair=' + res.code;
    const qr = window.qrcode(0, 'M'); qr.addData(link); qr.make();
    $('#pairQr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    $('#pairCode').textContent = res.code.replace(/(\d{3})(\d{3})/, '$1 $2');
    $('#pairExp').textContent = `Valid until ${new Date(res.expires).toLocaleTimeString('en-MY', { hour: '2-digit', minute: '2-digit' })} — pair all usher devices now. Creating a new code cancels this one.`;
    $('#pairBox').hidden = false;
  };
  document.addEventListener('click', async (e) => {
    const r = e.target.closest('[data-revoke]');
    if (r && confirm('Revoke this device? It will immediately lose usher access.') && (await action('revokeUsher', { token: r.dataset.revoke })).ok) { toast('Device revoked'); loadUshers(); }
  });

  // ---------- Reminders ----------
  const reminderLink = (r) => INVITE_URL + 'guest.html?id=' + encodeURIComponent(r.id);
  const reminderText = (r) =>
    `Assalamualaikum ${r.name},\n\nPeringatan mesra: Majlis Walimatul Urus ${C.groom.short} & ${C.bride.short} pada Sabtu, 5 Jun 2027 di ${C.venue.name}, Sungai Petani.` +
    (r.slot ? `\nSlot kehadiran anda: ${(C.slots.find((s) => s.id === r.slot) || {}).label?.ms || ''}` : '') +
    `\n\nMohon sahkan semula kehadiran anda (1 klik):\n${reminderLink(r)}\n\nTerima kasih!`;
  const reminderState = (r) => (String(r.reminderStatus || '').startsWith('error') ? 'error' : r.reminderSent ? 'sent' : '');

  function renderReminders() {
    const att = data.rsvps.filter((r) => (r.attending === 'yes' || r.reconfirm === 'no') && !isWalkIn(r));
    const sent = att.filter((r) => reminderState(r) === 'sent').length, failed = att.filter((r) => reminderState(r) === 'error').length;
    const reYes = att.filter((r) => r.reconfirm === 'yes').length, reNo = att.filter((r) => r.reconfirm === 'no').length;
    const pending = att.filter((r) => r.attending === 'yes' && !r.reconfirm && !r.reminderSent && !isChecked(r)).length;
    $('#reminderKpis').innerHTML = [
      ['Reminders sent', sent, failed ? `${failed} failed` : ''],
      ['Waiting to send', pending, 'attending, no reminder yet'],
      ['Reconfirmed coming', reYes, `${sum(att.filter((r) => r.reconfirm === 'yes'), (r) => r.pax)} pax`],
      ['Cancelled (late)', reNo, `${sum(att.filter((r) => r.reconfirm === 'no'), (r) => r.pax)} pax freed`],
      ['No reply yet', att.filter((r) => r.attending === 'yes' && !r.reconfirm).length, '']
    ].map(([l, v, s]) => `<div class="kpi"><span>${l}</span><b>${v}</b><small>${s}</small></div>`).join('');

    $('#twilioState').innerHTML = data.twilioConfigured ? '<span class="pill">Twilio connected</span>' : '<span class="pill no">Twilio not set up yet</span>';
    $('#reminderInfo').textContent = data.twilioConfigured
      ? (data.reminderTrigger
        ? `Automatic: reminders go out ${data.reminderDaysBefore} days before the wedding to every attending guest who hasn't reconfirmed. You can also send now.`
        : 'Twilio is connected. To send automatically, run installReminderTrigger once in Apps Script (see README). Or press "Send reminders now".')
      : 'Add your Twilio details in Apps Script → Project Settings → Script Properties (see README). Until then, use the WhatsApp buttons below to send reminders manually.';
    $('#sendRemindersBtn').disabled = !data.twilioConfigured;
    $('#testReminderBtn').disabled = !data.twilioConfigured;

    const q = $('#rSearch').value.trim().toLowerCase(), f = $('#rFilter').value, side = $('#rSide').value;
    const list = att.filter((r) =>
      (!q || (r.name + ' ' + r.phone).toLowerCase().includes(q)) && (!side || r.side === side) &&
      (!f || (f === 'pending' ? !r.reconfirm : f === 'error' ? reminderState(r) === 'error' : r.reconfirm === f)));
    $('#reminderTable').innerHTML = `<thead><tr><th>Name</th><th>Phone</th><th class="num">Pax</th><th>Slot</th><th>Side</th><th>Reminder</th><th>Reconfirm</th><th></th></tr></thead><tbody>` +
      (list.map((r) => `<tr>
        <td><b>${esc(r.name)}</b></td><td>${esc(r.phone)}</td><td class="num">${r.pax || '—'}</td>
        <td class="small">${esc(slotLabel(r.slot))}</td><td><span class="pill ${r.side}">${SIDES[r.side] || ''}</span></td>
        <td class="small">${reminderState(r) === 'error' ? `<span class="pill no" title="${esc(r.reminderStatus)}">Failed</span>` : r.reminderSent ? 'Sent ' + fmtTime(r.reminderSent) : '—'}</td>
        <td>${r.reconfirm === 'yes' ? '<span class="pill">Coming</span>' : r.reconfirm === 'no' ? '<span class="pill no">Cancelled</span>' : '<span class="muted small">No reply</span>'}</td>
        <td><a class="btn sm wa" target="_blank" rel="noopener" href="https://wa.me/${esc(waNum(r.phone))}?text=${encodeURIComponent(reminderText(r))}">WhatsApp</a></td>
      </tr>`).join('') || '<tr><td colspan="8" class="muted">No guests match.</td></tr>') + '</tbody>';
  }
  ['#rSearch', '#rFilter', '#rSide'].forEach((s) => $(s).addEventListener('input', renderReminders));

  $('#sendRemindersBtn').onclick = async () => {
    const n = data.rsvps.filter((r) => r.attending === 'yes' && !r.reconfirm && !r.reminderSent && !isWalkIn(r) && !isChecked(r)).length;
    if (!n) return toast('Everyone pending has already been reminded');
    if (!confirm(`Send WhatsApp reminders to ${n} guests now? Twilio charges per message.`)) return;
    const btn = $('#sendRemindersBtn');
    btn.disabled = true;
    let total = 0, failed = 0;
    try {
      for (;;) {
        btn.textContent = `Sending… ${total}/${n}`;
        const res = await action('sendReminders', {});
        if (!res.ok) break;
        total += res.sent; failed += res.failed;
        if (!res.remaining || !(res.sent + res.failed)) break;
      }
      toast(`Sent ${total}${failed ? `, ${failed} failed` : ''}`);
    } finally { btn.textContent = 'Send reminders now'; btn.disabled = false; load(); }
  };
  $('#testReminderBtn').onclick = async () => {
    const res = await action('testReminder', { phone: $('#testPhone').value });
    if (res.ok) toast('Test message sent — check your WhatsApp');
  };

  // ---------- Photos ----------
  let photos = [];
  const thumb = (p, w) => p.dataUrl || `https://drive.google.com/thumbnail?id=${encodeURIComponent(p.fileId)}&sz=w${w}`;
  async function loadPhotos() {
    const res = await action('photosAdmin', {});
    if (!res.ok) return;
    photos = res.photos.filter((p) => p.fileId).sort((a, b) => String(b.uploaded || b.timestamp).localeCompare(String(a.uploaded || a.timestamp)));
    if (res.albumUrl) { $('#albumLink').href = res.albumUrl; $('#albumLink').hidden = false; }
    renderPhotos();
  }
  function renderPhotos() {
    const f = $('#pFilter').value;
    const list = photos.filter((p) => !f || p.status === f);
    const pend = photos.filter((p) => p.status === 'pending').length;
    $('#photoBadge').textContent = pend; $('#photoBadge').hidden = !pend;
    $('#photoSummary').textContent = `${photos.length} uploads · ${pend} waiting · ${photos.filter((p) => p.status === 'approved').length} approved · ${photos.filter((p) => p.type === 'video').length} videos`;
    $('#photoGrid').innerHTML = list.map((p) => `
      <div class="photo-card ${p.status}">
        <button class="photo-thumb" data-view="${esc(p.id)}"><img loading="lazy" src="${esc(thumb(p, 400))}" alt="" onerror="this.style.visibility='hidden'">${p.type === 'video' ? '<span class="play">▶</span>' : ''}</button>
        <div class="photo-meta"><b>${esc(p.name)}</b>${p.table ? ` · Meja ${esc(p.table)}` : ''}<small>${fmtTime(p.uploaded || p.timestamp)}</small>${p.caption ? `<p>${esc(p.caption)}</p>` : ''}</div>
        <div class="link-cell">
          ${p.status !== 'approved' ? `<button class="btn sm primary" data-pstatus="approved" data-pid="${esc(p.id)}">Approve</button>` : ''}
          ${p.status !== 'hidden' ? `<button class="btn sm" data-pstatus="hidden" data-pid="${esc(p.id)}">Hide</button>` : ''}
          <button class="btn sm danger" data-pdel="${esc(p.id)}">Delete</button>
        </div>
      </div>`).join('') || '<p class="muted">Nothing here yet.</p>';
  }
  $('#pFilter').addEventListener('input', renderPhotos);
  $('#photosRefresh').onclick = loadPhotos;
  $('#approveAllBtn').onclick = async () => {
    const ids = photos.filter((p) => p.status === ($('#pFilter').value || 'pending')).map((p) => p.id);
    if (!ids.length) return toast('Nothing to approve');
    if ((await action('setPhotoStatus', { ids, status: 'approved' })).ok) { toast(`Approved ${ids.length}`); loadPhotos(); }
  };
  document.addEventListener('click', async (e) => {
    const s = e.target.closest('[data-pstatus]');
    if (s && (await action('setPhotoStatus', { id: s.dataset.pid, status: s.dataset.pstatus })).ok) {
      photos.find((p) => p.id === s.dataset.pid).status = s.dataset.pstatus; renderPhotos();
    }
    const d = e.target.closest('[data-pdel]');
    if (d && confirm('Delete this upload permanently (moves the file to Drive trash)?') && (await action('deletePhoto', { id: d.dataset.pdel })).ok) {
      photos = photos.filter((p) => p.id !== d.dataset.pdel); renderPhotos();
    }
    const v = e.target.closest('[data-view]');
    if (v) {
      const p = photos.find((x) => x.id === v.dataset.view);
      $('#lbBody').innerHTML = p.type === 'video' && !p.dataUrl
        ? `<iframe src="https://drive.google.com/file/d/${encodeURIComponent(p.fileId)}/preview" allow="autoplay; fullscreen" allowfullscreen></iframe>`
        : `<img src="${esc(thumb(p, 2000))}" alt="">`;
      $('#lightbox').hidden = false;
    }
  });
  $('#lbClose').onclick = () => { $('#lightbox').hidden = true; $('#lbBody').innerHTML = ''; };

  // ---------- Boot ----------
  if (key) load(true).then((ok) => ok && loadPhotos());
  setInterval(() => { if (!$('#app').hidden && !document.hidden) load(true); }, 60000);
})();
