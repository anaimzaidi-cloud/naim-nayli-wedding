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
  }
};
