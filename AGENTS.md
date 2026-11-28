# Project notes

- Static site (no build step). Preview: `python -m http.server 8080` → `/` (invitation), `/dashboard.html` (demo admin key `demo`).
- Node is not installed; Python 3.13 and Chrome are. Headless Chrome (`--headless=new --enable-logging=stderr --screenshot`) works for checking console errors / screenshots.
- Event details live in `config.js`. Backend is Google Apps Script (`apps-script/Code.gs`); `SLOT_IDS` there must match `slots` in `config.js`.
- Themes: `styles.css` = classic (keep untouched); `glass.css` overrides scoped under `html.theme-glass`. Class set in `<head>` from `?theme=` or `WEDDING.theme`.
- Host mode: `?host=groom|bride` or group side decides wording/name order/contacts (`state.host` in app.js). Dashboard links add `host=`.
- `APPS_SCRIPT_URL` empty = demo mode (localStorage backend in `api.js`, which mirrors Code.gs logic — keep both in sync).
