(function () {
  const C = window.WEDDING;
  const { $, esc, params, t } = Common;
  const CHUNK = 4 * 1024 * 1024; // multiple of 256 KB (Drive resumable upload requirement)
  const MAX_VIDEO_SECONDS = 60;
  const MAX_BYTES = { image: 15 * 1024 * 1024, video: 150 * 1024 * 1024 };
  const QUOTA_KEY = 'wedding_photo_quota';
  const table = (params.get('t') || '').slice(0, 10);

  Common.initLang({
    ms: {
      walimah: 'Walimatul Urus', title: 'Kongsi Momen Indah', table: 'Meja {n}',
      intro: 'Rakamkan detik indah majlis kami dan titipkan ucapan anda. Gambar akan dipaparkan selepas disemak.',
      name: 'Nama', caption: 'Ucapan / Kapsyen (pilihan)', take_photo: 'Ambil Gambar', take_video: 'Rakam Video', from_gallery: 'atau pilih dari galeri',
      send: 'Hantar', cancel: 'Batal', album: 'Album Majlis', empty: 'Gambar yang diluluskan akan dipaparkan di sini.',
      photos_left: 'Baki {n} gambar', videos_left: 'Baki {n} video · maks 60 saat', none_left: 'Had telah dicapai',
      need_name: 'Sila isi nama anda dahulu.', too_long: 'Video melebihi 60 saat. Sila rakam video yang lebih pendek.',
      too_big: 'Fail terlalu besar.', limit: 'Anda telah mencapai had perkongsian. Terima kasih!', uploading: 'Memuat naik… {p}%',
      done: 'Terima kasih! Momen anda telah dihantar dan akan dipaparkan selepas disemak.', err: 'Gagal memuat naik. Sila cuba lagi (pastikan internet stabil).',
      bad_type: 'Sila pilih gambar atau video.',
      nav_share: 'Kongsi', nav_programme: 'Aturcara', nav_menu: 'Menu', nav_story: 'Kisah',
      programme: 'Aturcara Majlis', tentative: 'Tentatif — tertakluk kepada perubahan.', plan: 'Pelan Dewan', plan_hint: 'Tekan stesen makanan untuk melihat menu.',
      menu: 'Menu Hidangan', menu_note: 'Menu tentatif.', couple: 'Mempelai', story: 'Kisah Kami',
      son_of: 'Putera kepada', daughter_of: 'Puteri kepada', groom: 'Pengantin Lelaki', bride: 'Pengantin Perempuan'
    },
    en: {
      walimah: 'Wedding Reception', title: 'Share Beautiful Moments', table: 'Table {n}',
      intro: 'Capture the beautiful moments of our day and leave your wishes. Photos appear after review.',
      name: 'Name', caption: 'Wishes / Caption (optional)', take_photo: 'Take Photo', take_video: 'Record Video', from_gallery: 'or choose from gallery',
      send: 'Send', cancel: 'Cancel', album: 'Wedding Album', empty: 'Approved photos will appear here.',
      photos_left: '{n} photos left', videos_left: '{n} video left · max 60s', none_left: 'Limit reached',
      need_name: 'Please enter your name first.', too_long: 'Video is longer than 60 seconds. Please record a shorter one.',
      too_big: 'File is too large.', limit: "You've reached the sharing limit. Thank you!", uploading: 'Uploading… {p}%',
      done: 'Thank you! Your moment has been sent and will appear after review.', err: 'Upload failed. Please try again (check your connection).',
      bad_type: 'Please choose a photo or video.',
      nav_share: 'Share', nav_programme: 'Programme', nav_menu: 'Menu', nav_story: 'Story',
      programme: 'Programme', tentative: 'Tentative — subject to change.', plan: 'Hall Plan', plan_hint: 'Tap a food station to see its menu.',
      menu: 'Menu', menu_note: 'Tentative menu.', couple: 'The Couple', story: 'Our Story',
      son_of: 'Son of', daughter_of: 'Daughter of', groom: 'Groom', bride: 'Bride'
    }
  }, () => { renderQuota(); renderContent(); if (table) $('#tableLine').textContent = '05 · 06 · 2027 · ' + t('table', { n: table }); });

  if (API.DEMO) $('#demoBanner').hidden = false;
  $('#coupleName').innerHTML = Common.couple(C.host).map((p) => esc(p.short)).join(' <em>&amp;</em> ');
  if (table) $('#tableLine').textContent = '05 · 06 · 2027 · ' + t('table', { n: table });

  const form = $('#shareForm'), F = form.elements;
  const mine = Common.myRsvp() || {};
  F.name.value = localStorage.getItem('wedding_photo_name') || mine.name || '';
  const guest = mine.id ? { id: mine.id } : null; // known RSVP guest on this phone (limits shared across their devices)

  // ---------- Hub navigation ----------
  function showSection(sec) {
    if (!document.querySelector(`[data-sec-panel="${sec}"]`)) sec = 'share';
    document.querySelectorAll('#hubNav button').forEach((b) => b.classList.toggle('active', b.dataset.sec === sec));
    document.querySelectorAll('[data-sec-panel]').forEach((p) => (p.hidden = p.dataset.secPanel !== sec));
    history.replaceState(null, '', '#' + sec);
  }
  $('#hubNav').addEventListener('click', (e) => {
    const b = e.target.closest('[data-sec]');
    if (b) { showSection(b.dataset.sec); window.scrollTo({ top: $('#hubNav').offsetTop - 10, behavior: 'smooth' }); }
  });
  showSection(location.hash.slice(1) || 'share');

  // ---------- Programme, menu & floor plan, story ----------
  let content = Common.defaultContent();
  let activeStation = '';
  const L = Common.L;
  function renderContent() {
    $('#timeline').innerHTML = (content.programme || []).map((p) => `<li><time>${esc(p.time)}</time><span>${esc(L(p))}</span></li>`).join('');

    const stations = content.stations || [];
    const byId = Object.fromEntries(stations.map((s) => [s.id, s]));
    $('#plan').innerHTML = (content.plan || []).map((it) => {
      const st = it.kind === 'station' ? byId[it.id] : null;
      // Stations show a big number (matches the menu list below) + a small name
      const inner = st ? `<b class="plan-num">${stations.indexOf(st) + 1}</b><small>${esc(L(st.name))}</small>` : `<span>${esc(L(it.label))}</span>`;
      const style = `left:${it.x}%;top:${it.y}%;width:${it.w}%;height:${it.h}%;${st ? `--c:${esc(st.color || '#1F7A6F')}` : ''}`;
      return `<button type="button" class="plan-item ${esc(it.kind)} ${st && st.id === activeStation ? 'active' : ''}" style="${style}" ${st ? `data-station="${esc(st.id)}"` : 'disabled'}>${inner}</button>`;
    }).join('');
    $('#stations').innerHTML = stations.map((s, i) => `
      <div class="station ${s.id === activeStation ? 'active' : ''}" id="station-${esc(s.id)}" style="--c:${esc(s.color || '#1F7A6F')}" data-station="${esc(s.id)}">
        <h3><span class="dot">${i + 1}</span>${esc(L(s.name))}</h3>
        <ul>${(s.items || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      </div>`).join('');

    const host = C.host === 'bride' ? 'bride' : 'groom';
    const bio = (p, parents, role, ofKey) => `
      <div class="bio">
        <p class="script bio-short">${esc(p.short)}</p>
        <p class="bio-full">${esc(p.full)}</p>
        <p class="small muted">${t(role)} · ${t(ofKey)} ${esc(parents.father)} &amp; ${esc(parents.mother)}</p>
      </div>`;
    const bios = [bio(C.groom, C.groomParents, 'groom', 'son_of'), bio(C.bride, C.brideParents, 'bride', 'daughter_of')];
    $('#bios').innerHTML = (host === 'bride' ? bios.reverse() : bios).join('<div class="bio-amp">&amp;</div>');
    $('#story').innerHTML = (content.story || []).map((c) => `
      <li><span class="story-when">${esc(L(c.when))}</span><h3>${esc(L(c.title))}</h3><p>${esc(L(c.text))}</p></li>`).join('');
  }
  document.addEventListener('click', (e) => {
    const s = e.target.closest('[data-station]');
    if (!s) return;
    activeStation = s.dataset.station;
    renderContent();
    if (s.classList.contains('plan-item')) $('#station-' + activeStation)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  renderContent();
  Common.loadContent().then((c) => { content = c; renderContent(); });
  let quota = Object.assign({ image: 5, video: 1 }, JSON.parse(localStorage.getItem(QUOTA_KEY) || '{}'));
  let selected = null; // { blob, kind, filename }

  const showErr = (m) => { $('#err').textContent = m || ''; $('#err').hidden = !m; };
  const showOk = (m) => { $('#okMsg').textContent = m || ''; $('#okMsg').hidden = !m; };

  function renderQuota() {
    $('#photoLeft').textContent = quota.image > 0 ? t('photos_left', { n: quota.image }) : t('none_left');
    $('#videoLeft').textContent = quota.video > 0 ? t('videos_left', { n: quota.video }) : t('none_left');
    $('#photoBtn').classList.toggle('disabled', quota.image <= 0);
    $('#videoBtn').classList.toggle('disabled', quota.video <= 0);
  }
  function setQuota(q) { if (q) { quota = q; localStorage.setItem(QUOTA_KEY, JSON.stringify(q)); renderQuota(); } }
  renderQuota();

  // ---------- Picking ----------
  const guessMime = (file) => file.type || ({ mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', heic: 'image/heic' }[(file.name.split('.').pop() || '').toLowerCase()] || '');

  function loadImage(url) {
    return new Promise((res, rej) => { const img = new Image(); img.onload = () => res(img); img.onerror = rej; img.src = url; });
  }
  async function compressImage(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      const scale = Math.min(1, 2048 / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.naturalWidth * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', 0.85));
      return blob && blob.size < file.size ? blob : file;
    } catch (e) {
      return file; // e.g. HEIC the browser can't decode: upload as-is
    } finally { URL.revokeObjectURL(url); }
  }
  const videoDuration = (url) => new Promise((res) => {
    const v = document.createElement('video');
    v.preload = 'metadata'; v.muted = true;
    v.onloadedmetadata = () => res(v.duration || 0);
    v.onerror = () => res(0);
    v.src = url;
  });

  $('#pickers').addEventListener('click', (e) => {
    if (e.target.closest('label') && !F.name.value.trim()) { e.preventDefault(); F.name.focus(); showErr(t('need_name')); }
  });

  form.addEventListener('change', async (e) => {
    const input = e.target;
    if (input.type !== 'file' || !input.files[0]) return;
    const file = input.files[0];
    input.value = '';
    showErr(''); showOk('');
    if (!F.name.value.trim()) { F.name.focus(); return showErr(t('need_name')); }
    const mime = guessMime(file);
    const kind = mime.startsWith('video/') ? 'video' : mime.startsWith('image/') ? 'image' : '';
    if (!kind) return showErr(t('bad_type'));
    if (quota[kind] <= 0) return showErr(t('limit'));
    const url = URL.createObjectURL(file);
    if (kind === 'video') {
      if (file.size > MAX_BYTES.video) return showErr(t('too_big'));
      const d = await videoDuration(url);
      if (d > MAX_VIDEO_SECONDS + 2) { URL.revokeObjectURL(url); return showErr(t('too_long')); }
      selected = { blob: file.type ? file : new Blob([file], { type: mime }), kind, filename: file.name };
      $('#preview').innerHTML = `<video src="${url}" controls playsinline muted></video>`;
    } else {
      const blob = await compressImage(file);
      if (blob.size > MAX_BYTES.image) return showErr(t('too_big'));
      selected = { blob: blob.type ? blob : new Blob([blob], { type: mime }), kind, filename: blob === file ? file.name : 'photo.jpg' };
      $('#preview').innerHTML = `<img src="${URL.createObjectURL(selected.blob)}" alt="">`;
    }
    $('#pickers').hidden = true;
    $('#previewWrap').hidden = false;
  });

  function reset() {
    selected = null;
    $('#preview').innerHTML = '';
    $('#previewWrap').hidden = true;
    $('#pickers').hidden = false;
    $('#progress').hidden = true;
    $('#progress i').style.width = '0';
  }
  $('#cancelBtn').addEventListener('click', reset);

  // ---------- Upload ----------
  const toBase64 = (blob) => new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(',')[1] || '');
    r.onerror = rej;
    r.readAsDataURL(blob);
  });
  async function retry(fn, tries = 3) {
    for (let i = 0; ; i++) {
      try {
        const res = await fn();
        if (res.ok || i >= tries - 1 || ['LIMIT_REACHED', 'INVALID', 'TOO_LARGE', 'NOT_FOUND', 'NOT_CHECKED_IN'].includes(res.error)) return res;
      } catch (e) { if (i >= tries - 1) throw e; }
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
    }
  }

  async function upload({ blob, kind, filename }, onProgress) {
    const deviceId = Common.deviceId();
    const init = await retry(() => API.call('photoInit', {
      deviceId, guestId: guest && guest.id, name: F.name.value.trim(), caption: F.caption.value.trim(), table,
      type: kind, mime: blob.type, size: blob.size, filename
    }));
    if (!init.ok) throw init;
    setQuota(init.remaining);
    let offset = 0;
    while (offset < blob.size) {
      const data = await toBase64(blob.slice(offset, offset + CHUNK));
      const res = await retry(() => API.call('photoChunk', { uploadId: init.uploadId, deviceId, offset, data }));
      if (!res.ok) throw res;
      if (res.done) break;
      offset = res.next;
      onProgress(offset / blob.size);
    }
    onProgress(1);
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!selected) return;
    if (!F.name.value.trim()) return showErr(t('need_name'));
    localStorage.setItem('wedding_photo_name', F.name.value.trim());
    const btn = $('#sendBtn'), bar = $('#progress i');
    btn.disabled = true; $('#cancelBtn').disabled = true;
    $('#progress').hidden = false;
    showErr('');
    const progress = (p) => { bar.style.width = Math.round(p * 100) + '%'; btn.textContent = t('uploading', { p: Math.round(p * 100) }); };
    progress(0.02);
    try {
      await upload(selected, progress);
      reset();
      F.caption.value = '';
      showOk(t('done'));
    } catch (err) {
      console.error(err);
      if (err && err.remaining) setQuota(err.remaining);
      showErr(err && err.error === 'LIMIT_REACHED' ? t('limit') : err && err.error === 'TOO_LARGE' ? t('too_big') : t('err'));
    } finally {
      btn.disabled = false; $('#cancelBtn').disabled = false; btn.textContent = t('send');
    }
  });

  // ---------- Gallery ----------
  const thumb = (p, w) => p.dataUrl || `https://drive.google.com/thumbnail?id=${encodeURIComponent(p.fileId)}&sz=w${w}`;
  let photos = [];
  async function loadGallery() {
    try {
      const res = await API.photos();
      if (!res.ok) return;
      photos = res.photos;
      $('#emptyGallery').hidden = photos.length > 0;
      $('#gallery').innerHTML = photos.map((p, i) => `
        <button type="button" data-i="${i}" aria-label="${esc(p.name)}">
          <img loading="lazy" src="${esc(thumb(p, 400))}" alt="" onerror="this.style.visibility='hidden'">
          ${p.type === 'video' ? '<span class="play">▶</span>' : ''}
        </button>`).join('');
    } catch (e) { console.error(e); }
  }
  $('#gallery').addEventListener('click', (e) => {
    const b = e.target.closest('[data-i]');
    if (!b) return;
    const p = photos[b.dataset.i];
    $('#lbBody').innerHTML = p.type === 'video' && !p.dataUrl
      ? `<iframe src="https://drive.google.com/file/d/${encodeURIComponent(p.fileId)}/preview" allow="autoplay; fullscreen" allowfullscreen></iframe>`
      : `<img src="${esc(thumb(p, 2000))}" alt="">`;
    $('#lbCaption').innerHTML = `<b>${esc(p.name)}</b>${p.caption ? '<br>' + esc(p.caption) : ''}`;
    $('#lightbox').hidden = false;
  });
  const closeLb = () => { $('#lightbox').hidden = true; $('#lbBody').innerHTML = ''; };
  $('#lbClose').addEventListener('click', closeLb);
  $('#lightbox').addEventListener('click', (e) => { if (e.target.id === 'lightbox') closeLb(); });

  loadGallery();
  setInterval(() => { if (!document.hidden) loadGallery(); }, 60000);
})();
