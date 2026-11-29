// =====================================================================
//  WEDDING CONFIG — edit this file to update the invitation details.
// =====================================================================
window.WEDDING = {
  // Paste your Google Apps Script Web App URL here (see README.md).
  // Leave empty to run in DEMO mode (data saved only in this browser).
  APPS_SCRIPT_URL: 'https://script.google.com/macros/s/AKfycbzo91T8DXZOV-n8cyjfP8lHimaLfzqbwRfiaONXi2mP5HZMzj0WBsxXTxFtz_UXnbjc/exec',

  groom: { full: 'Muhammad Akhmal Naim Bin Muhamad Zaidi', short: 'Naim' },
  bride: { full: 'Nayli Nabihah Binti Jasni', short: 'Nayli' },

  groomParents: { father: 'Muhamad Zaidi Bin Yaakob', mother: 'Saniah Binti Omar' },
  brideParents: { father: 'Jasni Bin Zainon', mother: 'Khadijah Binti Wazir' },

  // Visual theme: 'glass' (liquid glass + Peranakan) or 'classic' (original Peranakan).
  // You can also preview either one with ?theme=glass or ?theme=classic in the URL.
  theme: 'glass',

  // Joint majlis: both families invite to the same event. Default wording when a link
  // has no side. Links with ?host=bride (or a bride-side group link) show Nayli's
  // parents as hosts, "Nayli & Naim" order and the bride-side contacts.
  host: 'groom',

  hashtag: '#TheNaimNayliWedding',

  // Background song: put an MP3 at this path (or a full https URL). It starts when the guest
  // taps "Buka Jemputan" and can be paused with the floating music button. Set src: '' to disable.
  music: { src: 'assets/music/wedding-song.mp3', volume: 0.6, startAt: 0 },

  // Event date/time (Malaysia time, UTC+8)
  date: '2027-06-05',
  startTime: '11:00',
  endTime: '16:00',

  venue: {
    name: 'Dewan Kenangan (MPSPK)',
    address: 'Aras 1, Menara MPSPK, Jalan Patani, 08000 Sungai Petani, Kedah',
    mapsQuery: 'Menara MPSPK, Jalan Patani, 08000 Sungai Petani, Kedah'
  },

  // Arrival time slots. If you change the IDs, also update SLOT_IDS in apps-script/Code.gs
  slots: [
    { id: 's1', start: '11:00', end: '12:00', label: { ms: '11.00 pagi – 12.00 tengah hari', en: '11:00 AM – 12:00 PM' } },
    { id: 's2', start: '12:00', end: '13:00', label: { ms: '12.00 tengah hari – 1.00 petang', en: '12:00 PM – 1:00 PM' } },
    { id: 's3', start: '13:00', end: '14:00', label: { ms: '1.00 petang – 2.00 petang', en: '1:00 PM – 2:00 PM' } },
    { id: 's4', start: '14:00', end: '15:00', label: { ms: '2.00 petang – 3.00 petang', en: '2:00 PM – 3:00 PM' } },
    { id: 's5', start: '15:00', end: '16:00', label: { ms: '3.00 petang – 4.00 petang', en: '3:00 PM – 4:00 PM' } }
  ],
  defaultCapacity: 200, // 1000 pax booked ÷ 5 slots. Used in demo mode; live capacity is managed from the dashboard
  maxPax: 10,

  relations: [
    { id: 'family', ms: 'Keluarga', en: 'Family' },
    { id: 'relatives', ms: 'Saudara-mara', en: 'Relatives' },
    { id: 'friends', ms: 'Sahabat', en: 'Friends' },
    { id: 'colleagues', ms: 'Rakan Sekerja', en: 'Colleagues' },
    { id: 'neighbours', ms: 'Jiran', en: 'Neighbours' },
    { id: 'others', ms: 'Lain-lain', en: 'Others' }
  ],

  // Programme (tentative — edit freely)
  programme: [
    { time: '11:00', ms: 'Ketibaan tetamu & jamuan makan', en: 'Arrival of guests & lunch' },
    { time: '12:30', ms: 'Ketibaan pengantin', en: 'Arrival of the bride & groom' },
    { time: '13:00', ms: 'Upacara bersanding & sesi bergambar', en: 'Bersanding ceremony & photo session' },
    { time: '16:00', ms: 'Majlis bersurai', en: 'End of event' }
  ],

  // Contacts per side (phone in international format without +, e.g. 60123456789)
  contacts: {
    groom: [
      { name: 'Naim', role: { ms: 'Pengantin Lelaki', en: 'Groom' }, phone: '60145284585' },
      { name: 'Muhamad Zaidi', role: { ms: 'Bapa Pengantin Lelaki', en: "Groom's Father" }, phone: '60199853568' }
    ],
    bride: [
      { name: 'Nayli', role: { ms: 'Pengantin Perempuan', en: 'Bride' }, phone: '60192463571' },
      { name: 'Jasni', role: { ms: 'Bapa Pengantin Perempuan', en: "Bride's Father" }, phone: '60000000000' }
    ]
  },

  // Event-hub content shown from the table QR (photos.html). These are the DEFAULTS:
  // once you save from Dashboard → Content, the saved version is used instead.
  content: {
    story: [
      {
        when: { ms: 'Zaman sekolah', en: 'School days' },
        title: { ms: 'Rakan Sekelas', en: 'Classmates' },
        text: {
          ms: 'Kisah kami bermula di bangku sekolah menengah. Naim dan Nayli duduk di dalam kelas yang sama — berkongsi buku, kerja kumpulan dan gelak tawa zaman remaja. Ketika itu, tiada siapa menyangka persahabatan kecil itu akan menjadi sebuah kisah yang panjang.',
          en: 'Our story began in secondary school. Naim and Nayli sat in the same class — sharing books, group projects and teenage laughter. Back then, no one imagined that a small friendship would become a lifelong story.'
        }
      },
      {
        when: { ms: 'Selepas sekolah', en: 'After school' },
        title: { ms: 'Haluan Berbeza', en: 'Different Paths' },
        text: {
          ms: 'Tamat persekolahan, kami membawa haluan masing-masing — mengejar cita-cita, menempuh pengajian dan alam pekerjaan. Bertahun-tahun lamanya kami tidak bersua, hanya sesekali bertanya khabar dari jauh.',
          en: 'After school we went our separate ways — chasing dreams, studies and careers. For many years we never met, only occasionally asking about each other from afar.'
        }
      },
      {
        when: { ms: 'Bertahun kemudian', en: 'Years later' },
        title: { ms: 'Takdir Mempertemukan', en: 'Fate Brought Us Back' },
        text: {
          ms: 'Namun takdir Allah itu indah. Selepas jarak dan masa yang begitu lama, kami dipertemukan semula. Perbualan yang dahulu ringkas menjadi panjang, dan rasa yang tidak pernah diduga mula berputik. Kami sendiri tidak percaya — kisah dari bilik darjah itu masih bertahan hingga ke hari ini.',
          en: "But Allah's plan is beautiful. After so many years apart, we found each other again. Short conversations became long ones, and an unexpected feeling began to grow. We still can't believe it — a story from the classroom has lasted until today."
        }
      },
      {
        when: { ms: '5 Jun 2027', en: '5 June 2027' },
        title: { ms: 'Satu Lafaz, Selamanya', en: 'One Vow, Forever' },
        text: {
          ms: 'Dengan restu keluarga, kami memilih untuk melangkah bersama. Hari ini, rakan sekelas itu menjadi teman hidup. Terima kasih kerana menjadi sebahagian daripada kisah kami.',
          en: 'With our families\' blessings, we chose to walk this path together. Today, those classmates become life partners. Thank you for being part of our story.'
        }
      }
    ],
    // Food stations (tentative) — the floor plan boxes with kind 'station' use these ids
    stations: [
      { id: 'st1', color: '#1F7A6F', name: { ms: 'Hidangan Utama', en: 'Main Course' }, items: ['Nasi minyak', 'Ayam masak merah', 'Daging kuzi', 'Dalca sayur', 'Acar buah'] },
      { id: 'st2', color: '#C9466F', name: { ms: 'Sudut Nyonya', en: 'Nyonya Corner' }, items: ['Laksa Nyonya', 'Pai tee', 'Kuih lapis', 'Seri muka', 'Onde-onde'] },
      { id: 'st3', color: '#C9A24B', name: { ms: 'Pencuci Mulut', en: 'Desserts' }, items: ['Cendol', 'Puding roti', 'Buah-buahan'] },
      { id: 'st4', color: '#3FA7A0', name: { ms: 'Minuman', en: 'Drinks' }, items: ['Air sirap bandung', 'Teh tarik', 'Air mineral'] }
    ],
    // Floor plan in % of the hall (x, y = top-left; w, h = size). kind: fixed | zone | station
    plan: [
      { id: 'stage', kind: 'fixed', label: { ms: 'Pelamin', en: 'Dais' }, x: 33, y: 3, w: 34, h: 12 },
      { id: 'tables', kind: 'zone', label: { ms: 'Meja Tetamu', en: 'Guest Tables' }, x: 23, y: 22, w: 54, h: 58 },
      { id: 'entry', kind: 'fixed', label: { ms: 'Pintu Masuk', en: 'Entrance' }, x: 38, y: 88, w: 24, h: 9 },
      { id: 'st1', kind: 'station', x: 2, y: 22, w: 18, h: 26 },
      { id: 'st2', kind: 'station', x: 80, y: 22, w: 18, h: 26 },
      { id: 'st3', kind: 'station', x: 2, y: 54, w: 18, h: 26 },
      { id: 'st4', kind: 'station', x: 80, y: 54, w: 18, h: 26 }
    ]
  }
};
