# Elev8 Fold website

Static site built from `issues/*.json` (plus `sources.json`, `theses.json`) and served behind a password.

- Build: `node web/build.js` → `web/dist/` (not committed)
- Run: `FOLD_PASSWORD=... FOLD_SECRET=... node web/server.js` (PORT defaults to 3000)
- Deploy: Railway service `elev8-fold-web` builds the root `Dockerfile` on every push to `main`;
  the image contains only `web/`, `issues/`, `sources.json`, `theses.json` (`.dockerignore`).

Pages: today's issue (book view, DE/EN), `/ausgabe/<date>/`, `/woche/<date>/`, `/archiv/`, `/suche/`,
`/thesen/`, `/radar/`, `/redaktion/`. The morning run keeps it current by writing `issues/<date>.json`
(via `site/issue_json.py --merge`) and `issues/<date>.en.json`, then pushing.
