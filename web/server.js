#!/usr/bin/env node
// Elev8 Fold website server: serves web/dist behind a password login. No dependencies.
// Env: PORT, FOLD_PASSWORD (required in production), FOLD_SECRET (cookie signing key), FOLD_SESSION_DAYS (default 30).
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DIST = path.join(__dirname, 'dist');
const PORT = +process.env.PORT || 3000;
const PASSWORD = process.env.FOLD_PASSWORD || '';
const SECRET = process.env.FOLD_SECRET || crypto.randomBytes(32).toString('hex');
const DAYS = +process.env.FOLD_SESSION_DAYS || 30;
if (!PASSWORD) console.warn('FOLD_PASSWORD is not set: the site is open to anyone with the URL.');

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };
const SECURITY = {
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'X-Robots-Tag': 'noindex, nofollow',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' https://fonts.googleapis.com 'unsafe-inline'; font-src https://fonts.gstatic.com; img-src 'self' data:; script-src 'self' 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'",
};

const sign = v => crypto.createHmac('sha256', SECRET).update(v).digest('base64url');
const makeToken = () => { const exp = String(Date.now() + DAYS * 864e5); return exp + '.' + sign(exp); };
function validToken(t) {
  if (!t) return false;
  const [exp, sig] = t.split('.');
  if (!exp || !sig || +exp < Date.now()) return false;
  const a = Buffer.from(sig), b = Buffer.from(sign(exp));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const cookies = req => Object.fromEntries((req.headers.cookie || '').split(';').map(c => c.trim().split('=').map(decodeURIComponent)).filter(p => p[0]));
const safeNext = n => (typeof n === 'string' && n.startsWith('/') && !n.startsWith('//') ? n : '/');
const secure = req => (req.headers['x-forwarded-proto'] || '').includes('https');

function send(res, status, body, headers = {}) { res.writeHead(status, { ...SECURITY, ...headers }); res.end(body); }
function serveFile(req, res, file, status = 200) {
  fs.readFile(file, (err, buf) => {
    if (err) return send(res, 404, 'Not found', { 'Content-Type': 'text/plain' });
    const ext = path.extname(file);
    const cache = ext === '.html' || ext === '.json' ? 'no-cache' : 'public, max-age=3600';
    send(res, status, req.method === 'HEAD' ? undefined : buf, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': cache });
  });
}
function resolve(urlPath) {
  let p;
  try { p = decodeURIComponent(urlPath); } catch (e) { return null; }
  const full = path.normalize(path.join(DIST, p));
  if (!full.startsWith(DIST)) return null;
  if (fs.existsSync(full) && fs.statSync(full).isDirectory()) return path.join(full, 'index.html');
  return full;
}

const failures = new Map(); // ip -> [count, firstAt]
function tooMany(ip) { const f = failures.get(ip); return f && f[0] >= 8 && Date.now() - f[1] < 15 * 60e3; }
function fail(ip) { const f = failures.get(ip); if (!f || Date.now() - f[1] > 15 * 60e3) failures.set(ip, [1, Date.now()]); else f[0]++; }

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  if (url.pathname === '/healthz') return send(res, 200, 'ok', { 'Content-Type': 'text/plain' });
  if (url.pathname === '/version.json') return serveFile(req, res, path.join(DIST, 'version.json'));
  if (url.pathname === '/assets/site.css') return serveFile(req, res, path.join(DIST, 'assets/site.css'));

  if (url.pathname === '/login' && req.method === 'POST') {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 4096) req.destroy(); });
    req.on('end', () => {
      const form = new URLSearchParams(body), next = safeNext(form.get('next'));
      if (tooMany(ip)) return send(res, 429, 'Zu viele Versuche. Bitte in 15 Minuten erneut.', { 'Content-Type': 'text/plain; charset=utf-8' });
      const given = Buffer.from(form.get('password') || ''), want = Buffer.from(PASSWORD);
      const ok = PASSWORD && given.length === want.length && crypto.timingSafeEqual(given, want);
      if (!ok) { fail(ip); return setTimeout(() => send(res, 303, '', { Location: '/login?e=1&next=' + encodeURIComponent(next) }), 600); }
      failures.delete(ip);
      send(res, 303, '', { Location: next, 'Set-Cookie': `fold_session=${makeToken()}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${DAYS * 86400}${secure(req) ? '; Secure' : ''}` });
    });
    return;
  }
  if (url.pathname === '/login') return serveFile(req, res, path.join(DIST, 'login.html'));
  if (url.pathname === '/logout') return send(res, 303, '', { Location: '/login', 'Set-Cookie': 'fold_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' });

  if (PASSWORD && !validToken(cookies(req).fold_session)) {
    return send(res, 303, '', { Location: '/login?next=' + encodeURIComponent(url.pathname + url.search + url.hash) });
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');
  const file = resolve(url.pathname);
  if (!file || !fs.existsSync(file)) return serveFile(req, res, path.join(DIST, '404.html'), 404);
  serveFile(req, res, file);
});
server.listen(PORT, () => console.log(`Elev8 Fold web on :${PORT}`));
