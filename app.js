(function () {
  const C = window.WEDDING;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const I18N = {
    ms: {
      walimah: 'Walimatul Urus', to: 'Kepada', guest_default: 'Tetamu Yang Dihormati', open: 'Buka Jemputan',
      demo: 'Mod Demo — data disimpan dalam pelayar ini sahaja',
      day: 'Sabtu, 5 Jun 2027', salam: 'Assalamualaikum Warahmatullahi Wabarakatuh',
      invite_by: 'Dengan penuh kesyukuran ke hadrat Ilahi, kami',
      invite_text_groom: "dengan segala hormatnya menjemput Dato' | Datin | Tuan | Puan | Encik | Cik seisi keluarga ke Majlis Walimatul Urus putera kami",
      invite_text_bride: "dengan segala hormatnya menjemput Dato' | Datin | Tuan | Puan | Encik | Cik seisi keluarga ke Majlis Walimatul Urus puteri kami",
      with: 'bersama pasangannya', son_of: 'Putera kepada', daughter_of: 'Puteri kepada',
      verse: '“Dan di antara tanda-tanda kekuasaan-Nya ialah Dia menciptakan untukmu isteri-isteri dari jenismu sendiri, supaya kamu cenderung dan merasa tenteram kepadanya, dan dijadikan-Nya di antaramu rasa kasih dan sayang.”',
      details: 'Butiran Majlis', date: 'Tarikh', time: 'Masa', venue: 'Tempat', time_val: '11.00 pagi – 4.00 petang',
      days: 'Hari', hours: 'Jam', minutes: 'Minit', seconds: 'Saat',
      add_gcal: 'Google Calendar', add_ics: 'Apple / Outlook', programme: 'Aturcara Majlis', location: 'Lokasi',
      rsvp: 'Pengesahan Kehadiran', group_banner: 'Jemputan khas untuk',
      slot_note: 'Bagi keselesaan semua tetamu, mohon pilih slot masa kehadiran anda. Setiap slot mempunyai had tempat.',
      f_name: 'Nama Penuh', f_phone: 'No. Telefon', f_attending: 'Kehadiran', yes: 'Hadir', no: 'Tidak Hadir',
      f_side: 'Tetamu Pihak', groom_side: 'Pengantin Lelaki', bride_side: 'Pengantin Perempuan',
      f_relation: 'Hubungan', f_pax: 'Bilangan Tetamu (termasuk anda)', f_slot: 'Slot Masa Kehadiran',
      f_message: 'Ucapan & Doa', submit: 'Hantar', sending: 'Menghantar...',
      left: 'Baki {n} tempat', full: 'Penuh', suggested: 'Dicadangkan',
      success_title: 'Terima kasih!', success_yes: 'Kehadiran anda ({pax} orang) telah disahkan. Mohon hadir pada slot:',
      success_no: 'Terima kasih atas makluman. Doa restu anda amat kami hargai.',
      add_ics_slot: 'Simpan ke kalendar', edit: 'Kemaskini Maklum Balas',
      err_required: 'Sila isi nama dan nombor telefon yang sah.', err_slot: 'Sila pilih slot masa kehadiran.',
      err_full: 'Maaf, slot ini telah penuh. Sila pilih slot lain.', err_generic: 'Ralat berlaku. Sila cuba lagi.',
      wishes: 'Ucapan Tetamu', no_wishes: 'Jadilah yang pertama menghantar ucapan.',
      contact: 'Hubungi', thanks: 'Kehadiran dan doa restu anda amat kami hargai.',
      nav_home: 'Utama', nav_date: 'Tarikh', nav_location: 'Lokasi', nav_contact: 'Hubungi',
      cal_title: 'Walimatul Urus {g} & {b}',
      day_note: 'Pada hari majlis: terus hadir, cenderahati di pintu masuk. Imbas QR di meja untuk album, menu & aturcara.',
      wa_pass: 'Simpan Pas di WhatsApp', view_pass: 'Lihat Pas Majlis', wa_sent: '✓ Pas majlis telah dihantar ke WhatsApp anda.',
      wa_msg_title: 'Pas Majlis Walimatul Urus {g} & {b}', wa_msg_pass: 'Pas majlis (sahkan Hadir / Tidak Hadir di sini):', people_n: '{n} orang'
    },
    en: {
      walimah: 'Wedding Reception', to: 'To', guest_default: 'Our Honoured Guest', open: 'Open Invitation',
      demo: 'Demo mode — data is stored in this browser only',
      day: 'Saturday, 5th June 2027', salam: 'Assalamualaikum Warahmatullahi Wabarakatuh',
      invite_by: 'With gratitude to the Almighty, we',
      invite_text_groom: 'cordially invite you and your family to the wedding reception of our beloved son',
      invite_text_bride: 'cordially invite you and your family to the wedding reception of our beloved daughter',
      with: 'with', son_of: 'Son of', daughter_of: 'Daughter of',
      verse: '“And among His signs is that He created for you spouses from among yourselves, that you may find tranquility in them; and He placed between you affection and mercy.”',
      details: 'Event Details', date: 'Date', time: 'Time', venue: 'Venue', time_val: '11:00 AM – 4:00 PM',
      days: 'Days', hours: 'Hours', minutes: 'Mins', seconds: 'Secs',
      add_gcal: 'Google Calendar', add_ics: 'Apple / Outlook', programme: 'Programme', location: 'Location',
      rsvp: 'RSVP', group_banner: 'Special invitation for',
      slot_note: "For everyone's comfort, please choose your arrival time slot. Each slot has limited seats.",
      f_name: 'Full Name', f_phone: 'Phone Number', f_attending: 'Attendance', yes: 'Attending', no: 'Unable to attend',
      f_side: 'Guest of', groom_side: 'Groom', bride_side: 'Bride',
      f_relation: 'Relationship', f_pax: 'Number of guests (incl. you)', f_slot: 'Arrival Time Slot',
      f_message: 'Wishes & Prayers', submit: 'Submit', sending: 'Sending...',
      left: '{n} seats left', full: 'Full', suggested: 'Suggested',
      success_title: 'Thank you!', success_yes: 'Your attendance ({pax} pax) is confirmed. Please arrive during:',
      success_no: 'Thank you for letting us know. Your prayers mean a lot to us.',
      add_ics_slot: 'Save to calendar', edit: 'Update Response',
      err_required: 'Please enter your name and a valid phone number.', err_slot: 'Please choose an arrival time slot.',
      err_full: 'Sorry, this slot is full. Please choose another slot.', err_generic: 'Something went wrong. Please try again.',
      wishes: 'Guest Wishes', no_wishes: 'Be the first to send your wishes.',
      contact: 'Contact', thanks: 'Your presence and prayers are deeply appreciated.',
      nav_home: 'Home', nav_date: 'Date', nav_location: 'Location', nav_contact: 'Contact',
      cal_title: 'Wedding of {g} & {b}',
      day_note: 'On the day: just come, gifts at the entrance. Scan the QR on your table for the album, menu & programme.',
      wa_pass: 'Save Pass to WhatsApp', view_pass: 'View Reception Pass', wa_sent: '✓ Your reception pass was sent to your WhatsApp.',
      wa_msg_title: 'Reception Pass · Wedding of {g} & {b}', wa_msg_pass: 'Reception pass (confirm Attending / Not attending here):', people_n: '{n} pax'
    }
  };

  const params = new URLSearchParams(location.search);
  const MY_KEY = 'wedding_my_rsvp';
  const state = {
    lang: localStorage.getItem('wedding_lang') || (params.get('lang') === 'en' ? 'en' : 'ms'),
    slots: {}, group: null, wishes: [],
    mine: JSON.parse(localStorage.getItem(MY_KEY) || 'null'),
    hostParam: ['groom', 'bride'].includes(params.get('host')) ? params.get('host') : ''
  };
  state.host = state.hostParam || (C.host === 'bride' ? 'bride' : 'groom');
  const t = (k, vars = {}) => (I18N[state.lang][k] ?? k).replace(/\{(\w+)\}/g, (_, v) => vars[v] ?? '');
  const L = (obj) => (obj && (obj[state.lang] || obj.ms)) || '';
  const slotById = (id) => C.slots.find((s) => s.id === id);
  // Host's child is named first ("Naim & Nayli" vs "Nayli & Naim")
  const couple = () => (state.host === 'bride' ? [C.bride, C.groom] : [C.groom, C.bride]);

  // ---------- Static config ----------
  function renderCfg() {
    const [a, b] = couple();
    const cfgMap = { firstShort: a.short, secondShort: b.short, venueName: C.venue.name, venueAddress: C.venue.address, hashtag: C.hashtag };
    $$('[data-cfg]').forEach((el) => { el.textContent = cfgMap[el.dataset.cfg] || ''; });
    document.title = `${t('walimah')} · ${a.short} & ${b.short} · 5.6.2027`;
  }

  const q = encodeURIComponent(C.venue.mapsQuery);
  $('#mapFrame').src = `https://www.google.com/maps?q=${q}&output=embed`;
  $('#gmapsBtn').href = `https://www.google.com/maps/search/?api=1&query=${q}`;
  $('#wazeBtn').href = `https://waze.com/ul?q=${q}&navigate=yes`;
  if (API.DEMO) $('#demoBanner').hidden = false;

  // ---------- Calendar ----------
  const utcStamp = (time) => new Date(`${C.date}T${time}:00+08:00`).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const calTitle = () => t('cal_title', { g: couple()[0].short, b: couple()[1].short });
  function gcalUrl() {
    const p = new URLSearchParams({
      action: 'TEMPLATE', text: calTitle(), dates: `${utcStamp(C.startTime)}/${utcStamp(C.endTime)}`,
      location: `${C.venue.name}, ${C.venue.address}`, details: location.origin + location.pathname
    });
    return 'https://calendar.google.com/calendar/render?' + p;
  }
  function downloadIcs(start, end, extra = '') {
    const ics = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Wedding//Invitation//EN', 'BEGIN:VEVENT',
      `UID:${Date.now()}@wedding`, `DTSTAMP:${utcStamp('00:00')}`,
      `DTSTART:${utcStamp(start)}`, `DTEND:${utcStamp(end)}`,
      `SUMMARY:${calTitle()}${extra ? ' (' + extra + ')' : ''}`,
      `LOCATION:${(C.venue.name + ', ' + C.venue.address).replace(/,/g, '\\,')}`,
      'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', 'DESCRIPTION:Reminder', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'
    ].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    a.download = 'walimatul-urus.ics';
    a.click();
  }
  $('#icsBtn').onclick = () => downloadIcs(C.startTime, C.endTime);
  $('#slotIcsBtn').onclick = () => {
    const s = state.mine && slotById(state.mine.slot);
    s ? downloadIcs(s.start, s.end, L(s.label)) : downloadIcs(C.startTime, C.endTime);
  };

  // ---------- Countdown ----------
  const target = new Date(`${C.date}T${C.startTime}:00+08:00`).getTime();
  function tick() {
    const d = Math.max(0, target - Date.now());
    $('#cdD').textContent = Math.floor(d / 864e5);
    $('#cdH').textContent = Math.floor(d / 36e5) % 24;
    $('#cdM').textContent = Math.floor(d / 6e4) % 60;
    $('#cdS').textContent = Math.floor(d / 1e3) % 60;
  }
  tick(); setInterval(tick, 1000);

  // ---------- Rendering ----------
  function renderInvite() {
    const hostIsGroom = state.host !== 'bride';
    const hostParents = hostIsGroom ? C.groomParents : C.brideParents;
    const otherParents = hostIsGroom ? C.brideParents : C.groomParents;
    const child = hostIsGroom ? C.groom : C.bride, spouse = hostIsGroom ? C.bride : C.groom;
    $('#hostFather').textContent = hostParents.father;
    $('#hostMother').textContent = hostParents.mother;
    $('#inviteText').textContent = t(hostIsGroom ? 'invite_text_groom' : 'invite_text_bride');
    $('#childName').textContent = child.short;
    $('#childFull').textContent = child.full;
    $('#spouseName').textContent = spouse.short;
    $('#spouseFull').textContent = spouse.full;
    $('#spouseParents').textContent = `${t(hostIsGroom ? 'daughter_of' : 'son_of')} ${otherParents.father} & ${otherParents.mother}`;
  }

  function renderTimeline() {
    $('#timeline').innerHTML = C.programme.map((p) => `<li><time>${esc(p.time)}</time><span>${esc(L(p))}</span></li>`).join('');
  }

  function renderRelations() {
    const sel = $('#relationSelect'), cur = sel.value;
    sel.innerHTML = C.relations.map((r) => `<option value="${r.id}">${esc(L(r))}</option>`).join('');
    if (cur) sel.value = cur;
  }

  function renderContacts() {
    const list = Array.isArray(C.contacts) ? C.contacts : C.contacts[state.host] || [];
    $('#contactList').innerHTML = list.map((c) => `
      <div class="contact">
        <div><b>${esc(c.name)}</b><small>${esc(L(c.role))}</small></div>
        <a class="btn btn-outline" target="_blank" rel="noopener" href="https://wa.me/${esc(c.phone)}">WhatsApp</a>
      </div>`).join('');
  }

  function renderWishes() {
    $('#wishList').innerHTML = state.wishes.length
      ? state.wishes.map((w) => `<div class="wish"><b>${esc(w.name)}</b><p>${esc(w.message)}</p></div>`).join('')
      : `<p class="muted">${t('no_wishes')}</p>`;
  }

  const paxInput = $('#paxInput');
  const getPax = () => parseInt(paxInput.value, 10) || 1;

  function remainingFor(id) {
    const info = state.slots[id] || { used: 0, capacity: C.defaultCapacity };
    // Only give back the guest's own seats once the server has confirmed their RSVP still exists
    const mineBack = state.mineVerified && state.mine && state.mine.attending === 'yes' && state.mine.slot === id ? Number(state.mine.pax) || 0 : 0;
    return { remaining: info.capacity - info.used + mineBack, used: info.used - mineBack, capacity: info.capacity };
  }

  function renderSlots() {
    const pax = getPax();
    const checked = ($('input[name="slot"]:checked') || {}).value || (state.mine && state.mine.slot) || (state.group && state.group.slot) || '';
    $('#slotList').innerHTML = C.slots.map((s) => {
      const { remaining, used, capacity } = remainingFor(s.id);
      const full = remaining < pax;
      const pct = capacity ? Math.min(100, (used / capacity) * 100) : 100;
      const tag = state.group && state.group.slot === s.id ? `<span class="tag">${t('suggested')}</span>` : '';
      return `<label class="slot ${full ? 'full' : ''}">
        <input type="radio" name="slot" value="${s.id}" ${full ? 'disabled' : ''} ${!full && checked === s.id ? 'checked' : ''}>
        <span class="slot-time">${esc(L(s.label))}${tag}</span>
        <span class="slot-left">${remaining <= 0 ? t('full') : t('left', { n: remaining })}</span>
        <span class="bar" style="width:${pct}%"></span>
      </label>`;
    }).join('');
  }

  function renderDone() {
    const m = state.mine;
    const yes = m.attending === 'yes';
    $('#doneText').textContent = yes ? t('success_yes', { pax: m.pax }) : t('success_no');
    const s = slotById(m.slot);
    $('#doneSlot').hidden = !yes;
    $('#doneSlot').textContent = yes && s ? L(s.label) : '';
    $('#slotIcsBtn').hidden = !yes;
    $('#dayNote').hidden = !yes;
    // Reception pass: link + "save to my WhatsApp" (opens the guest's own chat with the pass message)
    $('#passActions').hidden = !(yes && m.id);
    $('#waSent').hidden = !(yes && m.whatsapp);
    if (yes && m.id) {
      const link = Common.guestUrl(m.id);
      const sl = slotById(m.slot);
      const msg = `${t('wa_msg_title', { g: couple()[0].short, b: couple()[1].short })}\n${m.name} · ${t('people_n', { n: m.pax })}\n` +
        `${t('day')}${sl ? ' · ' + L(sl.label) : ''}\n${C.venue.name}, Sungai Petani\n\n${t('wa_msg_pass')}\n${link}\n\n${t('day_note')}`;
      const own = Common.myDigits(m.phone);
      $('#waPassBtn').href = `https://wa.me/${own ? '60' + own : ''}?text=${encodeURIComponent(msg)}`;
      $('#viewPassBtn').href = link;
    }
  }

  function showDone(show) {
    $('#rsvpForm').hidden = show;
    $('#rsvpDone').hidden = !show;
    if (show) renderDone();
  }

  function applyLang() {
    document.documentElement.lang = state.lang;
    $$('[data-i18n]').forEach((el) => {
      const k = el.dataset.i18n;
      if (el.id === 'toName' && params.get('to')) return;
      if (I18N[state.lang][k] != null) el.textContent = t(k);
    });
    $$('.lang-switch button').forEach((b) => b.classList.toggle('active', b.dataset.lang === state.lang));
    $('#gcalBtn').href = gcalUrl();
    renderCfg(); renderInvite(); renderTimeline(); renderRelations(); renderContacts(); renderWishes(); renderSlots();
    if (state.mine && !$('#rsvpDone').hidden) renderDone();
  }

  $$('.lang-switch button').forEach((b) => b.addEventListener('click', () => {
    state.lang = b.dataset.lang;
    localStorage.setItem('wedding_lang', state.lang);
    applyLang();
  }));

  // ---------- Cover ----------
  if (params.get('to')) $('#toName').textContent = params.get('to').slice(0, 80);
  $('#openBtn').addEventListener('click', () => {
    $('#cover').classList.add('open');
    document.body.classList.remove('locked');
    window.scrollTo(0, 0);
    music.start();
  });

  // ---------- Music ----------
  const music = (() => {
    const audio = $('#bgm'), btn = $('#musicBtn'), cfg = C.music || {};
    let wanted = false; // guest's intent: should the song be playing?
    const sync = () => btn.classList.toggle('playing', !audio.paused);
    const play = () => audio.play().then(sync).catch(() => { wanted = false; sync(); });
    if (!cfg.src) return { start() {} };
    audio.volume = cfg.volume ?? 0.6;
    audio.addEventListener('error', () => { btn.hidden = true; });
    audio.addEventListener('pause', sync);
    audio.addEventListener('play', sync);
    btn.addEventListener('click', () => {
      wanted = audio.paused;
      wanted ? play() : audio.pause();
    });
    // Pause when the guest switches app/tab, resume when they come back
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) audio.pause(); else if (wanted) play();
    });
    return {
      start() {
        if (audio.src) return;
        if (cfg.startAt) audio.addEventListener('loadedmetadata', () => { audio.currentTime = cfg.startAt; }, { once: true });
        audio.src = cfg.src;
        btn.hidden = false;
        wanted = true;
        play();
      }
    };
  })();

  // ---------- Reveal on scroll ----------
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: 0.12 });
  $$('.reveal').forEach((el) => io.observe(el));

  // ---------- Form ----------
  const form = $('#rsvpForm');
  const F = form.elements;
  const setAttendingUI = () => {
    const yes = F.attending.value === 'yes';
    $('#attendFields').hidden = !yes;
  };
  $$('input[name="attending"]').forEach((r) => r.addEventListener('change', setAttendingUI));
  $('#paxMinus').onclick = () => { paxInput.value = Math.max(1, getPax() - 1); renderSlots(); };
  $('#paxPlus').onclick = () => { paxInput.value = Math.min(C.maxPax, getPax() + 1); renderSlots(); };
  paxInput.max = C.maxPax;

  function fillForm(m) {
    F.name.value = m.name || '';
    F.phone.value = formatMY(m.phone);
    F.attending.value = m.attending || 'yes';
    F.side.value = m.side || 'groom';
    if (m.relation) F.relation.value = m.relation;
    paxInput.value = m.pax || 1;
    F.message.value = m.message || '';
    setAttendingUI(); renderSlots();
  }

  const { formatMY, myDigits } = Common;
  Common.attachPhone(F.phone);

  const showError = (msg) => { const el = $('#formError'); el.textContent = msg; el.hidden = !msg; };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showError('');
    const data = {
      name: F.name.value.trim(), phone: '0' + myDigits(F.phone.value), attending: F.attending.value,
      side: F.side.value, relation: F.relation.value, pax: getPax(),
      slot: ($('input[name="slot"]:checked') || {}).value || '', message: F.message.value.trim(),
      group: state.group ? state.group.code : ''
    };
    if (!data.name || data.phone.length < 9) return showError(t('err_required'));
    if (data.attending === 'yes' && !data.slot) return showError(t('err_slot'));
    if (data.attending === 'no') { data.pax = 0; data.slot = ''; }

    const btn = $('#submitBtn');
    btn.disabled = true; btn.textContent = t('sending');
    try {
      const res = await API.rsvp(data);
      if (!res.ok) {
        if (res.slots) { state.slots = res.slots; renderSlots(); }
        return showError(res.error === 'SLOT_FULL' ? t('err_full') : t('err_generic'));
      }
      state.mine = { ...data, id: res.id, whatsapp: !!res.whatsapp };
      state.mineVerified = true;
      localStorage.setItem(MY_KEY, JSON.stringify(state.mine));
      showDone(true);
      loadPublic();
    } catch (err) {
      console.error(err);
      showError(t('err_generic'));
    } finally {
      btn.disabled = false; btn.textContent = t('submit');
    }
  });

  $('#editBtn').addEventListener('click', () => { fillForm(state.mine); showDone(false); });

  // ---------- Data ----------
  async function loadPublic() {
    try {
      const res = await API.publicData(params.get('g') || '');
      if (!res.ok) return;
      state.slots = res.slots || {};
      state.wishes = res.wishes || [];
      if (res.group && !state.group) {
        state.group = res.group;
        $('#groupBanner').hidden = false;
        $('#groupName').textContent = res.group.name;
        if (!state.mine) F.side.value = res.group.side;
        if (!state.hostParam && res.group.side !== state.host) { state.host = res.group.side; applyLang(); }
      }
      renderSlots(); renderWishes();
    } catch (err) { console.error(err); }
  }

  // The RSVP remembered on this device may have been edited or deleted from the dashboard: re-check it
  async function verifyMine() {
    if (!state.mine) return;
    try {
      const res = state.mine.id ? await API.call('guest', { id: state.mine.id }) : { ok: false, error: 'NOT_FOUND' };
      if (res.ok) {
        const g = res.guest;
        Object.assign(state.mine, { name: g.name, attending: g.attending, slot: g.slot, pax: g.pax || state.mine.pax });
        localStorage.setItem(MY_KEY, JSON.stringify(state.mine));
        state.mineVerified = true;
        if (!$('#rsvpDone').hidden) renderDone();
      } else if (res.error === 'NOT_FOUND') {
        state.mine = null;
        localStorage.removeItem(MY_KEY);
        form.reset(); F.side.value = state.host; paxInput.value = 1;
        setAttendingUI(); showDone(false);
      }
      renderSlots();
    } catch (err) { console.error(err); }
  }

  applyLang();
  setAttendingUI();
  F.side.value = state.host;
  if (state.mine) { fillForm(state.mine); showDone(true); }
  loadPublic();
  verifyMine();
})();
