(function () {
  const C = window.WEDDING;
  const { $, esc, params, t, L } = Common;
  const view = $('#view');
  const adminKey = localStorage.getItem('wedding_admin_key'); // set when an usher has signed in to the dashboard on this phone

  Common.initLang({
    ms: {
      walimah: 'Walimatul Urus', loading: 'Memuatkan…', hello: 'Assalamualaikum, {name}', welcome: 'Selamat datang, {name}!',
      date: 'Tarikh', date_val: 'Sabtu, 5 Jun 2027', slot: 'Slot kehadiran', pax: 'Bilangan tetamu', people: '{n} orang',
      still_coming: 'Adakah anda masih dapat hadir?', yes_coming: 'Ya, saya hadir', not_coming: 'Tidak dapat hadir',
      thanks_yes: 'Terima kasih! Kami menantikan kehadiran anda.', thanks_no: 'Terima kasih atas makluman. Doa anda amat kami hargai.',
      change: 'Tukar jawapan', qr_title: 'QR Kehadiran Anda', qr_note: 'Pada hari majlis, imbas QR di pintu masuk atau tunjukkan QR ini kepada petugas.',
      checkin_title: 'Daftar Kehadiran', how_many: 'Berapa orang yang hadir bersama anda?', arrived: 'Saya sudah sampai',
      not_you: 'Bukan anda? Guna nombor telefon lain', phone_prompt: 'Masukkan nombor telefon yang digunakan semasa RSVP',
      phone: 'No. Telefon', continue: 'Teruskan', no_record: 'Tiada rekod RSVP untuk nombor ini — tidak mengapa! Isi maklumat ringkas:',
      name: 'Nama', side: 'Tetamu pihak', groom_side: 'Pengantin Lelaki', bride_side: 'Pengantin Perempuan',
      done_title: 'Selamat datang!', done_text: 'Kehadiran anda telah direkodkan. Terima kasih kerana meraikan hari bahagia kami.',
      already: 'Anda telah mendaftar kehadiran.', share: 'Kongsi Gambar & Ucapan', view_invite: 'Lihat Jemputan',
      closed: 'Pendaftaran kehadiran dibuka pada hari majlis (Sabtu, 5 Jun 2027). Jumpa anda nanti!',
      not_found: 'Pautan tidak sah atau rekod tidak dijumpai.', err: 'Ralat berlaku. Sila cuba lagi.', invalid: 'Sila isi nama dan nombor telefon yang sah.',
      usher: 'Petugas: daftar masuk tetamu', usher_in: 'Daftar Masuk', usher_done: 'Sudah daftar masuk', usher_undo: 'Batal',
      status_yes: 'Disahkan hadir', status_no: 'Tidak hadir', status_in: 'Sudah tiba', walkin: 'Tetamu tanpa RSVP'
    },
    en: {
      walimah: 'Wedding Reception', loading: 'Loading…', hello: 'Hello, {name}', welcome: 'Welcome, {name}!',
      date: 'Date', date_val: 'Saturday, 5th June 2027', slot: 'Arrival slot', pax: 'Guests', people: '{n} pax',
      still_coming: 'Are you still able to attend?', yes_coming: "Yes, I'm coming", not_coming: "Can't make it",
      thanks_yes: "Thank you! We look forward to seeing you.", thanks_no: 'Thank you for letting us know. Your prayers mean a lot to us.',
      change: 'Change answer', qr_title: 'Your Attendance QR', qr_note: 'On the day, scan the QR at the entrance or show this QR to our usher.',
      checkin_title: 'Arrival Check-in', how_many: 'How many people came with you (incl. you)?', arrived: "I've arrived",
      not_you: 'Not you? Use another phone number', phone_prompt: 'Enter the phone number you used for RSVP',
      phone: 'Phone Number', continue: 'Continue', no_record: "No RSVP found for this number — no problem! Fill in a few details:",
      name: 'Name', side: 'Guest of', groom_side: 'Groom', bride_side: 'Bride',
      done_title: 'Welcome!', done_text: 'Your attendance has been recorded. Thank you for celebrating with us.',
      already: "You're already checked in.", share: 'Share Photos & Wishes', view_invite: 'View Invitation',
      closed: 'Check-in opens on the wedding day (Saturday, 5th June 2027). See you there!',
      not_found: 'Invalid link or record not found.', err: 'Something went wrong. Please try again.', invalid: 'Please enter a name and valid phone number.',
      usher: 'Usher: check in this guest', usher_in: 'Check In', usher_done: 'Checked in', usher_undo: 'Undo',
      status_yes: 'Confirmed', status_no: 'Not attending', status_in: 'Arrived', walkin: 'Walk-in guest'
    }
  }, () => render());

  if (API.DEMO) $('#demoBanner').hidden = false;
  const host = C.host === 'bride' ? 'bride' : 'groom';
  $('#coupleName').innerHTML = Common.couple(host).map((p) => esc(p.short)).join(' <em>&amp;</em> ');

  const state = { mode: params.has('checkin') ? 'checkin' : params.get('id') ? 'personal' : 'none', step: 'loading', guest: null, error: '', pax: 1, flash: '' };
  if (state.mode === 'none') { location.replace('./'); return; }

  // ---------- Rendering ----------
  const stepper = () => `
    <div class="stepper big-stepper">
      <button type="button" data-act="pax-" aria-label="-">&minus;</button>
      <input id="paxInput" type="number" value="${state.pax}" readonly>
      <button type="button" data-act="pax+" aria-label="+">+</button>
    </div>`;
  const errorBox = () => (state.error ? `<p class="form-error">${esc(state.error)}</p>` : '');
  const slotText = (g) => g.slotLabel && Common.lang === 'ms' ? g.slotLabel : L((C.slots.find((s) => s.id === g.slot) || {}).label) || '—';
  const infoRows = (g) => `
    <dl class="info-rows">
      <div><dt>${t('date')}</dt><dd>${t('date_val')}</dd></div>
      ${g.slot ? `<div><dt>${t('slot')}</dt><dd>${esc(slotText(g))}</dd></div>` : ''}
      <div><dt>${t('pax')}</dt><dd>${t('people', { n: g.checkedIn ? g.arrivedPax || g.pax : g.pax })}</dd></div>
    </dl>`;
  const statusPills = (g) => [
    g.checkedIn ? `<span class="pill-s in">✓ ${t('status_in')}</span>` : '',
    !g.checkedIn && g.reconfirm === 'yes' ? `<span class="pill-s yes">${t('status_yes')}</span>` : '',
    g.attending === 'no' ? `<span class="pill-s no">${t('status_no')}</span>` : '',
    g.walkIn ? `<span class="pill-s">${t('walkin')}</span>` : ''
  ].join('');
  const successBlock = (title, text) => `
    <div class="success">
      <div class="tick"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="24"/><path d="M15 27l7 7 15-16"/></svg></div>
      <h2 class="section-title">${title}</h2>
      <p>${text}</p>
    </div>`;

  function render() {
    if (state.step === 'loading') return;
    const g = state.guest;
    let html = '';
    switch (state.step) {
      case 'closed': html = `<h2 class="section-title">${t('checkin_title')}</h2><p>${t('closed')}</p>${linksBlock(false)}`; break;
      case 'notfound': html = `<p>${t('not_found')}</p>${linksBlock(false)}`; break;

      case 'personal':
        html = `
          ${adminKey ? usherPanel(g) : ''}
          <h2 class="section-title">${esc(t('hello', { name: g.name }))}</h2>
          <div class="pills">${statusPills(g)}</div>
          ${infoRows(g)}
          ${g.checkedIn ? '' : reconfirmBlock(g)}
          ${g.attending === 'yes' ? `
            <div class="my-qr">
              <p class="my-qr-title">${t('qr_title')}</p>
              <div class="qr-box">${Common.qrSvg(Common.guestUrl(g.id))}</div>
              <p class="small muted">${t('qr_note')}</p>
            </div>` : ''}
          ${linksBlock(g.checkedIn)}`;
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
          <p class="muted">${t('phone_prompt')}</p>
          <form data-form="lookup">
            <label class="field"><span>${t('phone')}</span>
              <span class="phone-field"><span class="cc">+60</span><input name="phone" type="tel" inputmode="numeric" maxlength="14" autocomplete="tel-national" placeholder="12-345 6789" required></span>
            </label>
            ${errorBox()}
            <button class="btn btn-primary btn-block btn-big" type="submit">${t('continue')}</button>
          </form>`;
        break;

      case 'walkin':
        html = `
          <h2 class="section-title">${t('checkin_title')}</h2>
          <p class="muted">${t('no_record')}</p>
          <form data-form="walkin">
            <label class="field"><span>${t('name')}</span><input name="name" maxlength="100" autocomplete="name" required></label>
            <label class="field"><span>${t('phone')}</span>
              <span class="phone-field"><span class="cc">+60</span><input name="phone" type="tel" inputmode="numeric" maxlength="14" value="${esc(state.phone || '')}" required></span>
            </label>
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

      case 'done':
        html = `${successBlock(t('done_title'), state.flash || t('done_text'))}${infoRows(g)}${linksBlock(true)}`;
        break;
    }
    view.innerHTML = html;
    view.querySelectorAll('input[name="phone"]').forEach(Common.attachPhone);
  }

  function reconfirmBlock(g) {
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

  function usherPanel(g) {
    return `<div class="usher">
      <p class="field-label">${t('usher')}</p>
      ${g.checkedIn
        ? `<p><b>✓ ${t('usher_done')}</b> · ${t('people', { n: g.arrivedPax || g.pax })}</p><button class="btn-link" data-act="usher-undo">${t('usher_undo')}</button>`
        : `${stepper()}<button class="btn btn-primary btn-block btn-big" data-act="usher-in">${t('usher_in')}</button>`}
    </div>`;
  }

  function linksBlock(withShare) {
    return `<div class="btn-row">
      ${withShare ? `<a class="btn btn-primary" href="photos.html">${t('share')}</a>` : ''}
      <a class="btn btn-outline" href="./">${t('view_invite')}</a>
    </div>`;
  }

  // ---------- Actions ----------
  const go = (step, extra = {}) => { Object.assign(state, { step, error: '' }, extra); render(); };
  const fail = (res) => {
    if (res && res.error === 'CHECKIN_CLOSED') return go('closed');
    state.error = res && res.error === 'INVALID' ? t('invalid') : t('err');
    render();
  };
  const remember = (g, phone) => {
    if (adminKey) return; // don't overwrite an usher's phone with a guest's identity
    const mine = Common.myRsvp() || {};
    if (mine.id !== g.id) Common.saveMyRsvp({ id: g.id, name: g.name, pax: g.pax, slot: g.slot, attending: g.attending, phone: phone || mine.phone || '' });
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
      let res;
      if (act === 'arrive') {
        res = await API.call('selfCheckin', { id: state.guest.id, pax: state.pax });
      } else if (act === 'reconfirm') {
        res = await API.call('reconfirm', { id: state.guest.id, value: b.dataset.val });
        if (res.ok) return go('personal', { guest: res.guest });
      } else if (act === 'usher-in' || act === 'usher-undo') {
        res = await API.admin(adminKey, 'checkin', { id: state.guest.id, value: act === 'usher-in', pax: state.pax });
        if (res.ok) return go('personal', { guest: res.guest });
      }
      if (!res.ok) return fail(res);
      remember(res.guest);
      go('done', { guest: res.guest, flash: '' });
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
          if (!res.checkinOpen) return go('closed');
          remember(res.guest, phone);
          return res.guest.checkedIn ? go('done', { guest: res.guest, flash: t('already') }) : go('confirm', { guest: res.guest, pax: res.guest.pax || 1 });
        }
        if (res.error === 'NOT_FOUND') return res.checkinOpen === false ? go('closed') : go('walkin', { phone: Common.formatMY(phone), pax: 1 });
        return fail(res);
      }
      const res = await API.call('walkin', { name: f.name.value.trim(), phone, side: f.side.value, pax: state.pax });
      if (!res.ok) return fail(res);
      remember(res.guest, phone);
      go('done', { guest: res.guest, flash: '' });
    });
  });

  // ---------- Start ----------
  (async () => {
    try {
      if (state.mode === 'personal') {
        const res = await API.call('guest', { id: params.get('id') });
        if (!res.ok) return go('notfound');
        state.pax = res.guest.arrivedPax || res.guest.pax || 1;
        if (!adminKey) remember(res.guest);
        return go('personal', { guest: res.guest });
      }
      const mine = Common.myRsvp();
      if (mine && mine.id) {
        const res = await API.call('guest', { id: mine.id });
        if (res.ok) {
          if (!res.checkinOpen) return go('closed');
          return res.guest.checkedIn ? go('done', { guest: res.guest, flash: t('already') }) : go('confirm', { guest: res.guest, pax: res.guest.pax || 1 });
        }
      }
      go('phone');
    } catch (err) { console.error(err); state.step = 'notfound'; render(); }
  })();
})();
