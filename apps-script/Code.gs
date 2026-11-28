/**
 * Wedding RSVP backend — Google Apps Script bound to a Google Sheet.
 * See README.md for deployment steps. Run `setup` once after pasting this file.
 */

// Keep in sync with `slots` in config.js
const SLOT_IDS = ['s1', 's2', 's3', 's4', 's5'];
const DEFAULT_CAPACITY = 200;
const MAX_PAX = 10;

const RSVP_HEADERS = ['id', 'timestamp', 'name', 'phone', 'attending', 'pax', 'side', 'relation', 'slot', 'group', 'message', 'checkedIn', 'checkInTime'];
const GROUP_HEADERS = ['code', 'name', 'side', 'slot', 'note', 'created'];
const CONFIG_HEADERS = ['key', 'value'];

function setup() {
  sheet_('RSVP', RSVP_HEADERS);
  sheet_('Groups', GROUP_HEADERS);
  sheet_('Config', CONFIG_HEADERS);
  if (getConfig_().default_capacity === undefined) setConfig_('default_capacity', DEFAULT_CAPACITY);
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('ADMIN_KEY')) props.setProperty('ADMIN_KEY', Utilities.getUuid().slice(0, 12));
  Logger.log('Dashboard admin key: ' + props.getProperty('ADMIN_KEY'));
}

// ---------------- HTTP ----------------
function doGet(e) {
  try {
    const p = (e && e.parameter) || {};
    if (!p.action || p.action === 'public') return json_(publicData_(p.g));
    return json_({ ok: false, error: 'UNKNOWN_ACTION' });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents);
    if (body.action === 'rsvp') return json_(rsvp_(body.data || {}));
    if (!body.key || body.key !== PropertiesService.getScriptProperties().getProperty('ADMIN_KEY')) {
      return json_({ ok: false, error: 'UNAUTHORIZED' });
    }
    switch (body.action) {
      case 'admin': return json_(adminData_());
      case 'addGroup': return json_(addGroup_(body));
      case 'deleteGroup': return json_(deleteRow_('Groups', GROUP_HEADERS, 'code', body.code));
      case 'deleteRsvp': return json_(deleteRow_('RSVP', RSVP_HEADERS, 'id', body.id));
      case 'setCapacity': return json_(setCapacity_(body));
      case 'checkin': return json_(checkin_(body));
    }
    return json_({ ok: false, error: 'UNKNOWN_ACTION' });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

// ---------------- Actions ----------------
function publicData_(code) {
  const rsvps = read_('RSVP', RSVP_HEADERS);
  const g = code ? read_('Groups', GROUP_HEADERS).find(function (x) { return String(x.code) === String(code); }) : null;
  const wishes = rsvps
    .filter(function (r) { return r.message; })
    .sort(function (a, b) { return String(b.timestamp).localeCompare(String(a.timestamp)); })
    .slice(0, 100)
    .map(function (r) { return { name: r.name, message: r.message, timestamp: r.timestamp }; });
  return {
    ok: true,
    slots: slotsInfo_(rsvps),
    group: g ? { code: g.code, name: g.name, side: g.side, slot: g.slot } : null,
    wishes: wishes
  };
}

function rsvp_(d) {
  const name = clean_(d.name, 100);
  const phone = normPhone_(d.phone);
  if (!name || phone.length < 9) return { ok: false, error: 'INVALID' };
  const attending = d.attending === 'no' ? 'no' : 'yes';
  const pax = attending === 'yes' ? Math.min(MAX_PAX, Math.max(1, parseInt(d.pax, 10) || 1)) : 0;
  const slot = attending === 'yes' ? String(d.slot || '') : '';
  if (attending === 'yes' && SLOT_IDS.indexOf(slot) < 0) return { ok: false, error: 'INVALID_SLOT' };

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_('RSVP', RSVP_HEADERS);
    const rsvps = read_('RSVP', RSVP_HEADERS);
    const existing = rsvps.find(function (r) { return normPhone_(r.phone) === phone; });
    if (attending === 'yes') {
      const cap = capacities_(getConfig_())[slot];
      const used = usage_(rsvps, existing && existing.id)[slot];
      if (used + pax > cap) return { ok: false, error: 'SLOT_FULL', slots: slotsInfo_(rsvps) };
    }
    const id = existing ? existing.id : 'r' + Utilities.getUuid().slice(0, 8);
    const row = [
      id, new Date().toISOString(), name, "'" + phone, attending, pax,
      d.side === 'bride' ? 'bride' : 'groom', clean_(d.relation, 40), slot, clean_(d.group, 40), clean_(d.message, 500),
      existing ? existing.checkedIn : false, existing ? existing.checkInTime : ''
    ];
    if (existing) sh.getRange(existing._row, 1, 1, row.length).setValues([row]);
    else sh.appendRow(row);
    return { ok: true, id: id, updated: !!existing };
  } finally {
    lock.releaseLock();
  }
}

function adminData_() {
  const cfg = getConfig_();
  const strip = function (o) { const c = Object.assign({}, o); delete c._row; return c; };
  return {
    ok: true,
    rsvps: read_('RSVP', RSVP_HEADERS).map(function (r) { const c = strip(r); c.id = String(c.id); c.phone = String(c.phone); return c; }),
    groups: read_('Groups', GROUP_HEADERS).map(strip),
    capacity: capacities_(cfg),
    defaultCapacity: Number(cfg.default_capacity) || DEFAULT_CAPACITY
  };
}

function addGroup_(b) {
  const name = clean_(b.name, 60);
  if (!name) return { ok: false, error: 'INVALID' };
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 14).replace(/^-+|-+$/g, '') || 'grp';
  const g = {
    code: slug + '-' + Utilities.getUuid().slice(0, 4),
    name: name,
    side: b.side === 'bride' ? 'bride' : 'groom',
    slot: SLOT_IDS.indexOf(b.slot) >= 0 ? b.slot : '',
    note: clean_(b.note, 200),
    created: new Date().toISOString()
  };
  sheet_('Groups', GROUP_HEADERS).appendRow(GROUP_HEADERS.map(function (h) { return g[h]; }));
  return { ok: true, group: g };
}

function deleteRow_(sheetName, headers, field, value) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const row = read_(sheetName, headers).find(function (r) { return String(r[field]) === String(value); });
    if (!row) return { ok: false, error: 'NOT_FOUND' };
    sheet_(sheetName, headers).deleteRow(row._row);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function setCapacity_(b) {
  const n = Math.max(0, parseInt(b.capacity, 10) || 0);
  if (b.slot === 'default') setConfig_('default_capacity', n);
  else if (SLOT_IDS.indexOf(b.slot) >= 0) setConfig_('capacity_' + b.slot, n);
  else return { ok: false, error: 'INVALID_SLOT' };
  return { ok: true };
}

function checkin_(b) {
  const row = read_('RSVP', RSVP_HEADERS).find(function (r) { return String(r.id) === String(b.id); });
  if (!row) return { ok: false, error: 'NOT_FOUND' };
  const time = b.value ? new Date().toISOString() : '';
  sheet_('RSVP', RSVP_HEADERS).getRange(row._row, RSVP_HEADERS.indexOf('checkedIn') + 1, 1, 2).setValues([[!!b.value, time]]);
  return { ok: true, checkInTime: time };
}

// ---------------- Helpers ----------------
function sheet_(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(headers);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, headers.length).setFontWeight('bold');
  }
  return sh;
}

function read_(name, headers) {
  const values = sheet_(name, headers).getDataRange().getValues();
  const head = values.shift() || headers;
  return values.map(function (r, i) {
    const o = { _row: i + 2 };
    head.forEach(function (h, j) { o[h] = r[j] instanceof Date ? r[j].toISOString() : r[j]; });
    return o;
  });
}

function getConfig_() {
  const o = {};
  read_('Config', CONFIG_HEADERS).forEach(function (r) { if (r.key) o[r.key] = r.value; });
  return o;
}

function setConfig_(key, value) {
  const row = read_('Config', CONFIG_HEADERS).find(function (r) { return r.key === key; });
  const sh = sheet_('Config', CONFIG_HEADERS);
  if (row) sh.getRange(row._row, 2).setValue(value);
  else sh.appendRow([key, value]);
}

function capacities_(cfg) {
  const def = cfg.default_capacity !== undefined && cfg.default_capacity !== '' ? Number(cfg.default_capacity) : DEFAULT_CAPACITY;
  const o = {};
  SLOT_IDS.forEach(function (s) {
    const v = cfg['capacity_' + s];
    o[s] = v !== undefined && v !== '' ? Number(v) : def;
  });
  return o;
}

function usage_(rsvps, excludeId) {
  const o = {};
  SLOT_IDS.forEach(function (s) { o[s] = 0; });
  rsvps.forEach(function (r) {
    if (r.attending === 'yes' && r.id !== excludeId && o[r.slot] !== undefined) o[r.slot] += Number(r.pax) || 0;
  });
  return o;
}

function slotsInfo_(rsvps) {
  const cap = capacities_(getConfig_());
  const used = usage_(rsvps || read_('RSVP', RSVP_HEADERS));
  const o = {};
  SLOT_IDS.forEach(function (s) { o[s] = { used: used[s], capacity: cap[s] }; });
  return o;
}

function normPhone_(p) {
  let s = String(p || '').replace(/\D/g, '');
  if (s.indexOf('60') === 0) s = '0' + s.slice(2);
  return s;
}

// Trims, limits length and neutralises spreadsheet formula injection
function clean_(v, n) {
  const s = String(v == null ? '' : v).trim().slice(0, n);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
