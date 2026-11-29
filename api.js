// API layer: talks to Google Apps Script, or falls back to a localStorage demo backend
// (demo when APPS_SCRIPT_URL is empty, or when the page URL has ?demo).
(function () {
  const C = window.WEDDING;
  const DEMO = !C.APPS_SCRIPT_URL || new URLSearchParams(location.search).has('demo');
  const LS_KEY = 'wedding_demo_db_v1';
  const DEMO_ADMIN_KEY = 'demo';
  const PHOTO_LIMITS = { image: 5, video: 1 };

  const normPhone = (p) => {
    let s = String(p || '').replace(/\D/g, '');
    if (s.startsWith('60')) s = '0' + s.slice(2);
    return s;
  };
  const clean = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
  const nowIso = () => new Date().toISOString();
  const rid = (p = '') => p + Math.random().toString(36).slice(2, 11);
  const clampPax = (v) => Math.min(C.maxPax, Math.max(1, parseInt(v, 10) || 1));

  // ---------------- Demo backend (mirrors apps-script/Code.gs) ----------------
  const db = () => Object.assign({ rsvps: [], groups: [], config: {}, photos: [] }, JSON.parse(localStorage.getItem(LS_KEY) || '{}'));
  const save = (d) => localStorage.setItem(LS_KEY, JSON.stringify(d));
  const demoBlobs = {}; // uploadId -> base64 chunks (demo only)
  const capacities = (d) => {
    const def = Number(d.config.default_capacity ?? C.defaultCapacity);
    return Object.fromEntries(C.slots.map((s) => [s.id, d.config['capacity_' + s.id] != null ? Number(d.config['capacity_' + s.id]) : def]));
  };
  const usage = (rsvps, excludeId) => {
    const o = Object.fromEntries(C.slots.map((s) => [s.id, 0]));
    rsvps.forEach((r) => { if (r.attending === 'yes' && r.id !== excludeId && r.slot in o) o[r.slot] += Number(r.pax) || 0; });
    return o;
  };
  const slotsInfo = (d) => {
    const cap = capacities(d), used = usage(d.rsvps);
    return Object.fromEntries(C.slots.map((s) => [s.id, { used: used[s.id], capacity: cap[s.id] }]));
  };
  const slotLabel = (id) => ((C.slots.find((s) => s.id === id) || {}).label || {}).ms || '';
  const guestInfo = (r) => ({
    id: r.id, name: r.name, attending: r.attending, pax: Number(r.pax) || 0, slot: r.slot, slotLabel: slotLabel(r.slot),
    side: r.side, checkedIn: !!r.checkedIn, checkInTime: r.checkInTime || '', arrivedPax: Number(r.arrivedPax) || 0,
    reconfirm: r.reconfirm || '', walkIn: !!r.walkIn, goodies: !!r.goodies
  });
  const checkinOpen = (d) => {
    const m = d.config.checkin_mode || 'auto';
    return m === 'open' || (m === 'auto' && new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }) === C.date);
  };
  const markArrived = (r, pax) => {
    if (!r.checkedIn) r.checkInTime = nowIso();
    r.checkedIn = true; r.arrivedPax = clampPax(pax || r.pax); r.attending = 'yes';
  };
  const byPhone = (d, phone) => d.rsvps.find((r) => normPhone(r.phone) === phone);
  const photoCounts = (d, deviceId, phone) => {
    const c = { image: 0, video: 0 };
    d.photos.forEach((p) => { if ((p.deviceId === deviceId || (phone && p.phone === phone)) && p.status !== 'failed') c[p.type]++; });
    return c;
  };
  const remaining = (c) => ({ image: Math.max(0, PHOTO_LIMITS.image - c.image), video: Math.max(0, PHOTO_LIMITS.video - c.video) });

  const demoPublic = {
    rsvp(data) {
      const d = db();
      const name = clean(data.name, 100), phone = normPhone(data.phone);
      if (!name || phone.length < 9) return { ok: false, error: 'INVALID' };
      const attending = data.attending === 'no' ? 'no' : 'yes';
      const pax = attending === 'yes' ? clampPax(data.pax) : 0;
      const slot = attending === 'yes' ? String(data.slot || '') : '';
      if (attending === 'yes' && !C.slots.some((s) => s.id === slot)) return { ok: false, error: 'INVALID_SLOT' };
      const existing = byPhone(d, phone);
      if (attending === 'yes' && usage(d.rsvps, existing && existing.id)[slot] + pax > capacities(d)[slot]) {
        return { ok: false, error: 'SLOT_FULL', slots: slotsInfo(d) };
      }
      const row = Object.assign(existing || { checkedIn: false, walkIn: false }, {
        id: existing ? existing.id : rid('r'), timestamp: nowIso(), name, phone, attending, pax,
        side: data.side === 'bride' ? 'bride' : 'groom', relation: clean(data.relation, 40), slot,
        group: clean(data.group, 40), message: clean(data.message, 500)
      });
      if (!existing) d.rsvps.push(row);
      save(d);
      return { ok: true, id: row.id, updated: !!existing };
    },
    lookup(b) {
      const d = db(), r = byPhone(d, normPhone(b.phone));
      return r ? { ok: true, guest: guestInfo(r), checkinOpen: checkinOpen(d) } : { ok: false, error: 'NOT_FOUND', checkinOpen: checkinOpen(d) };
    },
    guest(b) {
      const d = db(), r = d.rsvps.find((x) => x.id === b.id);
      return r ? { ok: true, guest: guestInfo(r), checkinOpen: checkinOpen(d) } : { ok: false, error: 'NOT_FOUND' };
    },
    reconfirm(b) {
      const d = db(), r = d.rsvps.find((x) => x.id === b.id);
      if (!r) return { ok: false, error: 'NOT_FOUND' };
      r.reconfirm = b.value === 'no' ? 'no' : 'yes'; r.reconfirmTime = nowIso();
      if (r.reconfirm === 'no') r.attending = 'no'; else if (r.slot) r.attending = 'yes';
      save(d);
      return { ok: true, guest: guestInfo(r) };
    },
    selfCheckin(b) {
      const d = db();
      if (!checkinOpen(d)) return { ok: false, error: 'CHECKIN_CLOSED' };
      const r = b.id ? d.rsvps.find((x) => x.id === b.id) : byPhone(d, normPhone(b.phone));
      if (!r) return { ok: false, error: 'NOT_FOUND' };
      markArrived(r, b.pax); save(d);
      return { ok: true, guest: guestInfo(r) };
    },
    walkin(b) {
      const d = db();
      if (!checkinOpen(d)) return { ok: false, error: 'CHECKIN_CLOSED' };
      const name = clean(b.name, 100), phone = normPhone(b.phone);
      if (!name || phone.length < 9) return { ok: false, error: 'INVALID' };
      let r = byPhone(d, phone);
      if (!r) {
        r = { id: rid('w'), timestamp: nowIso(), name, phone, attending: 'yes', pax: clampPax(b.pax), side: b.side === 'bride' ? 'bride' : 'groom', relation: clean(b.relation, 40), slot: '', group: '', message: '', walkIn: true };
        d.rsvps.push(r);
      }
      markArrived(r, b.pax); save(d);
      return { ok: true, guest: guestInfo(r) };
    },
    photoInit(b) {
      const d = db(), type = b.type === 'video' ? 'video' : 'image';
      if (!String(b.mime || '').startsWith(type + '/')) return { ok: false, error: 'INVALID' };
      const g = b.guestId ? d.rsvps.find((x) => x.id === b.guestId) : null;
      const phone = g ? normPhone(g.phone) : '';
      b.name = clean(b.name, 60) || (g ? g.name : '');
      if (!b.name) return { ok: false, error: 'INVALID' };
      const c = photoCounts(d, b.deviceId, phone);
      if (c[type] >= PHOTO_LIMITS[type]) return { ok: false, error: 'LIMIT_REACHED', remaining: remaining(c) };
      const id = rid('p');
      d.photos.push({ id, timestamp: nowIso(), deviceId: b.deviceId, name: clean(b.name, 60), phone, caption: clean(b.caption, 300), table: clean(b.table, 10), type, mime: b.mime, size: b.size, status: 'uploading', fileId: '', uploaded: '' });
      save(d); demoBlobs[id] = [];
      c[type]++;
      return { ok: true, uploadId: id, remaining: remaining(c) };
    },
    usherPair(b) {
      const d = db();
      const valid = d.config.pair_code && d.config.pair_expires > Date.now();
      if (!valid || String(b.code || '').trim() !== d.config.pair_code) return { ok: false, error: valid ? 'BAD_CODE' : 'CODE_EXPIRED' };
      const u = { token: rid('u') + rid(), name: clean(b.name, 40) || 'Usher', created: nowIso(), lastSeen: nowIso(), revoked: false };
      (d.ushers = d.ushers || []).push(u); save(d);
      return { ok: true, token: u.token, name: u.name };
    },
    photoChunk(b) {
      const d = db(), p = d.photos.find((x) => x.id === b.uploadId && x.deviceId === b.deviceId);
      if (!p || !demoBlobs[p.id]) return { ok: false, error: 'NOT_FOUND' };
      demoBlobs[p.id].push(b.data);
      const got = demoBlobs[p.id].reduce((a, s) => a + Math.floor(s.length * 3 / 4) - (s.endsWith('==') ? 2 : s.endsWith('=') ? 1 : 0), 0);
      if (got < p.size) return { ok: true, done: false, next: got };
      // Demo: keep small images inline so the gallery can show them
      if (p.type === 'image' && got < 1.5e6) p.dataUrl = `data:${p.mime};base64,` + demoBlobs[p.id].join('');
      p.status = 'pending'; p.fileId = 'demo-' + p.id; p.uploaded = nowIso();
      delete demoBlobs[p.id]; save(d);
      return { ok: true, done: true };
    }
  };

  function demoGet(params) {
    const d = db();
    if (params.action === 'content') return { ok: true, content: d.config.content_json ? JSON.parse(d.config.content_json) : null };
    if (params.action === 'photos') {
      return { ok: true, photos: d.photos.filter((p) => p.status === 'approved').reverse().map(({ id, fileId, type, name, caption, table, uploaded, dataUrl }) => ({ id, fileId, type, name, caption, table, timestamp: uploaded, dataUrl })) };
    }
    const g = params.g ? d.groups.find((x) => x.code === params.g) : null;
    const wishes = d.rsvps.filter((r) => r.message).sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 100).map(({ name, message, timestamp }) => ({ name, message, timestamp }));
    return { ok: true, slots: slotsInfo(d), group: g ? { code: g.code, name: g.name, side: g.side, slot: g.slot } : null, wishes };
  }

  const USHER_ACTIONS = ['usherWhoami', 'usherData', 'checkin', 'goodies', 'adminWalkin', 'giftLog', 'photosAdmin', 'setPhotoStatus'];
  const giftTotals = (d) => {
    const stock = d.config.gift_stock != null ? Number(d.config.gift_stock) : 1000;
    const given = (d.gifts || []).reduce((a, g) => a + g.count, 0);
    return { stock, given, remaining: stock - given };
  };
  function demoAdmin(b) {
    const d = db();
    const usher = b.key !== DEMO_ADMIN_KEY && USHER_ACTIONS.includes(b.action) ? (d.ushers || []).find((u) => u.token === b.usherToken && !u.revoked) : null;
    if (b.key !== DEMO_ADMIN_KEY && !usher) return { ok: false, error: 'UNAUTHORIZED' };
    switch (b.action) {
      case 'usherWhoami': return { ok: true, name: usher ? usher.name : 'Admin' };
      case 'usherData':
        return { ok: true, rsvps: d.rsvps.map((r) => ({ ...r, goodies: !!r.goodies })), gifts: giftTotals(d),
          giftEvents: (d.gifts || []).map(({ timestamp, count }) => ({ timestamp, count })), pendingPhotos: d.photos.filter((p) => p.status === 'pending').length };
      case 'setContent': d.config.content_json = JSON.stringify(b.content || null); save(d); return { ok: true };
      case 'giftLog': {
        d.gifts = d.gifts || [];
        const seen = new Set(d.gifts.map((g) => g.id));
        let added = 0;
        [].concat(b.events || []).forEach((e) => {
          const count = Math.max(-50, Math.min(50, parseInt(e.count, 10) || 0));
          if (!e.id || seen.has(e.id) || !count) return;
          d.gifts.push({ id: e.id, timestamp: e.ts || nowIso(), count, device: usher ? usher.name : 'Admin' }); seen.add(e.id); added++;
        });
        save(d);
        return { ok: true, added, gifts: giftTotals(d) };
      }
      case 'setGiftStock': d.config.gift_stock = Math.max(0, parseInt(b.stock, 10) || 0); save(d); return { ok: true, gifts: giftTotals(d) };
      case 'pairCode':
        d.config.pair_code = String(Math.floor(100000 + Math.random() * 900000)); d.config.pair_expires = Date.now() + 30 * 60e3; save(d);
        return { ok: true, code: d.config.pair_code, expires: new Date(d.config.pair_expires).toISOString() };
      case 'ushers': return { ok: true, ushers: (d.ushers || []).map(({ token, name, created, lastSeen, revoked }) => ({ token, name, created, lastSeen, revoked: !!revoked })) };
      case 'revokeUsher': (d.ushers || []).forEach((u) => { if (u.token === b.token) u.revoked = true; }); save(d); return { ok: true };
      case 'admin':
        return {
          ok: true, rsvps: d.rsvps, groups: d.groups, capacity: capacities(d), defaultCapacity: Number(d.config.default_capacity ?? C.defaultCapacity),
          checkinMode: d.config.checkin_mode || 'auto', checkinOpen: checkinOpen(d), twilioConfigured: false, reminderTrigger: false, reminderDaysBefore: 3,
          gifts: giftTotals(d), giftEvents: (d.gifts || []).map(({ timestamp, count, device }) => ({ timestamp, count, device }))
        };
      case 'addGroup': {
        const slug = clean(b.name, 60).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 14).replace(/^-+|-+$/g, '') || 'grp';
        const g = { code: slug + '-' + rid().slice(0, 4), name: clean(b.name, 60), side: b.side === 'bride' ? 'bride' : 'groom', slot: clean(b.slot, 10), note: clean(b.note, 200), created: nowIso() };
        d.groups.push(g); save(d);
        return { ok: true, group: g };
      }
      case 'deleteGroup': d.groups = d.groups.filter((g) => g.code !== b.code); save(d); return { ok: true };
      case 'deleteRsvp': d.rsvps = d.rsvps.filter((r) => r.id !== b.id); save(d); return { ok: true };
      case 'setCapacity':
        d.config[b.slot === 'default' ? 'default_capacity' : 'capacity_' + b.slot] = Math.max(0, parseInt(b.capacity, 10) || 0); save(d);
        return { ok: true };
      case 'checkin': {
        const r = d.rsvps.find((x) => x.id === b.id);
        if (!r) return { ok: false, error: 'NOT_FOUND' };
        if (b.value) markArrived(r, b.pax); else Object.assign(r, { checkedIn: false, checkInTime: '', arrivedPax: '' });
        save(d);
        return { ok: true, guest: guestInfo(r) };
      }
      case 'setCheckinMode': d.config.checkin_mode = b.mode; save(d); return { ok: true, checkinOpen: checkinOpen(d) };
      case 'goodies': {
        const r = d.rsvps.find((x) => x.id === b.id);
        if (!r) return { ok: false, error: 'NOT_FOUND' };
        r.goodies = b.value ? nowIso() : ''; save(d);
        return { ok: true, guest: guestInfo(r) };
      }
      case 'adminWalkin': {
        const name = clean(b.name, 100), phone = normPhone(b.phone);
        if (!name || (phone && phone.length < 9)) return { ok: false, error: 'INVALID' };
        let r = phone ? byPhone(d, phone) : null;
        const existing = !!r;
        if (!r) { r = { id: rid('w'), timestamp: nowIso(), name, phone, attending: 'yes', pax: clampPax(b.pax), side: b.side === 'bride' ? 'bride' : 'groom', relation: '', slot: '', group: '', message: '', walkIn: true }; d.rsvps.push(r); }
        markArrived(r, b.pax); save(d);
        return { ok: true, existing, guest: guestInfo(r) };
      }
      case 'photosAdmin': return { ok: true, photos: d.photos, albumUrl: '' };
      case 'setPhotoStatus': {
        const ids = [].concat(b.ids || b.id || []);
        d.photos.forEach((p) => { if (ids.includes(p.id) && p.fileId) p.status = b.status; }); save(d);
        return { ok: true };
      }
      case 'deletePhoto': d.photos = d.photos.filter((p) => p.id !== b.id); save(d); return { ok: true };
      case 'sendReminders': case 'testReminder': return { ok: false, error: 'TWILIO_NOT_CONFIGURED' };
    }
    return { ok: false, error: 'UNKNOWN_ACTION' };
  }

  // ---------------- Transport ----------------
  async function post(body) {
    // text/plain avoids a CORS preflight, which Apps Script doesn't support
    const res = await fetch(C.APPS_SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
    return res.json();
  }
  async function get(params) {
    return (await fetch(C.APPS_SCRIPT_URL + '?' + new URLSearchParams(params))).json();
  }
  const delay = (v) => new Promise((r) => setTimeout(() => r(v), 200));

  window.API = {
    DEMO,
    DEMO_ADMIN_KEY,
    normPhone,
    async publicData(groupCode) { return DEMO ? delay(demoGet({ action: 'public', g: groupCode || '' })) : get({ action: 'public', g: groupCode || '' }); },
    async photos() { return DEMO ? delay(demoGet({ action: 'photos' })) : get({ action: 'photos' }); },
    async content() { return DEMO ? delay(demoGet({ action: 'content' })) : get({ action: 'content' }); },
    async rsvp(data) { return DEMO ? delay(demoPublic.rsvp(data)) : post({ action: 'rsvp', data }); },
    // Public guest actions: lookup, guest, reconfirm, selfCheckin, walkin, photoInit, photoChunk
    async call(action, payload = {}) {
      return DEMO ? delay(demoPublic[action] ? demoPublic[action](payload) : { ok: false, error: 'UNKNOWN_ACTION' }) : post({ ...payload, action });
    },
    async admin(key, action = 'admin', payload = {}) {
      const body = { ...payload, key, action };
      return DEMO ? delay(demoAdmin(body)) : post(body);
    },
    // Paired usher devices (kaunter.html / guest pass scan): counter actions only
    usherToken: () => localStorage.getItem('wedding_usher_token') || '',
    async usher(action, payload = {}) {
      const body = { ...payload, action, usherToken: localStorage.getItem('wedding_usher_token') || '' };
      return DEMO ? delay(demoAdmin(body)) : post(body);
    }
  };
})();
