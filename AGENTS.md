# Project notes

- Static site (no build step). Preview: `python -m http.server 8080` → `/` (invitation), `/dashboard.html` (demo admin key `demo`).
- Node is not installed; Python 3.13 and Chrome are. Headless Chrome (`--headless=new --enable-logging=stderr --screenshot`) works for checking console errors / screenshots.
- Event details live in `config.js`. Backend is Google Apps Script (`apps-script/Code.gs`); `SLOT_IDS` there must match `slots` in `config.js`.
- Themes: `styles.css` = classic (keep untouched); `glass.css` overrides scoped under `html.theme-glass`. Class set in `<head>` from `?theme=` or `WEDDING.theme`.
- Host mode: `?host=groom|bride` or group side decides wording/name order/contacts (`state.host` in app.js). Dashboard links add `host=`.
- Add `?demo` to any page URL to force the localStorage demo backend (safe local testing without touching the live Google Sheet).
- Wedding-day pages: `guest.html` (check-in / reconfirm / usher), `photos.html` (uploads → Drive via chunked resumable upload through Apps Script), `slideshow.html`, `print.html`. Shared helpers in `common.js`; QR lib vendored at `assets/vendor/qrcode.js`.
- Backend tests: load `apps-script/Code.gs` in a headless-Chrome page with mocked SpreadsheetApp/DriveApp/UrlFetchApp etc. (`new Function(...mocks, code)`), then call doGet/doPost.
- `Code.gs` constants `SLOT_LABELS`, `EVENT_DATE`, `COUPLE` must match `config.js`. Sheet columns are migrated automatically by `sheet_()`.
- Cache busting: all local css/js links in *.html carry `?v=YYYYMMDD`. Bump it on every release (PowerShell regex replace over *.html) so phones don't run stale files.
- Auth levels: admin key (dashboard only) vs usher token (paired via 6-digit code, `Ushers` sheet, revocable). Usher tokens may only call `USHER_ACTIONS` in Code.gs. Guest pages show usher UI only when `usherWhoami` succeeds.
- Door gifts: `Gifts` sheet of tally events (client id for dedupe, negative count = undo); kaunter.js queues taps in localStorage (`wedding_gift_queue`) and syncs every 5 s.
- Don't edit files with PowerShell `Get-Content`/`Set-Content` when inserting non-ASCII text (Windows PowerShell 5 writes ANSI). Use the edit tool or Python with utf-8.
- Event hub content: defaults in `config.js → content`; saved overrides in Config `content_json` (GET `action=content`, admin `setContent`). Shared live metrics in `insights.js` (dashboard Live + kaunter Status); `?now=` overrides the clock.
- Self check-in pages (`guest.html?checkin=1`) still exist but are no longer linked/printed — the table album QR is the only guest QR.
- `APPS_SCRIPT_URL` empty = demo mode (localStorage backend in `api.js`, which mirrors Code.gs logic — keep both in sync).
