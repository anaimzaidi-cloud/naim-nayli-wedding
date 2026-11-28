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
