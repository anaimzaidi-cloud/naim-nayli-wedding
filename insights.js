// Live event insights shared by the dashboard (Live tab) and the usher tablet (Status tab).
// Door count = gift-pad taps (1 gift per person at the entrance).
window.Insights = (function () {
  const C = window.WEDDING;
  const slots = C.slots;
  const truthy = (v) => v === true || v === 'TRUE' || v === 'true';
  const toMin = (hm) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
  const myt = (t) => {
    const d = new Date(t);
    return {
      date: d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }),
      min: toMin(d.toLocaleTimeString('en-GB', { timeZone: 'Asia/Kuala_Lumpur', hour: '2-digit', minute: '2-digit', hour12: false }))
    };
  };
  // Before the first slot counts as slot 1, after the last as the last slot
  function slotAt(t) {
    const m = myt(t).min;
    return (slots.find((s) => m >= toMin(s.start) && m < toMin(s.end)) || (m < toMin(slots[0].start) ? slots[0] : slots[slots.length - 1])).id;
  }

  // `now` can be overridden with ?now=2027-06-05T12:10 (Malaysia time) to rehearse the day
  function nowFromUrl() {
    const q = new URLSearchParams(location.search).get('now');
    return q ? new Date(q + (q.length <= 16 ? ':00+08:00' : '')).getTime() : Date.now();
  }

  function compute({ rsvps = [], gifts = { stock: 0, given: 0, remaining: 0 }, giftEvents = [], pendingPhotos = 0, now = nowFromUrl() }) {
    const yes = rsvps.filter((r) => r.attending === 'yes' && !truthy(r.walkIn));
    const bySlot = {};
    slots.forEach((s) => { bySlot[s.id] = { slot: s, expected: 0, door: 0 }; });
    yes.forEach((r) => { if (bySlot[r.slot]) bySlot[r.slot].expected += Number(r.pax) || 0; });
    giftEvents.forEach((e) => { bySlot[slotAt(e.timestamp)].door += Number(e.count) || 0; });
    const expectedTotal = yes.reduce((a, r) => a + (Number(r.pax) || 0), 0);

    const p = myt(now);
    const first = toMin(slots[0].start), last = toMin(slots[slots.length - 1].end);
    const phase = p.date < C.date ? 'before' : p.date > C.date ? 'after' : p.min < first ? 'before' : p.min >= last ? 'after' : 'live';
    const onDay = p.date === C.date;
    const current = phase === 'live' ? slots.find((s) => p.min >= toMin(s.start) && p.min < toMin(s.end)) : null;
    const next = phase === 'after' ? null : onDay ? slots.find((s) => toMin(s.start) > p.min) || null : slots[0];
    const minsToNext = next && onDay ? toMin(next.start) - p.min : null;

    // Arrival rate (people through the door in the last 10 minutes) → minutes until gifts run out
    const rate10 = giftEvents.filter((e) => now - new Date(e.timestamp).getTime() <= 10 * 60e3 && now >= new Date(e.timestamp).getTime())
      .reduce((a, e) => a + (Number(e.count) || 0), 0);
    const etaMin = rate10 > 0 && gifts.remaining > 0 ? Math.round(gifts.remaining / (rate10 / 10)) : null;

    // Projected gift need = given so far + expected still to come in slots that haven't ended
    const stillToCome = slots.reduce((a, s) => {
      const ended = phase === 'after' || (onDay && p.min >= toMin(s.end));
      return a + (ended ? 0 : Math.max(0, bySlot[s.id].expected - bySlot[s.id].door));
    }, 0);
    const projectedNeed = gifts.given + stillToCome;
    const shortBy = projectedNeed - gifts.stock;

    const alerts = [];
    const add = (level, ms, en) => alerts.push({ level, ms, en });
    if (gifts.stock > 0 && gifts.remaining <= 0) add('danger', 'Cenderahati telah habis!', 'Gifts have run out!');
    else if (gifts.stock > 0 && gifts.remaining <= Math.max(20, gifts.stock * 0.1)) add('warn', `Cenderahati tinggal ${gifts.remaining} — maklumkan pengurus stor.`, `Only ${gifts.remaining} gifts left — tell the store manager.`);
    if (etaMin !== null && etaMin < 45) add('warn', `Pada kadar semasa, cenderahati habis dalam ~${etaMin} minit.`, `At the current rate, gifts run out in ~${etaMin} min.`);
    if (shortBy > 0) add('warn', `Jangkaan kurang ${shortBy} cenderahati — sediakan stok tambahan.`, `Projected shortfall of ${shortBy} gifts — prepare extra stock.`);
    if (current) {
      const c = bySlot[current.id];
      if (c.door - c.expected >= 10 && c.door > c.expected * 1.15) add('info', `Slot semasa lebih ramai dari jangkaan (+${c.door - c.expected} orang) — pantau makanan.`, `Current slot is busier than expected (+${c.door - c.expected}) — watch the food.`);
    }
    if (next && minsToNext !== null && minsToNext <= 20 && bySlot[next.id].expected >= 30) {
      add('info', `Slot ${next.label.ms} bermula dalam ${minsToNext} minit — dijangka ${bySlot[next.id].expected} orang. Sedia petugas di pintu.`,
        `Slot ${next.label.en} starts in ${minsToNext} min — ${bySlot[next.id].expected} expected. Get ushers to the door.`);
    }
    if (pendingPhotos > 0) add('info', `${pendingPhotos} gambar/video menunggu kelulusan.`, `${pendingPhotos} photos/videos waiting for approval.`);
    if (!alerts.length) add('ok', 'Semua lancar.', 'All smooth.');

    return {
      phase, current, next, minsToNext, bySlot, expectedTotal, door: gifts.given, stock: gifts.stock, remaining: gifts.remaining,
      rate10, etaMin, projectedNeed, shortBy, pendingPhotos, alerts
    };
  }

  return { compute, slotAt };
})();
