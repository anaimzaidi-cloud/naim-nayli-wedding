// API layer: talks to Google Apps Script, or falls back to a localStorage demo backend.
(function () {
  const C = window.WEDDING;
  const DEMO = !C.APPS_SCRIPT_URL;
  const LS_KEY = 'wedding_demo_db_v1';
  const DEMO_ADMIN_KEY = 'demo';

  const normPhone = (p) => {
    let s = String(p || '').replace(/\D/g, '');
    if (s.startsWith('60')) s = '0' + s.slice(2);
    return s;
  };
  const clean = (v, n) => String(v == null ? '' : v).trim().slice(0, n);

  // ---------------- Demo backend ----------------
  const db = () => JSON.parse(localStorage.getItem(LS_KEY) || '{"rsvps":[],"groups":[],"config":{}}');
  const save = (d) => localStorage.setItem(LS_KEY, JSON.stringify(d));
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
  const rid = () => Math.random().toString(36).slice(2, 10);

  const demo = {
    publicData(code) {
      const d = db();
      const g = code ? d.groups.find((x) => x.code === code) : null;
      const wishes = d.rsvps.filter((r) => r.message).sort((a, b) => b.timestamp.localeCompare(a.timestamp))
        .slice(0, 100).map(({ name, message, timestamp }) => ({ name, message, timestamp }));
      return { ok: true, slots: slotsInfo(d), group: g ? { code: g.code, name: g.name, side: g.side, slot: g.slot } : null, wishes };
    },
    rsvp(data) {
      const d = db();
      const name = clean(data.name, 100), phone = normPhone(data.phone);
      if (!name || phone.length < 9) return { ok: false, error: 'INVALID' };
      const attending = data.attending === 'no' ? 'no' : 'yes';
      const pax = attending === 'yes' ? Math.min(C.maxPax, Math.max(1, parseInt(data.pax, 10) || 1)) : 0;
      const slot = attending === 'yes' ? String(data.slot || '') : '';
      if (attending === 'yes' && !C.slots.some((s) => s.id === slot)) return { ok: false, error: 'INVALID_SLOT' };
      const existing = d.rsvps.find((r) => normPhone(r.phone) === phone);
      if (attending === 'yes' && usage(d.rsvps, existing && existing.id)[slot] + pax > capacities(d)[slot]) {
        return { ok: false, error: 'SLOT_FULL', slots: slotsInfo(d) };
      }
      const row = {
        id: existing ? existing.id : rid(), timestamp: new Date().toISOString(), name, phone, attending, pax,
        side: data.side === 'bride' ? 'bride' : 'groom', relation: clean(data.relation, 40), slot,
        group: clean(data.group, 40), message: clean(data.message, 500),
        checkedIn: existing ? existing.checkedIn : false, checkInTime: existing ? existing.checkInTime : ''
      };
      if (existing) Object.assign(existing, row); else d.rsvps.push(row);
      save(d);
      return { ok: true, id: row.id, updated: !!existing };
    },
    admin(body) {
      if (body.key !== DEMO_ADMIN_KEY) return { ok: false, error: 'UNAUTHORIZED' };
      const d = db();
      switch (body.action) {
        case 'admin':
          return { ok: true, rsvps: d.rsvps, groups: d.groups, capacity: capacities(d), defaultCapacity: Number(d.config.default_capacity ?? C.defaultCapacity) };
        case 'addGroup': {
          const slug = clean(body.name, 60).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 14).replace(/^-+|-+$/g, '') || 'grp';
          const g = { code: slug + '-' + rid().slice(0, 4), name: clean(body.name, 60), side: body.side === 'bride' ? 'bride' : 'groom', slot: clean(body.slot, 10), note: clean(body.note, 200), created: new Date().toISOString() };
          d.groups.push(g); save(d);
          return { ok: true, group: g };
        }
        case 'deleteGroup': d.groups = d.groups.filter((g) => g.code !== body.code); save(d); return { ok: true };
        case 'deleteRsvp': d.rsvps = d.rsvps.filter((r) => r.id !== body.id); save(d); return { ok: true };
        case 'setCapacity': {
          const n = Math.max(0, parseInt(body.capacity, 10) || 0);
          d.config[body.slot === 'default' ? 'default_capacity' : 'capacity_' + body.slot] = n; save(d);
          return { ok: true };
        }
        case 'checkin': {
          const r = d.rsvps.find((x) => x.id === body.id);
          if (!r) return { ok: false, error: 'NOT_FOUND' };
          r.checkedIn = !!body.value; r.checkInTime = body.value ? new Date().toISOString() : ''; save(d);
          return { ok: true, checkInTime: r.checkInTime };
        }
      }
      return { ok: false, error: 'UNKNOWN_ACTION' };
    }
  };

  // ---------------- Live backend ----------------
  async function post(body) {
    // text/plain avoids a CORS preflight, which Apps Script doesn't support
    const res = await fetch(C.APPS_SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
    return res.json();
  }
  const delay = (v) => new Promise((r) => setTimeout(() => r(v), 250));

  window.API = {
    DEMO,
    DEMO_ADMIN_KEY,
    normPhone,
    async publicData(groupCode) {
      if (DEMO) return delay(demo.publicData(groupCode));
      const url = C.APPS_SCRIPT_URL + '?' + new URLSearchParams({ action: 'public', g: groupCode || '' });
      return (await fetch(url)).json();
    },
    async rsvp(data) { return DEMO ? delay(demo.rsvp(data)) : post({ action: 'rsvp', data }); },
    async admin(key, action = 'admin', payload = {}) {
      const body = { ...payload, key, action };
      return DEMO ? delay(demo.admin(body)) : post(body);
    }
  };
})();
