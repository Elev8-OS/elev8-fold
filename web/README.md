# Elev8 Fold website

Static site built from `issues/*.json` (plus `sources.json`, `theses.json`) and served behind a password.

- Build: `node web/build.js` → `web/dist/` (not committed)
- Run: `FOLD_PASSWORD=... FOLD_SECRET=... node web/server.js` (PORT defaults to 3000)
- Deploy: Railway service `elev8-fold-web` builds the root `Dockerfile` on every push to `main`;
  the image contains only `web/`, `issues/`, `sources.json`, `theses.json` (`.dockerignore`).

Pages: today's issue (book view, DE/EN), `/ausgabe/<date>/`, `/woche/<date>/`, `/archiv/`, `/suche/`,
`/thesen/`, `/radar/`, `/redaktion/`. The morning run keeps it current by writing `issues/<date>.json`
(via `site/issue_json.py --merge`) and `issues/<date>.en.json`, then pushing.

Railway: project `elev8-fold-web` (1a08f448-bf81-42ac-8f63-2ded18028153), service `elev8-fold-web`
(491e76a2-0c3e-4935-a85e-c32d6a92c7c4), URL https://elev8-fold-web-production.up.railway.app.
Variables: FOLD_PASSWORD, FOLD_SECRET, FOLD_SESSION_DAYS, PORT=3000 (values only in Railway, never in git).
Redeploys only on changes to web/, issues/, sources.json, theses.json or the Dockerfile (watch patterns).
Custom domain prepared: fold.elev8-suite.com (CNAME fold → cf72m5bl.up.railway.app, TXT _railway-verify.fold → see Railway).
