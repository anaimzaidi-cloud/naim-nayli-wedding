# Walimatul Urus · Naim & Nayli — Digital Invitation + RSVP Dashboard

Chinese Peranakan–themed wedding invitation with RSVP, arrival time slots (with capacity), group/personal
invitation links, and an admin dashboard for tracking and day-of check-in.

| File | Purpose |
|---|---|
| `index.html` | The invitation guests open (BM / EN toggle) |
| `dashboard.html` | Admin dashboard (password protected by admin key) |
| `config.js` | **All event details** — names, parents, venue, slots, programme, contacts |
| `apps-script/Code.gs` | Google Apps Script backend (stores data in a Google Sheet) |
| `api.js` | Front-end ↔ backend layer (also contains the offline demo mode) |

## 1. Preview locally (demo mode)

With `APPS_SCRIPT_URL` empty in `config.js`, data is saved in your browser only.

```powershell
python -m http.server 8080
```

- Invitation: http://localhost:8080/
- Dashboard: http://localhost:8080/dashboard.html (admin key: `demo`)

## 2. Connect Google Sheets (live data)

1. Create a new Google Sheet (e.g. "Wedding RSVP Naim Nayli").
2. **Extensions → Apps Script**. Delete the sample code and paste the contents of `apps-script/Code.gs`. Save.
3. In the function dropdown pick **`setup`** → **Run** → authorise. Open **Execution log** and copy the
   **Dashboard admin key** (you can change it later in *Project Settings → Script Properties → `ADMIN_KEY`*).
4. **Deploy → New deployment → Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Deploy and copy the **Web app URL** (ends in `/exec`).
5. Paste the URL into `config.js` → `APPS_SCRIPT_URL: 'https://script.google.com/macros/s/.../exec'`.

> If you edit `Code.gs` later, use **Deploy → Manage deployments → Edit → New version** so the same URL keeps working.

## 3. Publish the site (free)

Any static host works. Easiest options:

- **Netlify Drop**: go to app.netlify.com/drop and drag this folder in.
- **GitHub Pages**: push the folder to a repo → *Settings → Pages* → deploy from `main` branch.

## 4. Using it

**Dashboard → Groups & Links**
- Create a group per audience (e.g. *Keluarga Zaidi*, *Rakan sekerja Nayli*, *Jiran Taman X*), choose side and a
  suggested slot. Share the generated link (copy or WhatsApp button). Every RSVP from that link is tagged with the
  group, so the **Overview** shows exactly where guests came from.
- **Personal link builder** adds the guest's name on the cover ("Kepada: Encik Ahmad & Keluarga").

**Spreading guests across slots** — set capacity per slot on the Overview tab. Guests can only pick slots that still
have room for their party size; full slots are disabled. Assign different suggested slots to different groups to
balance the crowd.

**On the day** — open the **Check-in** tab on a phone/tablet at the entrance. It auto-selects the current slot;
search a name and tap *Check in*. Arrival counts update on the Overview.

**Other**: guests can re-submit with the same phone number to update their RSVP (no duplicates). Export the guest list
as CSV from the Guests tab. All raw data is also visible in the Google Sheet.

## 5. Wedding-day features

| Page | Who | Purpose |
|---|---|---|
| `photos.html?t=12` | Guests (table QR — the only QR) | Event hub: **Kongsi** (photo/video, 5 photos + 1 video per phone, ≤ 60 s) · **Aturcara** · **Menu & hall plan** · **Kisah Kami** |
| `guest.html?id=…` | Guests (link in WhatsApp) | Reception pass + **Hadir / Tidak Hadir** (Tidak Hadir is just recorded, no follow-up) |
| `kaunter.html` | Usher tablets (paired) | Gift pad with history/undo/±1 · Status (live alerts) · Foto (approve for screen) · Cari · + Baru |
| `dashboard.html` | Couple / floor manager | **Live** · RSVP · Guests · Links · Photos · Reminders · **Content** (story, programme, menu, floor plan) · Settings |
| `slideshow.html` | Hall screen | Approved photos + wishes |
| `print.html` | — | Table cards + poster with the album QR |

**After RSVP:** the guest gets the reception pass on WhatsApp right away — automatically via Twilio
(set `TWILIO_CONFIRM_CONTENT_SID` to an approved template with `{{1}}` name, `{{2}}` slot, `{{3}}` pass link), and a
**"Simpan Pas di WhatsApp"** button on the RSVP page works even without Twilio.

**Content** (story, programme, menu stations, floor plan) starts from the defaults in `config.js → content` and is
edited live from Dashboard → Content (drag/resize stations on the plan, then Save). Guests see changes immediately.

### Update the backend (needed once for these features)
1. Apps Script → replace all code with the new `apps-script/Code.gs` → Save.
2. Run **`setup`** again → authorise the new permissions (Google Drive for the photo album, external requests for
   Drive/Twilio uploads, triggers). The log shows the **Photo album folder** link (in your Drive).
3. **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy** (same URL, nothing to change in `config.js`).
4. Your existing RSVP sheet keeps all data; new columns are added automatically.

### WhatsApp reminders (Twilio, paid)
1. Create a Twilio account and add credit. In **Messaging → Senders → WhatsApp senders**, register a WhatsApp
   sender number (requires a Meta Business account; approval can take a few days).
2. In **Content Template Builder**, create a *Utility* template and submit it for WhatsApp approval, e.g.
   `Assalamualaikum {{1}}, peringatan mesra Majlis Walimatul Urus Naim & Nayli pada Sabtu, 5 Jun 2027 di Dewan Kenangan (MPSPK), Sungai Petani. Slot anda: {{2}}. Mohon sahkan kehadiran (1 klik): {{3}}`
   ({{1}} = name, {{2}} = slot, {{3}} = personal link). Copy its **Content SID** (`HX…`).
3. Apps Script → **Project Settings → Script Properties** → add:
   `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM` (e.g. `+60123456789`), `TWILIO_CONTENT_SID`.
4. Open the dashboard once (it saves the site link the reminders use), then **Reminders → Send test message**.
5. Run **`installReminderTrigger`** once in Apps Script → reminders go out automatically from **3 days before** the
   wedding to attending guests who haven't reconfirmed. Or press **Send reminders now** on the dashboard.
- Until Twilio is approved, use the **WhatsApp** button per guest on the Reminders tab (free, sends from your phone).
- Testing with the Twilio sandbox: leave `TWILIO_CONTENT_SID` empty and use the sandbox number; recipients must
  first join your sandbox.

### Event-day flow: nobody stops at the door

Peak arrival ≈ 1 household every ~27 s per slot (200 pax/slot, ~3 pax/household, half arriving in the first 15 min),
so nothing at the door may need more than a few seconds.

| Who | Entrance (only step) | Optional, away from the door |
|---|---|---|
| Everyone (RSVP, walk-in, makcik/pakcik without phone) | Usher hands 1 gift per person and taps the group size on the **gift pad** (`kaunter.html`) — ~3 s, no names/phones | Table QR → album, menu, programme, story |
| Guest asks "am I registered?" / wants album link | — | Usher **Cari** tab or **+ Baru** → WhatsApp album link |

- **Gift pad = headcount**: gifts given = people through the door. Works **offline** (queued on the tablet, synced
  automatically, never double counted). Every tap is listed with its own **Batal**, plus **−1 / +1** corrections.
- **Live** (dashboard) and **Status** (tablet) show the same insights: through the door vs RSVP, gifts left + minutes
  until they run out, projected shortfall, current / next slot, photos waiting — with alerts telling you what to do.
  Rehearse with `?now=2027-06-05T12:10` in the URL.
- Usher devices: Dashboard → **Settings → Usher devices → + Add usher device** (6-digit code + QR, 30 min). Paired
  tablets can tap gifts, search, register and **approve photos for the hall screen**; they can't delete, change
  settings or edit content. **Revoke** anytime.
- Backup if all tablets fail: paper tally sheet at the door; type the total into a tablet when it's back.

### On the day
- Print `print.html` (Save as PDF): table cards (album QR) + one big poster.
- Pair the door tablets the day before; set the gift stock in Settings; keep a power bank per tablet.
- Photos arrive in the Drive album as **pending**; approve them on a tablet (Foto tab) or Dashboard → Photos to show
  them in the guest gallery and the hall slideshow. Uploaded files are viewable by anyone who has the exact file link (needed for the
  gallery), but only approved ones are listed.

## Themes

- `glass` (default): liquid-glass panels over the Peranakan tiles — `glass.css`.
- `classic`: the original Peranakan design — `styles.css` only.

Switch permanently in `config.js` → `theme`, or preview with `?theme=classic` / `?theme=glass`.

## Both families (joint majlis)

Same event, slots and 1000-pax pool. Links from Nayli's side (`?host=bride`, or any **bride-side group** link) show
Jasni Bin Zainon & Khadijah Binti Wazir as hosts ("puteri kami"), the "Nayli & Naim" order and the bride-side contacts.
Dashboard → *Groups & Links* → **Main invitation links** has one link per family.

## To update

- Capacity: 1000 pax booked → 200 per slot by default. If more pax are added, raise the per-slot capacity on the
  dashboard Overview (no redeploy needed).
- Contacts (phone numbers): `config.js` → `contacts`.
- Programme / times, slot labels, hashtag: `config.js`.
- If you add/remove slots, update both `config.js` `slots` and `SLOT_IDS` in `Code.gs` (then redeploy a new version).
