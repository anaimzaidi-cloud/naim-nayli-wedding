/**
 * Wedding backend — Google Apps Script bound to a Google Sheet.
 * RSVP, arrival check-in, reconfirmation, photo album (Google Drive) and WhatsApp reminders (Twilio).
 * See README.md for deployment steps. Run `setup` once after pasting/updating this file.
 */

// ---- Keep in sync with config.js ----
const SLOT_IDS = ['s1', 's2', 's3', 's4', 's5'];
const SLOT_LABELS = {
  s1: '11.00 pagi – 12.00 tengah hari', s2: '12.00 tengah hari – 1.00 petang', s3: '1.00 – 2.00 petang',
  s4: '2.00 – 3.00 petang', s5: '3.00 – 4.00 petang'
};
const EVENT_DATE = '2027-06-05';
const COUPLE = 'Naim & Nayli';
// -------------------------------------

const DEFAULT_CAPACITY = 200;
const MAX_PAX = 10;
const TZ = 'Asia/Kuala_Lumpur';
const REMINDER_DAYS_BEFORE = 3;
const REMINDER_BATCH = 80;
const PHOTO_LIMITS = { image: 5, video: 1 };
const PHOTO_MAX_BYTES = { image: 15 * 1024 * 1024, video: 150 * 1024 * 1024 };
const ALBUM_FOLDER_NAME = 'Naim & Nayli — Wedding Album';

const RSVP_HEADERS = ['id', 'timestamp', 'name', 'phone', 'attending', 'pax', 'side', 'relation', 'slot', 'group', 'message',
  'checkedIn', 'checkInTime', 'arrivedPax', 'walkIn', 'reconfirm', 'reconfirmTime', 'reminderSent', 'reminderStatus', 'goodies', 'confirmSent'];
const GROUP_HEADERS = ['code', 'name', 'side', 'slot', 'note', 'created'];
const CONFIG_HEADERS = ['key', 'value'];
const USHER_HEADERS = ['token', 'name', 'deviceId', 'created', 'lastSeen', 'revoked'];
const USHER_ACTIONS = ['usherWhoami', 'usherData', 'checkin', 'goodies', 'adminWalkin', 'giftLog', 'photosAdmin', 'setPhotoStatus'];
const CONTENT_MAX_CHARS = 45000; // story, programme, menu & floor plan edited from the dashboard (one Config cell)
// Door gift tally: one gift per person handed out at the entrance = headcount through the door
const GIFT_HEADERS = ['id', 'timestamp', 'count', 'device'];
const DEFAULT_GIFT_STOCK = 1000;
const PAIR_MINUTES = 30;
const PHOTO_HEADERS = ['id', 'timestamp', 'deviceId', 'name', 'phone', 'caption', 'table', 'type', 'mime', 'size', 'status', 'fileId', 'session', 'uploaded', 'guestId'];

/** Run once (and again after updating this file) to create sheets, album folder and authorise permissions. */
function setup() {
  sheet_('RSVP', RSVP_HEADERS);
  sheet_('Groups', GROUP_HEADERS);
  sheet_('Config', CONFIG_HEADERS);
  sheet_('Photos', PHOTO_HEADERS);
  sheet_('Ushers', USHER_HEADERS);
  sheet_('Gifts', GIFT_HEADERS);
  if (getConfig_().default_capacity === undefined) setConfig_('default_capacity', DEFAULT_CAPACITY);
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('ADMIN_KEY')) props.setProperty('ADMIN_KEY', Utilities.getUuid().slice(0, 12));
  const folder = albumFolder_();
  ScriptApp.getOAuthToken();
  UrlFetchApp.getRequest('https://api.twilio.com');
  Logger.log('Dashboard admin key: ' + props.getProperty('ADMIN_KEY'));
  Logger.log('Photo album folder: ' + folder.getUrl());
}

/** Run once to send WhatsApp reminders automatically (checks hourly, sends from 3 days before the event). */
function installReminderTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'sendScheduledReminders') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('sendScheduledReminders').timeBased().everyHours(1).create();
  Logger.log('Reminder trigger installed.');
}

function sendScheduledReminders() {
  const today = today_();
  const start = Utilities.formatDate(new Date(new Date(EVENT_DATE + 'T12:00:00+08:00').getTime() - REMINDER_DAYS_BEFORE * 864e5), TZ, 'yyyy-MM-dd');
  if (today < start || today >= EVENT_DATE) return;
  const res = sendReminders_({});
  Logger.log(JSON.stringify(res));
}

// ---------------- HTTP ----------------
function doGet(e) {
  try {
    const p = (e && e.parameter) || {};
    if (!p.action || p.action === 'public') return json_(publicData_(p.g));
    if (p.action === 'photos') return json_(publicPhotos_());
    if (p.action === 'content') return json_(getContent_());
    return json_({ ok: false, error: 'UNKNOWN_ACTION' });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    const b = JSON.parse(e.postData.contents);
    switch (b.action) {
      case 'rsvp': return json_(rsvp_(b.data || {}));
      case 'lookup': return json_(lookup_(b));
      case 'guest': return json_(guest_(b));
      case 'reconfirm': return json_(reconfirm_(b));
      case 'selfCheckin': return json_(selfCheckin_(b));
      case 'walkin': return json_(walkin_(b));
      case 'photoInit': return json_(photoInit_(b));
      case 'photoChunk': return json_(photoChunk_(b));
      case 'usherPair': return json_(usherPair_(b));
    }
    const isAdmin = !!b.key && b.key === PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
    // Paired usher devices may only do counter work (never settings, deletes or reminders)
    const usher = !isAdmin && USHER_ACTIONS.indexOf(b.action) >= 0 ? findUsher_(b.usherToken) : null;
    if (!isAdmin && !usher) return json_({ ok: false, error: 'UNAUTHORIZED' });
    switch (b.action) {
      case 'usherWhoami': return json_({ ok: true, name: usher ? usher.name : 'Admin' });
      case 'usherData': return json_(usherData_(usher));
      case 'giftLog': return json_(giftLog_(b, usher));
      case 'setGiftStock': return json_(setGiftStock_(b));
      case 'setContent': return json_(setContent_(b));
      case 'pairCode': return json_(pairCode_());
      case 'ushers': return json_(listUshers_());
      case 'revokeUsher': return json_(revokeUsher_(b));
      case 'admin': return json_(adminData_(b));
      case 'addGroup': return json_(addGroup_(b));
      case 'deleteGroup': return json_(deleteRow_('Groups', GROUP_HEADERS, 'code', b.code));
      case 'deleteRsvp': return json_(deleteRow_('RSVP', RSVP_HEADERS, 'id', b.id));
      case 'setCapacity': return json_(setCapacity_(b));
      case 'checkin': return json_(checkin_(b));
      case 'goodies': return json_(goodies_(b));
      case 'adminWalkin': return json_(adminWalkin_(b));
      case 'setCheckinMode': return json_(setCheckinMode_(b));
      case 'photosAdmin': return json_(photosAdmin_());
      case 'setPhotoStatus': return json_(setPhotoStatus_(b));
      case 'deletePhoto': return json_(deletePhoto_(b));
      case 'sendReminders': return json_(sendReminders_(b));
      case 'testReminder': return json_(testReminder_(b));
    }
    return json_({ ok: false, error: 'UNKNOWN_ACTION' });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

// ---------------- RSVP ----------------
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
  const pax = attending === 'yes' ? clampPax_(d.pax) : 0;
  const slot = attending === 'yes' ? String(d.slot || '') : '';
  if (attending === 'yes' && SLOT_IDS.indexOf(slot) < 0) return { ok: false, error: 'INVALID_SLOT' };

  const res = withLock_(function () {
    const rsvps = read_('RSVP', RSVP_HEADERS);
    const existing = findByPhone_(rsvps, phone);
    if (attending === 'yes') {
      const cap = capacities_(getConfig_())[slot];
      const used = usage_(rsvps, existing && existing.id)[slot];
      if (used + pax > cap) return { ok: false, error: 'SLOT_FULL', slots: slotsInfo_(rsvps) };
    }
    const row = Object.assign({}, existing || {}, {
      id: existing ? existing.id : newId_('r'), timestamp: now_(), name: name, phone: phone, attending: attending, pax: pax,
      side: d.side === 'bride' ? 'bride' : 'groom', relation: clean_(d.relation, 40), slot: slot,
      group: clean_(d.group, 40), message: clean_(d.message, 500)
    });
    if (!existing) { row.checkedIn = false; row.walkIn = false; }
    writeObj_('RSVP', RSVP_HEADERS, row, existing && existing._row);
    const rowNum = existing ? existing._row : sheet_('RSVP', RSVP_HEADERS).getLastRow();
    return { ok: true, id: row.id, updated: !!existing, _row: rowNum, _send: attending === 'yes' && !row.confirmSent ? row : null };
  });
  // WhatsApp confirmation + reception pass right away (outside the lock; only once per guest)
  if (res.ok && res._send) {
    try {
      const sent = sendConfirmation_(res._send);
      if (sent) setFields_('RSVP', RSVP_HEADERS, res._row, { confirmSent: sent.ok ? now_() : '', reminderStatus: sent.ok ? '' : 'confirm error: ' + sent.error });
      res.whatsapp = !!(sent && sent.ok);
    } catch (e) { res.whatsapp = false; }
  }
  delete res._send; delete res._row;
  return res;
}

function sendConfirmation_(r) {
  const cfg = twilio_();
  if (!cfg || !getConfig_().site_url) return null;
  return sendWhatsApp_(cfg, r.phone, r.name, SLOT_LABELS[r.slot], reminderLink_(r), 'confirm');
}

// ---------------- Event-hub content (story, programme, menu, floor plan) ----------------
function getContent_() {
  const raw = getConfig_().content_json;
  try { return { ok: true, content: raw ? JSON.parse(raw) : null }; } catch (e) { return { ok: true, content: null }; }
}

function setContent_(b) {
  const json = JSON.stringify(b.content || null);
  if (json.length > CONTENT_MAX_CHARS) return { ok: false, error: 'TOO_LARGE' };
  setConfig_('content_json', json);
  return { ok: true };
}

// ---------------- Guest self-service ----------------
function guestInfo_(r) {
  return {
    id: String(r.id), name: r.name, attending: r.attending, pax: Number(r.pax) || 0, slot: r.slot, slotLabel: SLOT_LABELS[r.slot] || '',
    side: r.side, checkedIn: truthy_(r.checkedIn), checkInTime: r.checkInTime || '', arrivedPax: Number(r.arrivedPax) || 0,
    reconfirm: r.reconfirm || '', walkIn: truthy_(r.walkIn), goodies: !!r.goodies
  };
}

function lookup_(b) {
  const phone = normPhone_(b.phone);
  if (phone.length < 9) return { ok: false, error: 'INVALID' };
  const r = findByPhone_(read_('RSVP', RSVP_HEADERS), phone);
  return r ? { ok: true, guest: guestInfo_(r), checkinOpen: isCheckinOpen_() } : { ok: false, error: 'NOT_FOUND', checkinOpen: isCheckinOpen_() };
}

function guest_(b) {
  const r = findById_(read_('RSVP', RSVP_HEADERS), b.id);
  return r ? { ok: true, guest: guestInfo_(r), checkinOpen: isCheckinOpen_() } : { ok: false, error: 'NOT_FOUND' };
}

function reconfirm_(b) {
  const value = b.value === 'no' ? 'no' : 'yes';
  return withLock_(function () {
    const r = findById_(read_('RSVP', RSVP_HEADERS), b.id);
    if (!r) return { ok: false, error: 'NOT_FOUND' };
    const f = { reconfirm: value, reconfirmTime: now_() };
    if (value === 'no') f.attending = 'no';
    if (value === 'yes' && r.attending === 'no' && r.slot) f.attending = 'yes';
    setFields_('RSVP', RSVP_HEADERS, r._row, f);
    return { ok: true, guest: guestInfo_(Object.assign(r, f)) };
  });
}

function selfCheckin_(b) {
  if (!isCheckinOpen_()) return { ok: false, error: 'CHECKIN_CLOSED' };
  return withLock_(function () {
    const rsvps = read_('RSVP', RSVP_HEADERS);
    const r = b.id ? findById_(rsvps, b.id) : findByPhone_(rsvps, normPhone_(b.phone));
    if (!r) return { ok: false, error: 'NOT_FOUND' };
    const f = markArrived_(r, b.pax);
    setFields_('RSVP', RSVP_HEADERS, r._row, f);
    return { ok: true, guest: guestInfo_(Object.assign(r, f)) };
  });
}

function walkin_(b) {
  if (!isCheckinOpen_()) return { ok: false, error: 'CHECKIN_CLOSED' };
  const name = clean_(b.name, 100), phone = normPhone_(b.phone);
  if (!name || phone.length < 9) return { ok: false, error: 'INVALID' };
  return withLock_(function () {
    const rsvps = read_('RSVP', RSVP_HEADERS);
    const existing = findByPhone_(rsvps, phone);
    if (existing) {
      const f = markArrived_(existing, b.pax);
      setFields_('RSVP', RSVP_HEADERS, existing._row, f);
      return { ok: true, guest: guestInfo_(Object.assign(existing, f)) };
    }
    const pax = clampPax_(b.pax);
    const row = {
      id: newId_('w'), timestamp: now_(), name: name, phone: phone, attending: 'yes', pax: pax,
      side: b.side === 'bride' ? 'bride' : 'groom', relation: clean_(b.relation, 40), slot: '', group: '', message: '',
      checkedIn: true, checkInTime: now_(), arrivedPax: pax, walkIn: true
    };
    writeObj_('RSVP', RSVP_HEADERS, row);
    return { ok: true, guest: guestInfo_(row) };
  });
}

/** Usher counter: register + check in a guest on the spot (works any time, phone optional). */
function adminWalkin_(b) {
  const name = clean_(b.name, 100), phone = normPhone_(b.phone);
  if (!name || (phone && phone.length < 9)) return { ok: false, error: 'INVALID' };
  return withLock_(function () {
    const existing = phone ? findByPhone_(read_('RSVP', RSVP_HEADERS), phone) : null;
    if (existing) {
      const f = markArrived_(existing, b.pax);
      setFields_('RSVP', RSVP_HEADERS, existing._row, f);
      return { ok: true, existing: true, guest: guestInfo_(Object.assign(existing, f)) };
    }
    const pax = clampPax_(b.pax);
    const row = {
      id: newId_('w'), timestamp: now_(), name: name, phone: phone, attending: 'yes', pax: pax,
      side: b.side === 'bride' ? 'bride' : 'groom', relation: clean_(b.relation, 40), slot: '', group: '', message: '',
      checkedIn: true, checkInTime: now_(), arrivedPax: pax, walkIn: true
    };
    writeObj_('RSVP', RSVP_HEADERS, row);
    return { ok: true, guest: guestInfo_(row) };
  });
}

function goodies_(b) {
  return withLock_(function () {
    const r = findById_(read_('RSVP', RSVP_HEADERS), b.id);
    if (!r) return { ok: false, error: 'NOT_FOUND' };
    const f = { goodies: b.value ? now_() : '' };
    setFields_('RSVP', RSVP_HEADERS, r._row, f);
    return { ok: true, guest: guestInfo_(Object.assign(r, f)) };
  });
}

function markArrived_(r, pax) {
  const f = { checkedIn: true, arrivedPax: clampPax_(pax || r.pax) };
  if (!truthy_(r.checkedIn)) f.checkInTime = now_();
  if (r.attending !== 'yes') f.attending = 'yes';
  return f;
}

function isCheckinOpen_() {
  const mode = getConfig_().checkin_mode || 'auto';
  if (mode === 'open') return true;
  if (mode === 'closed') return false;
  return today_() === EVENT_DATE;
}

// ---------------- Admin ----------------
function adminData_(b) {
  const cfg = getConfig_();
  if (b.siteUrl && /^https:\/\//.test(b.siteUrl) && cfg.site_url !== b.siteUrl) setConfig_('site_url', b.siteUrl);
  const props = PropertiesService.getScriptProperties();
  const strip = function (o) { const c = Object.assign({}, o); delete c._row; delete c.session; return c; };
  return {
    ok: true,
    rsvps: read_('RSVP', RSVP_HEADERS).map(function (r) {
      const c = strip(r); c.id = String(c.id); c.phone = String(c.phone);
      c.checkedIn = truthy_(c.checkedIn); c.walkIn = truthy_(c.walkIn); return c;
    }),
    groups: read_('Groups', GROUP_HEADERS).map(strip),
    capacity: capacities_(cfg),
    defaultCapacity: Number(cfg.default_capacity) || DEFAULT_CAPACITY,
    checkinMode: cfg.checkin_mode || 'auto',
    checkinOpen: isCheckinOpen_(),
    twilioConfigured: !!(props.getProperty('TWILIO_ACCOUNT_SID') && props.getProperty('TWILIO_AUTH_TOKEN') && props.getProperty('TWILIO_WHATSAPP_FROM')),
    reminderTrigger: ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'sendScheduledReminders'; }),
    reminderDaysBefore: REMINDER_DAYS_BEFORE,
    gifts: giftTotals_(),
    giftEvents: read_('Gifts', GIFT_HEADERS).map(function (g) { return { timestamp: g.timestamp, count: Number(g.count) || 0, device: g.device }; })
  };
}

function addGroup_(b) {
  const name = clean_(b.name, 60);
  if (!name) return { ok: false, error: 'INVALID' };
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 14).replace(/^-+|-+$/g, '') || 'grp';
  const g = {
    code: slug + '-' + Utilities.getUuid().slice(0, 4), name: name, side: b.side === 'bride' ? 'bride' : 'groom',
    slot: SLOT_IDS.indexOf(b.slot) >= 0 ? b.slot : '', note: clean_(b.note, 200), created: now_()
  };
  writeObj_('Groups', GROUP_HEADERS, g);
  return { ok: true, group: g };
}

function deleteRow_(sheetName, headers, field, value) {
  return withLock_(function () {
    const row = read_(sheetName, headers).find(function (r) { return String(r[field]) === String(value); });
    if (!row) return { ok: false, error: 'NOT_FOUND' };
    sheet_(sheetName, headers).deleteRow(row._row);
    return { ok: true };
  });
}

function setCapacity_(b) {
  const n = Math.max(0, parseInt(b.capacity, 10) || 0);
  if (b.slot === 'default') setConfig_('default_capacity', n);
  else if (SLOT_IDS.indexOf(b.slot) >= 0) setConfig_('capacity_' + b.slot, n);
  else return { ok: false, error: 'INVALID_SLOT' };
  return { ok: true };
}

function checkin_(b) {
  return withLock_(function () {
    const r = findById_(read_('RSVP', RSVP_HEADERS), b.id);
    if (!r) return { ok: false, error: 'NOT_FOUND' };
    const f = b.value ? markArrived_(r, b.pax) : { checkedIn: false, checkInTime: '', arrivedPax: '' };
    setFields_('RSVP', RSVP_HEADERS, r._row, f);
    return { ok: true, guest: guestInfo_(Object.assign(r, f)) };
  });
}

function setCheckinMode_(b) {
  if (['auto', 'open', 'closed'].indexOf(b.mode) < 0) return { ok: false, error: 'INVALID' };
  setConfig_('checkin_mode', b.mode);
  return { ok: true, checkinOpen: isCheckinOpen_() };
}

// ---------------- Usher devices ----------------
/** Admin: create a 6-digit pairing code (valid PAIR_MINUTES, several devices may use it). */
function pairCode_() {
  const props = PropertiesService.getScriptProperties();
  const code = String(Math.floor(100000 + Math.random() * 900000));
  props.setProperty('PAIR_CODE', code);
  props.setProperty('PAIR_EXPIRES', String(Date.now() + PAIR_MINUTES * 60e3));
  props.setProperty('PAIR_FAILS', '0');
  return { ok: true, code: code, expires: new Date(Date.now() + PAIR_MINUTES * 60e3).toISOString() };
}

function usherPair_(b) {
  const props = PropertiesService.getScriptProperties();
  return withLock_(function () {
    const code = props.getProperty('PAIR_CODE');
    const valid = code && Number(props.getProperty('PAIR_EXPIRES')) > Date.now();
    if (!valid || String(b.code || '').trim() !== code) {
      // Brute-force guard: 10 wrong attempts kill the current code
      const fails = Number(props.getProperty('PAIR_FAILS') || 0) + 1;
      props.setProperty('PAIR_FAILS', String(fails));
      if (fails >= 10) props.deleteProperty('PAIR_CODE');
      return { ok: false, error: valid ? 'BAD_CODE' : 'CODE_EXPIRED' };
    }
    const name = clean_(b.name, 40) || 'Usher';
    const token = 'u' + Utilities.getUuid().replace(/-/g, '');
    writeObj_('Ushers', USHER_HEADERS, { token: token, name: name, deviceId: clean_(b.deviceId, 64), created: now_(), lastSeen: now_(), revoked: '' });
    return { ok: true, token: token, name: name };
  });
}

function findUsher_(token) {
  if (!token) return null;
  const u = read_('Ushers', USHER_HEADERS).find(function (x) { return x.token === token && !x.revoked; });
  return u || null;
}

function usherData_(usher) {
  if (usher && (!usher.lastSeen || Date.now() - new Date(usher.lastSeen).getTime() > 5 * 60e3)) {
    setFields_('Ushers', USHER_HEADERS, usher._row, { lastSeen: now_() });
  }
  return {
    ok: true,
    rsvps: read_('RSVP', RSVP_HEADERS).map(function (r) {
      return { id: String(r.id), name: r.name, phone: String(r.phone || ''), attending: r.attending, pax: Number(r.pax) || 0, slot: r.slot,
        checkedIn: truthy_(r.checkedIn), arrivedPax: Number(r.arrivedPax) || 0, walkIn: truthy_(r.walkIn), goodies: !!r.goodies, reconfirm: r.reconfirm || '' };
    }),
    gifts: giftTotals_(),
    giftEvents: read_('Gifts', GIFT_HEADERS).map(function (g) { return { timestamp: g.timestamp, count: Number(g.count) || 0 }; }),
    pendingPhotos: read_('Photos', PHOTO_HEADERS).filter(function (p) { return p.status === 'pending'; }).length
  };
}

// ---------------- Door gift tally ----------------
function giftTotals_() {
  const cfg = getConfig_();
  const stock = cfg.gift_stock !== undefined && cfg.gift_stock !== '' ? Number(cfg.gift_stock) : DEFAULT_GIFT_STOCK;
  const given = read_('Gifts', GIFT_HEADERS).reduce(function (a, g) { return a + (Number(g.count) || 0); }, 0);
  return { stock: stock, given: given, remaining: stock - given };
}

/**
 * Usher taps "3" = 3 gifts handed out (3 people through the door). Events come in batches from the
 * tablet's offline queue; each has a client-generated id so retries are never double counted.
 * Undo = an event with a negative count.
 */
function giftLog_(b, usher) {
  const events = [].concat(b.events || []).slice(0, 200);
  return withLock_(function () {
    const seen = {};
    read_('Gifts', GIFT_HEADERS).forEach(function (g) { seen[g.id] = true; });
    const device = usher ? usher.name : 'Admin';
    let added = 0;
    events.forEach(function (e) {
      const id = String(e.id || '');
      const count = Math.max(-50, Math.min(50, parseInt(e.count, 10) || 0));
      if (!/^[\w-]{6,64}$/.test(id) || seen[id] || !count) return;
      const ts = new Date(e.ts);
      writeObj_('Gifts', GIFT_HEADERS, { id: id, timestamp: isNaN(ts) ? now_() : ts.toISOString(), count: count, device: device });
      seen[id] = true;
      added++;
    });
    return { ok: true, added: added, gifts: giftTotals_() };
  });
}

function setGiftStock_(b) {
  const n = Math.max(0, parseInt(b.stock, 10) || 0);
  setConfig_('gift_stock', n);
  return { ok: true, gifts: giftTotals_() };
}

function listUshers_() {
  return { ok: true, ushers: read_('Ushers', USHER_HEADERS).map(function (u) { return { token: u.token, name: u.name, created: u.created, lastSeen: u.lastSeen, revoked: !!u.revoked }; }) };
}

function revokeUsher_(b) {
  const u = read_('Ushers', USHER_HEADERS).find(function (x) { return x.token === b.token; });
  if (!u) return { ok: false, error: 'NOT_FOUND' };
  setFields_('Ushers', USHER_HEADERS, u._row, { revoked: now_() });
  return { ok: true };
}

// ---------------- Photos ----------------
function albumFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('ALBUM_FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { /* recreate below */ } }
  const folder = DriveApp.createFolder(ALBUM_FOLDER_NAME);
  props.setProperty('ALBUM_FOLDER_ID', folder.getId());
  return folder;
}

function publicPhotos_() {
  const photos = read_('Photos', PHOTO_HEADERS)
    .filter(function (p) { return p.status === 'approved' && p.fileId; })
    .sort(function (a, b) { return String(b.uploaded || b.timestamp).localeCompare(String(a.uploaded || a.timestamp)); })
    .map(function (p) { return { id: String(p.id), fileId: p.fileId, type: p.type, name: p.name, caption: p.caption, table: p.table, timestamp: p.uploaded || p.timestamp }; });
  return { ok: true, photos: photos };
}

function photoInit_(b) {
  const type = b.type === 'video' ? 'video' : 'image';
  const mime = String(b.mime || '');
  const size = parseInt(b.size, 10) || 0;
  const deviceId = String(b.deviceId || '');
  if (!/^[\w-]{8,64}$/.test(deviceId) || mime.indexOf(type + '/') !== 0 || size <= 0) return { ok: false, error: 'INVALID' };
  if (size > PHOTO_MAX_BYTES[type]) return { ok: false, error: 'TOO_LARGE' };
  // Open to anyone with the table QR; limits apply per phone (device) and per RSVP guest if known
  const guest = b.guestId ? findById_(read_('RSVP', RSVP_HEADERS), b.guestId) : null;
  const name = clean_(b.name, 60) || (guest ? clean_(guest.name, 60) : '');
  if (!name) return { ok: false, error: 'INVALID' };
  const phone = guest ? normPhone_(guest.phone) : '';
  const guestId = guest ? String(guest.id) : '';

  return withLock_(function () {
    const counts = photoCounts_(read_('Photos', PHOTO_HEADERS), deviceId, phone, guestId);
    if (counts[type] >= PHOTO_LIMITS[type]) return { ok: false, error: 'LIMIT_REACHED', remaining: remaining_(counts) };

    const id = newId_('p');
    const ext = (String(b.filename || '').match(/\.[A-Za-z0-9]{2,5}$/) || [type === 'video' ? '.mp4' : '.jpg'])[0];
    const fileName = Utilities.formatDate(new Date(), TZ, 'HHmmss') + ' ' + name.replace(/[\\/:*?"<>|]/g, '') + ' ' + id + ext;
    const res = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id', {
      method: 'post',
      contentType: 'application/json; charset=UTF-8',
      payload: JSON.stringify({ name: fileName, parents: [albumFolder_().getId()], mimeType: mime, description: name + (b.caption ? ' — ' + clean_(b.caption, 300) : '') }),
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), 'X-Upload-Content-Type': mime, 'X-Upload-Content-Length': String(size) },
      muteHttpExceptions: true
    });
    const headers = res.getHeaders();
    const session = headers.Location || headers.location;
    if (res.getResponseCode() !== 200 || !session) return { ok: false, error: 'DRIVE_INIT_FAILED' };

    writeObj_('Photos', PHOTO_HEADERS, {
      id: id, timestamp: now_(), deviceId: deviceId, name: name, phone: phone, caption: clean_(b.caption, 300),
      table: clean_(b.table, 10), type: type, mime: mime, size: size, status: 'uploading', fileId: '', session: session, uploaded: '', guestId: guestId
    });
    counts[type]++;
    return { ok: true, uploadId: id, remaining: remaining_(counts) };
  });
}

function photoChunk_(b) {
  const p = read_('Photos', PHOTO_HEADERS).find(function (x) { return String(x.id) === String(b.uploadId); });
  if (!p || p.deviceId !== b.deviceId || p.status !== 'uploading' || !p.session) return { ok: false, error: 'NOT_FOUND' };
  const bytes = Utilities.base64Decode(String(b.data || ''));
  const offset = parseInt(b.offset, 10) || 0;
  const total = Number(p.size);
  if (!bytes.length || offset + bytes.length > total) return { ok: false, error: 'INVALID' };
  const res = UrlFetchApp.fetch(p.session, {
    method: 'put',
    contentType: p.mime,
    payload: bytes,
    headers: { 'Content-Range': 'bytes ' + offset + '-' + (offset + bytes.length - 1) + '/' + total },
    muteHttpExceptions: true
  });
  const code = res.getResponseCode();
  if (code === 308) {
    const range = res.getHeaders().Range || res.getHeaders().range || '';
    return { ok: true, done: false, next: range ? parseInt(range.split('-')[1], 10) + 1 : offset + bytes.length };
  }
  if (code === 200 || code === 201) {
    const fileId = JSON.parse(res.getContentText()).id;
    try { DriveApp.getFileById(fileId).setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { /* sharing restricted */ }
    setFields_('Photos', PHOTO_HEADERS, p._row, { status: 'pending', fileId: fileId, session: '', uploaded: now_() });
    return { ok: true, done: true };
  }
  if (code === 404 || code === 410) setFields_('Photos', PHOTO_HEADERS, p._row, { status: 'failed', session: '' });
  return { ok: false, error: 'UPLOAD_FAILED', code: code };
}

function photoCounts_(photos, deviceId, phone, guestId) {
  const counts = { image: 0, video: 0 };
  const stale = Date.now() - 2 * 3600e3;
  photos.forEach(function (p) {
    const mine = p.deviceId === deviceId || (guestId && String(p.guestId) === guestId) || (phone && normPhone_(p.phone) === phone);
    if (!mine || p.status === 'failed') return;
    if (p.status === 'uploading' && new Date(p.timestamp).getTime() < stale) return;
    if (counts[p.type] !== undefined) counts[p.type]++;
  });
  return counts;
}

function remaining_(counts) {
  return { image: Math.max(0, PHOTO_LIMITS.image - counts.image), video: Math.max(0, PHOTO_LIMITS.video - counts.video) };
}

function photosAdmin_() {
  return {
    ok: true,
    photos: read_('Photos', PHOTO_HEADERS).map(function (p) {
      const c = Object.assign({}, p); delete c._row; delete c.session; c.id = String(c.id); c.phone = String(c.phone); return c;
    }),
    albumUrl: albumFolder_().getUrl()
  };
}

function setPhotoStatus_(b) {
  if (['approved', 'hidden', 'pending'].indexOf(b.status) < 0) return { ok: false, error: 'INVALID' };
  const ids = [].concat(b.ids || b.id || []).map(String);
  return withLock_(function () {
    let n = 0;
    read_('Photos', PHOTO_HEADERS).forEach(function (p) {
      if (ids.indexOf(String(p.id)) >= 0 && p.fileId) { setFields_('Photos', PHOTO_HEADERS, p._row, { status: b.status }); n++; }
    });
    return { ok: true, updated: n };
  });
}

function deletePhoto_(b) {
  const p = read_('Photos', PHOTO_HEADERS).find(function (x) { return String(x.id) === String(b.id); });
  if (!p) return { ok: false, error: 'NOT_FOUND' };
  if (p.fileId) { try { DriveApp.getFileById(p.fileId).setTrashed(true); } catch (e) { /* already gone */ } }
  return deleteRow_('Photos', PHOTO_HEADERS, 'id', p.id);
}

// ---------------- WhatsApp reminders (Twilio) ----------------
function twilio_() {
  const p = PropertiesService.getScriptProperties();
  const cfg = { sid: p.getProperty('TWILIO_ACCOUNT_SID'), token: p.getProperty('TWILIO_AUTH_TOKEN'), from: p.getProperty('TWILIO_WHATSAPP_FROM'), contentSid: p.getProperty('TWILIO_CONTENT_SID'), confirmSid: p.getProperty('TWILIO_CONFIRM_CONTENT_SID') };
  if (!cfg.sid || !cfg.token || !cfg.from) return null;
  if (cfg.from.indexOf('whatsapp:') !== 0) cfg.from = 'whatsapp:' + cfg.from;
  return cfg;
}

function reminderLink_(r) {
  const site = getConfig_().site_url;
  return site ? site.replace(/\/?$/, '/') + 'guest.html?id=' + encodeURIComponent(r.id) : '';
}

/** kind: 'reminder' (3 days before) or 'confirm' (right after RSVP, with the reception pass link). */
function sendWhatsApp_(cfg, phone, name, slotLabel, link, kind) {
  const to = 'whatsapp:+6' + normPhone_(phone);
  const payload = { From: cfg.from, To: to };
  const contentSid = kind === 'confirm' ? cfg.confirmSid : cfg.contentSid;
  if (contentSid) {
    payload.ContentSid = contentSid;
    payload.ContentVariables = JSON.stringify({ 1: name, 2: slotLabel || '-', 3: link });
  } else if (kind === 'confirm') {
    payload.Body = 'Assalamualaikum ' + name + ',\n\nTerima kasih kerana sudi hadir ke Majlis Walimatul Urus ' + COUPLE + '.\n' +
      'Sabtu, 5 Jun 2027 · Dewan Kenangan (MPSPK), Sungai Petani' + (slotLabel ? '\nSlot anda: ' + slotLabel : '') +
      '\n\nPas majlis anda:\n' + link +
      '\n\nPada hari majlis: terus hadir, cenderahati di pintu masuk, imbas QR di meja untuk album & menu.\nJika tidak dapat hadir, buka pas dan tekan "Tidak Hadir".';
  } else {
    payload.Body = 'Assalamualaikum ' + name + ',\n\nPeringatan mesra: Majlis Walimatul Urus ' + COUPLE + ' pada Sabtu, 5 Jun 2027 di Dewan Kenangan (MPSPK), Sungai Petani.' +
      (slotLabel ? '\nSlot kehadiran anda: ' + slotLabel : '') +
      '\n\nMohon sahkan semula kehadiran anda (1 klik):\n' + link + '\n\nTerima kasih!';
  }
  const res = UrlFetchApp.fetch('https://api.twilio.com/2010-04-01/Accounts/' + cfg.sid + '/Messages.json', {
    method: 'post', payload: payload, muteHttpExceptions: true,
    headers: { Authorization: 'Basic ' + Utilities.base64Encode(cfg.sid + ':' + cfg.token) }
  });
  const body = JSON.parse(res.getContentText() || '{}');
  return res.getResponseCode() < 300 ? { ok: true, sid: body.sid } : { ok: false, error: body.message || ('HTTP ' + res.getResponseCode()) };
}

function sendReminders_(b) {
  const cfg = twilio_();
  if (!cfg) return { ok: false, error: 'TWILIO_NOT_CONFIGURED' };
  if (!getConfig_().site_url) return { ok: false, error: 'SITE_URL_UNKNOWN' };
  const ids = b.ids ? [].concat(b.ids).map(String) : null;
  const eligible = read_('RSVP', RSVP_HEADERS).filter(function (r) {
    if (ids) return ids.indexOf(String(r.id)) >= 0;
    return r.attending === 'yes' && !r.reconfirm && !r.reminderSent && !truthy_(r.walkIn) && !truthy_(r.checkedIn);
  });
  let sent = 0, failed = 0;
  eligible.slice(0, REMINDER_BATCH).forEach(function (r) {
    const res = sendWhatsApp_(cfg, r.phone, r.name, SLOT_LABELS[r.slot], reminderLink_(r));
    setFields_('RSVP', RSVP_HEADERS, r._row, { reminderSent: now_(), reminderStatus: res.ok ? 'sent ' + res.sid : 'error: ' + res.error });
    res.ok ? sent++ : failed++;
  });
  return { ok: true, sent: sent, failed: failed, remaining: Math.max(0, eligible.length - REMINDER_BATCH) };
}

function testReminder_(b) {
  const cfg = twilio_();
  if (!cfg) return { ok: false, error: 'TWILIO_NOT_CONFIGURED' };
  const phone = normPhone_(b.phone);
  if (phone.length < 9) return { ok: false, error: 'INVALID' };
  const site = getConfig_().site_url || '';
  return sendWhatsApp_(cfg, phone, 'Ujian', SLOT_LABELS.s1, site + 'guest.html?id=TEST');
}

// ---------------- Sheet helpers ----------------
const SHEET_CACHE_ = {};
function sheet_(name, headers) {
  if (SHEET_CACHE_[name]) return SHEET_CACHE_[name];
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.appendRow(headers);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, headers.length).setFontWeight('bold');
  } else {
    // Add any new columns (keeps existing data when this script is updated)
    const head = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0];
    const missing = headers.filter(function (h) { return head.indexOf(h) < 0; });
    if (missing.length) sh.getRange(1, head.filter(String).length + 1, 1, missing.length).setValues([missing]).setFontWeight('bold');
  }
  SHEET_CACHE_[name] = sh;
  return sh;
}

function head_(sh) { return sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0]; }

function read_(name, headers) {
  const values = sheet_(name, headers).getDataRange().getValues();
  const head = values.shift() || headers;
  return values.map(function (r, i) {
    const o = { _row: i + 2 };
    head.forEach(function (h, j) { if (h) o[h] = r[j] instanceof Date ? r[j].toISOString() : r[j]; });
    return o;
  });
}

function cell_(h, v) {
  if (v === undefined || v === null) return '';
  if (h === 'phone' && v !== '') return "'" + v;
  return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v; // neutralise formula injection
}

function writeObj_(name, headers, obj, rowNum) {
  const sh = sheet_(name, headers);
  const row = head_(sh).map(function (h) { return cell_(h, obj[h]); });
  if (rowNum) sh.getRange(rowNum, 1, 1, row.length).setValues([row]);
  else sh.appendRow(row);
}

function setFields_(name, headers, rowNum, fields) {
  const sh = sheet_(name, headers), head = head_(sh);
  Object.keys(fields).forEach(function (k) {
    const c = head.indexOf(k);
    if (c >= 0) sh.getRange(rowNum, c + 1).setValue(cell_(k, fields[k]));
  });
}

function getConfig_() {
  const o = {};
  read_('Config', CONFIG_HEADERS).forEach(function (r) { if (r.key) o[r.key] = r.value; });
  return o;
}

function setConfig_(key, value) {
  const row = read_('Config', CONFIG_HEADERS).find(function (r) { return r.key === key; });
  if (row) setFields_('Config', CONFIG_HEADERS, row._row, { value: value });
  else writeObj_('Config', CONFIG_HEADERS, { key: key, value: value });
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

// ---------------- Misc helpers ----------------
function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function findByPhone_(rsvps, phone) { return phone ? rsvps.find(function (r) { return normPhone_(r.phone) === phone; }) : null; }
function findById_(rsvps, id) { return id ? rsvps.find(function (r) { return String(r.id) === String(id); }) : null; }
function clampPax_(v) { return Math.min(MAX_PAX, Math.max(1, parseInt(v, 10) || 1)); }
function truthy_(v) { return v === true || v === 'TRUE' || v === 'true'; }
function newId_(prefix) { return prefix + Utilities.getUuid().replace(/-/g, '').slice(0, 9); }
function now_() { return new Date().toISOString(); }
function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }

function normPhone_(p) {
  let s = String(p || '').replace(/\D/g, '');
  if (s.indexOf('60') === 0) s = '0' + s.slice(2);
  return s;
}

function clean_(v, n) { return String(v == null ? '' : v).trim().slice(0, n); }

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
