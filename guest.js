(function () {
  const C = window.WEDDING;
  const { $, esc, params, t, L } = Common;
  const view = $('#view');
  // Usher tools only appear on devices paired from the dashboard (Usher devices) AND confirmed by the server.
  // Having the admin key (e.g. the couple's own phone) does NOT show them.
  const usherToken = API.usherToken();
  let isUsher = false;
  const table = (params.get('t') || '').slice(0, 10);
  const photosUrl = 'photos.html' + (table ? '?t=' + encodeURIComponent(table) : '');

  Common.initLang({
    ms: {
      walimah: 'Walimatul Urus', loading: 'Memuatkan…', hello: 'Assalamualaikum, {name}', welcome: 'Selamat datang, {name}!',
      date: 'Tarikh', date_val: 'Sabtu, 5 Jun 2027', slot: 'Slot kehadiran', pax: 'Bilangan tetamu', people: '{n} orang',
      still_coming: 'Sahkan kehadiran anda', yes_coming: 'Hadir', not_coming: 'Tidak Hadir',
      thanks_yes: '✓ Kehadiran disahkan. Jumpa anda di majlis!', thanks_no: 'Direkod.',
      change: 'Tukar jawapan', qr_note: 'Pada hari majlis: terus hadir, cenderahati di pintu masuk. Imbas QR di meja untuk album, menu & aturcara.',
      ticket_band: 'PAS MAJLIS', ticket_label: 'Walimatul Urus Naim & Nayli', venue: 'Tempat',
      checkin_title: 'Daftar Kehadiran', how_many: 'Berapa orang hadir (termasuk anda)?', arrived: 'Saya sudah sampai',
      not_you: 'Bukan anda? Guna nombor lain', phone_prompt: 'Masukkan nombor telefon anda',
      phone: 'No. Telefon', continue: 'Teruskan', no_record: 'Tiada rekod RSVP — tidak mengapa! Isi nama anda:',
      name: 'Nama', side: 'Tetamu pihak', groom_side: 'Pengantin Lelaki', bride_side: 'Pengantin Perempuan',
      pass_band: '✓ KEHADIRAN DIREKOD', pass_label: 'Terima kasih kerana hadir', pass_show: 'Selamat menjamu selera! Kongsikan momen indah anda di album majlis.',
      checked_at: 'Daftar masuk {time}', goodies_yes: '✓ Cenderahati telah diterima', share: 'Kongsi Gambar & Ucapan', view_invite: 'Lihat Jemputan',
      closed: 'Pendaftaran kehadiran dibuka pada hari majlis (Sabtu, 5 Jun 2027). Jumpa anda nanti!',
      not_found: 'Pautan tidak sah atau rekod tidak dijumpai.', err: 'Ralat berlaku. Sila cuba lagi.', invalid: 'Sila isi nama dan nombor telefon yang sah.',
      usher: 'Petugas', usher_in: 'Daftar Masuk', usher_done: 'Sudah daftar masuk', usher_undo: 'Batal daftar masuk',
      goodies_give: 'Beri Cenderahati', goodies_given: '✓ Cenderahati diberi', goodies_undo: 'batal',
      status_yes: 'Disahkan hadir', status_no: 'Tidak hadir', walkin: 'Tetamu tanpa RSVP',
      help: 'Tiada telefon atau ada masalah? Sila ke kaunter pendaftaran di pintu dewan.'
    },
    en: {
      walimah: 'Wedding Reception', loading: 'Loading…', hello: 'Hello, {name}', welcome: 'Welcome, {name}!',
      date: 'Date', date_val: 'Saturday, 5th June 2027', slot: 'Arrival slot', pax: 'Guests', people: '{n} pax',
      still_coming: 'Confirm your attendance', yes_coming: 'Attending', not_coming: 'Not Attending',
      thanks_yes: '✓ Attendance confirmed. See you there!', thanks_no: 'Noted.',
      change: 'Change answer', qr_note: 'On the day: just come, gifts at the entrance. Scan the QR on your table for the album, menu & programme.',
      ticket_band: 'RECEPTION PASS', ticket_label: 'Wedding of Naim & Nayli', venue: 'Venue',
      checkin_title: 'Arrival Check-in', how_many: 'How many people (incl. you)?', arrived: "I've arrived",
      not_you: 'Not you? Use another number', phone_prompt: 'Enter your phone number',
      phone: 'Phone Number', continue: 'Continue', no_record: 'No RSVP found — no problem! Enter your name:',
      name: 'Name', side: 'Guest of', groom_side: 'Groom', bride_side: 'Bride',
      pass_band: '✓ ATTENDANCE RECORDED', pass_label: 'Thank you for coming', pass_show: 'Enjoy the feast! Share your beautiful moments in the wedding album.',
      checked_at: 'Checked in {time}', goodies_yes: '✓ Gift received', share: 'Share Photos & Wishes', view_invite: 'View Invitation',
      closed: 'Check-in opens on the wedding day (Saturday, 5th June 2027). See you there!',
      not_found: 'Invalid link or record not found.', err: 'Something went wrong. Please try again.', invalid: 'Please enter a name and valid phone number.',
      usher: 'Usher', usher_in: 'Check In', usher_done: 'Checked in', usher_undo: 'Undo check-in',
      goodies_give: 'Give Gift', goodies_given: '✓ Gift given', goodies_undo: 'undo',
      status_yes: 'Confirmed', status_no: 'Not attending', walkin: 'Walk-in guest',
      help: 'No phone or having trouble? Please go to the registration counter at the hall entrance.'
    }
  }, () => render());

  if (API.DEMO) $('#demoBanner').hidden = false;
  $('#coupleName').innerHTML = Common.couple(C.host).map((p) => esc(p.short)).join(' <em>&amp;</em> ');

  const state = { mode: params.has('checkin') ? 'checkin' : params.get('id') ? 'personal' : 'none', step: 'loading', guest: null, error: '', pax: 1 };
  if (state.mode === 'none') { location.replace('./'); return; }

  // ---------- Rendering ----------
  const stepper = () => `
    <div class="stepper big-stepper">
      <button type="button" data-act="pax-" aria-label="-">&minus;</button>
      <input id="paxInput" type="number" value="${state.pax}" readonly>
      <button type="button" data-act="pax+" aria-label="+">+</button>
    </div>`;
  const errorBox = () => (state.error ? `<p class="form-error">${esc(state.error)}</p>` : '');
  const slotText = (g) => (g.slotLabel && Common.lang === 'ms' ? g.slotLabel : L((C.slots.find((s) => s.id === g.slot) || {}).label)) || '—';
  const hhmm = (iso) => (iso ? new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kuala_Lumpur' }) : '');
  const phoneField = (value = '') => `
    <label class="field"><span>${t('phone')}</span>
      <span class="phone-field"><span class="cc">+60</span><input name="phone" type="tel" inputmode="numeric" maxlength="14" autocomplete="tel-national" placeholder="12-345 6789" value="${esc(value)}" required></span>
    </label>`;

  // Attendance confirmation (nothing to show at the door — gifts are counted on the usher's gift pad)
  function passBlock(g) {
    return `
      <div class="pass">
        <div class="pass-band"><span>${t('pass_band')}</span></div>
        <p class="pass-label">${t('pass_label')}</p>
        <h2 class="pass-name">${esc(g.name)}</h2>
        <div class="pass-pax"><b>${g.arrivedPax || g.pax}</b><span>${Common.lang === 'ms' ? 'orang' : 'pax'}</span></div>
        <p class="small muted">${t('checked_at', { time: hhmm(g.checkInTime) })}${g.walkIn ? ' · ' + t('walkin') : ''}</p>
      </div>
      <p class="muted">${t('pass_show')}</p>`;
  }

  function usherPanel(g) {
    return g.checkedIn
      ? `<div class="usher"><p class="field-label">${t('usher')} · ✓ ${t('usher_done')}</p><button class="btn-link" data-act="usher-undo">${t('usher_undo')}</button></div>`
      : `<div class="usher"><p class="field-label">${t('usher')}</p>${stepper()}
          <button class="btn btn-primary btn-block btn-big" data-act="usher-in">${t('usher_in')}</button></div>`;
  }

  function reconfirmBlock(g) {
    if (g.attending === 'no' && !g.reconfirm) return `<div class="notice">${t('status_no')}</div>`;
    if (g.reconfirm) {
      return `<div class="notice">${g.reconfirm === 'yes' ? t('thanks_yes') : t('thanks_no')}</div>
        <button class="btn-link" data-act="reconfirm-reset">${t('change')}</button>`;
    }
    return `<p class="field-label">${t('still_coming')}</p>
      ${errorBox()}
      <div class="btn-pair">
        <button class="btn btn-primary btn-big" data-act="reconfirm" data-val="yes">${t('yes_coming')}</button>
        <button class="btn btn-outline btn-big" data-act="reconfirm" data-val="no">${t('not_coming')}</button>
      </div>`;
  }

  const links = (share) => `<div class="btn-row">
      ${share ? `<a class="btn btn-primary" href="${photosUrl}">${t('share')}</a>` : ''}
      <a class="btn btn-outline" href="./">${t('view_invite')}</a>
    </div>`;

  function render() {
    if (state.step === 'loading') return;
    const g = state.guest;
    let html = '';
    switch (state.step) {
      case 'closed': html = `<h2 class="section-title">${t('checkin_title')}</h2><p>${t('closed')}</p>${links(false)}`; break;
      case 'notfound': html = `<p>${t('not_found')}</p>${links(false)}`; break;

      case 'pass':
        html = `${isUsher ? usherPanel(g) : ''}${passBlock(g)}${links(true)}`;
        break;

      case 'personal': // reception pass (from the RSVP WhatsApp / reminder): details + Hadir / Tidak Hadir
        html = `
          ${isUsher ? usherPanel(g) : ''}
          <div class="pass ticket ${g.attending === 'no' ? 'cancelled' : ''}">
            <div class="pass-band"><span>${t('ticket_band')}</span></div>
            <p class="pass-label">${t('ticket_label')}</p>
            <h2 class="pass-name">${esc(g.name)}</h2>
            <div class="pass-pax"><b>${g.pax || '—'}</b><span>${Common.lang === 'ms' ? 'orang' : 'pax'}</span></div>
            <dl class="info-rows">
              <div><dt>${t('date')}</dt><dd>${t('date_val')}</dd></div>
              ${g.slot ? `<div><dt>${t('slot')}</dt><dd>${esc(slotText(g))}</dd></div>` : ''}
              <div><dt>${t('venue')}</dt><dd>${esc(C.venue.name)}</dd></div>
            </dl>
            <a class="btn btn-outline btn-sm" target="_blank" rel="noopener" href="https://waze.com/ul?q=${encodeURIComponent(C.venue.mapsQuery)}&navigate=yes">Waze</a>
            <a class="btn btn-outline btn-sm" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(C.venue.mapsQuery)}">Google Maps</a>
          </div>
          ${reconfirmBlock(g)}
          ${g.attending === 'yes' ? `<p class="small muted">${t('qr_note')}</p>` : ''}
          ${links(false)}`;
        break;

      case 'confirm':
        html = `
          <h2 class="section-title">${esc(t('welcome', { name: g.name }))}</h2>
          ${g.slot ? `<p class="muted">${t('slot')}: ${esc(slotText(g))}</p>` : ''}
          <p class="field-label">${t('how_many')}</p>
          ${stepper()}
          ${errorBox()}
          <button class="btn btn-primary btn-block btn-big" data-act="arrive">${t('arrived')}</button>
          <button class="btn-link" data-act="other">${t('not_you')}</button>`;
        break;

      case 'phone':
        html = `
          <h2 class="section-title">${t('checkin_title')}</h2>
          <form data-form="lookup">
            <p class="muted">${t('phone_prompt')}</p>
            ${phoneField()}
            ${errorBox()}
            <button class="btn btn-primary btn-block btn-big" type="submit">${t('continue')}</button>
          </form>
          <p class="small muted help">${t('help')}</p>`;
        break;

      case 'walkin':
        html = `
          <h2 class="section-title">${t('checkin_title')}</h2>
          <form data-form="walkin">
            <p class="muted">${t('no_record')}</p>
            <label class="field"><span>${t('name')}</span><input name="name" maxlength="100" autocomplete="name" required></label>
            ${phoneField(state.phone || '')}
            <div class="field"><span>${t('side')}</span>
              <div class="segmented">
                <label><input type="radio" name="side" value="groom" checked><span>${t('groom_side')}</span></label>
                <label><input type="radio" name="side" value="bride"><span>${t('bride_side')}</span></label>
              </div>
            </div>
            <p class="field-label">${t('how_many')}</p>
            ${stepper()}
            ${errorBox()}
            <button class="btn btn-primary btn-block btn-big" type="submit">${t('arrived')}</button>
          </form>`;
        break;
    }
    view.innerHTML = html;
    view.querySelectorAll('input[name="phone"]').forEach(Common.attachPhone);
    tickClock();
  }

  function tickClock() {
    const el = $('#liveClock');
    if (el) el.textContent = new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Kuala_Lumpur' });
  }
  setInterval(tickClock, 1000);

  // ---------- Actions ----------
  const go = (step, extra = {}) => { Object.assign(state, { step, error: '' }, extra); render(); };
  const showGuest = (g) => go(g.checkedIn ? 'pass' : state.mode === 'personal' ? 'personal' : 'confirm', { guest: g, pax: g.arrivedPax || g.pax || 1 });
  const fail = (res) => {
    if (res && res.error === 'CHECKIN_CLOSED') return go('closed');
    state.error = res && res.error === 'INVALID' ? t('invalid') : t('err');
    render();
  };
  // Remember the guest on this phone so the album and later visits recognise them without typing
  const remember = (g, phone) => {
    if (usherToken) return; // don't overwrite an usher device with a guest's identity
    const mine = Common.myRsvp() || {};
    Common.saveMyRsvp(Object.assign({}, mine.id === g.id ? mine : {}, { id: g.id, name: g.name, pax: g.pax, slot: g.slot, attending: g.attending, phone: phone || (mine.id === g.id ? mine.phone : '') || '' }));
  };
  // Came from a table QR (photos.html → "Daftar Kehadiran"): go straight back to the album after checking in
  const backToAlbum = (g) => {
    if (g && g.checkedIn && table && !isUsher) setTimeout(() => location.replace(photosUrl), 1500);
  };
  async function busy(btn, fn) {
    if (btn) btn.disabled = true;
    try { await fn(); } catch (e) { console.error(e); fail(); } finally { if (btn && btn.isConnected) btn.disabled = false; }
  }

  view.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'pax-' || act === 'pax+') {
      state.pax = Math.min(C.maxPax, Math.max(1, state.pax + (act === 'pax+' ? 1 : -1)));
      $('#paxInput').value = state.pax;
      return;
    }
    if (act === 'other') { localStorage.removeItem('wedding_my_rsvp'); return go('phone', { guest: null }); }
    if (act === 'reconfirm-reset') { state.guest.reconfirm = ''; return render(); }
    busy(b, async () => {
      const id = state.guest.id;
      const res = act === 'arrive' ? await API.call('selfCheckin', { id, pax: state.pax })
        : act === 'reconfirm' ? await API.call('reconfirm', { id, value: b.dataset.val })
        : act === 'usher-in' || act === 'usher-undo' ? await API.usher('checkin', { id, value: act === 'usher-in', pax: state.pax })
        : act === 'goodies' || act === 'goodies-undo' ? await API.usher('goodies', { id, value: act === 'goodies' })
        : null;
      if (!res || !res.ok) return fail(res);
      if (act === 'arrive') remember(res.guest);
      showGuest(res.guest);
      backToAlbum(res.guest);
    });
  });

  view.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target.elements, kind = e.target.dataset.form;
    const phone = Common.phoneValue(f.phone);
    if (phone.length < 9 || (kind === 'walkin' && !f.name.value.trim())) { state.error = t('invalid'); return render(); }
    busy(e.submitter, async () => {
      if (kind === 'lookup') {
        const res = await API.call('lookup', { phone });
        if (res.ok) {
          if (!res.checkinOpen && !res.guest.checkedIn) return go('closed');
          remember(res.guest, phone);
          return showGuest(res.guest);
        }
        if (res.error === 'NOT_FOUND') return res.checkinOpen === false ? go('closed') : go('walkin', { phone: Common.formatMY(phone), pax: 1 });
        return fail(res);
      }
      const res = await API.call('walkin', { name: f.name.value.trim(), phone, side: f.side.value, pax: state.pax });
      if (!res.ok) return fail(res);
      remember(res.guest, phone);
      showGuest(res.guest);
      backToAlbum(res.guest);
    });
  });

  // ---------- Start ----------
  (async () => {
    try {
      if (usherToken) isUsher = !!(await API.usher('usherWhoami').catch(() => ({}))).ok;
      if (state.mode === 'personal') {
        const res = await API.call('guest', { id: params.get('id') });
        if (!res.ok) return go('notfound');
        remember(res.guest);
        return showGuest(res.guest);
      }
      const mine = Common.myRsvp();
      if (mine && mine.id) {
        const res = await API.call('guest', { id: mine.id });
        if (res.ok) {
          if (!res.checkinOpen && !res.guest.checkedIn) return go('closed');
          return showGuest(res.guest);
        }
        localStorage.removeItem('wedding_my_rsvp'); // deleted from the dashboard
      }
      go('phone');
    } catch (err) { console.error(err); state.step = 'notfound'; render(); }
  })();
})();
