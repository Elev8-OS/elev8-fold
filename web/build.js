#!/usr/bin/env node
// Elev8 Fold website: static build from the instance's issues/*.json (+ sources.json, theses.json).
// Usage: node web/build.js   ->  web/dist/
// Only finished editions are published here; reader.md, the graph and the run logs never are.
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(__dirname, 'dist');
const SRC = path.join(__dirname, 'src');

// ---------- helpers ----------
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const readJSON = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const write = (rel, content) => { const f = path.join(DIST, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, content); };
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const DAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const dt = d => new Date(d + 'T12:00:00Z');
const longDate = (d, en) => { const x = dt(d); return en ? `${DAYS_EN[x.getUTCDay()]}, ${x.getUTCDate()} ${MONTHS_EN[x.getUTCMonth()]} ${x.getUTCFullYear()}` : `${DAYS[x.getUTCDay()]}, ${x.getUTCDate()}. ${MONTHS[x.getUTCMonth()]} ${x.getUTCFullYear()}`; };
const shortDate = d => { const x = dt(d); return `${x.getUTCDate()}. ${MONTHS[x.getUTCMonth()].slice(0, 3)}.`; };
const roman = n => ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV'][n] || String(n);

// Older issues store the stat as one string ("35:34Stimmen, ..."); split the leading figure off.
function splitStat(s) {
  if (!s) return null;
  if (typeof s === 'object') return s;
  const m = String(s).match(/^(\D{0,6}?\d[\d.,:%’'\s]*?(?:%|Mio\.?|Mrd\.?)?)(?=\s*[A-Za-zÄÖÜäöüß«(])/);
  return m ? { num: m[1].trim(), text: s.slice(m[1].length).trim() } : { num: '', text: s };
}
const paras = s => s.paragraphs || String(s.body || '').split(/\n\n+/).filter(Boolean);
const topicOf = kicker => (String(kicker || '').split('·')[0] || '').trim();

// ---------- load data ----------
const issueFiles = fs.readdirSync(path.join(ROOT, 'issues')).filter(f => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
const issues = issueFiles.map(f => {
  const d = readJSON(path.join(ROOT, 'issues', f));
  const enFile = path.join(ROOT, 'issues', f.replace('.json', '.en.json'));
  d.en = fs.existsSync(enFile) ? readJSON(enFile) : null;
  return d;
});
const weeks = fs.readdirSync(path.join(ROOT, 'issues')).filter(f => /-week\.json$/.test(f)).sort().map(f => ({ ...readJSON(path.join(ROOT, 'issues', f)), date: f.slice(0, 10) }));
const sources = readJSON(path.join(ROOT, 'sources.json')).sources.filter(s => !['dead', 'citation'].includes(s.status));
const seedTheses = readJSON(path.join(ROOT, 'theses.json'));
const latest = issues[issues.length - 1];

// ---------- layout ----------
const NAV = [['/', 'Heute'], ['/archiv/', 'Archiv'], ['/suche/', 'Suche'], ['/thesen/', 'Thesen'], ['/radar/', 'Radar'], ['/redaktion/', 'Redaktion']];
function layout({ title, active, body, bodyClass = '', head = '' }) {
  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title><meta name="robots" content="noindex,nofollow">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap">
<link rel="stylesheet" href="/assets/site.css">${head}
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%23000'/%3E%3Crect x='7' y='22' width='18' height='3' fill='%23F6BB12'/%3E%3Ctext x='16' y='19' font-family='Arial' font-weight='700' font-size='14' fill='%23fff' text-anchor='middle'%3EF%3C/text%3E%3C/svg%3E">
</head><body class="${bodyClass}">
<header class="top"><a class="brand" href="/"><span class="b1">Elev8</span><span class="b2">Fold</span></a>
<nav class="menu" aria-label="Hauptnavigation">${NAV.map(([h, l]) => `<a href="${h}"${active === h ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav>
<a class="logout" href="/logout" title="Abmelden">Abmelden</a></header>
${body}
<script src="/assets/site.js" defer></script>
</body></html>`;
}

// ---------- issue reader ----------
function storyPage(s, i, n, en) {
  const st = splitStat(s.stat);
  return `<section class="page story" id="p${n}" data-title="${esc(s.headline)}">
  <div class="kicker">${esc(s.kicker)}</div>
  <h2>${esc(s.headline)}</h2>
  ${s.deck ? `<p class="deck">${esc(s.deck)}</p>` : ''}
  ${st && st.num ? `<div class="stat"><div class="num">${esc(st.num)}</div><span>${esc(st.text)}</span></div>` : ''}
  ${paras(s).map((p, k) => `<p${k ? '' : ' class="first"'}>${esc(p)}</p>`).join('\n  ')}
  ${s.from_memory ? `<aside class="mem"><b>${en ? 'From the memory' : 'Aus dem Gedächtnis'}</b><p>${esc(s.from_memory)}</p></aside>` : ''}
  ${s.my_read ? `<div class="read"><b>My read</b><p>${esc(s.my_read)}</p></div>` : ''}
  <footer class="folio"><span>${esc((s.sources || []).join(' · '))}</span><span>${n}</span></footer>
</section>`;
}
function briefItem(b) {
  return `<li><span class="bk">${esc(b.kicker)}</span><h3>${esc(b.headline)}</h3><p>${esc(b.text)}</p>${(b.sources || []).length ? `<span class="bs">${esc(b.sources.join(' · '))}</span>` : ''}</li>`;
}
function issuePages(d, en) {
  const pages = [];
  const L = en ? { brief: 'In brief', markets: 'Markets and outlook', radar: 'Regulation radar', back: 'Back page', letter: 'Letter to the editor', theses: 'Theses', sources: 'Sources', outlook: 'Outlook', cover: 'Written overnight for one reader' }
    : { brief: 'Kurz notiert', markets: 'Märkte und Ausblick', radar: 'Regulierungs-Radar', back: 'Rückseite', letter: 'Brief an die Redaktion', theses: 'Thesen', sources: 'Quellen', outlook: 'Ausblick', cover: 'Über Nacht geschrieben für einen Leser' };
  const src = en || d;
  let n = 1;
  const toc = [];
  const body = [];
  (src.stories || []).forEach((s, i) => { toc.push([n, s.headline, s.kicker]); body.push(storyPage(s, i, n, en)); n++; });
  const briefs = src.in_brief || [];
  for (let k = 0; k < briefs.length; k += 4) {
    if (k === 0) toc.push([n, L.brief, `${briefs.length} ${en ? 'items' : 'Meldungen'}`]);
    body.push(`<section class="page briefs" id="p${n}"><div class="kicker">${L.brief}${k ? ' · ' + (k / 4 + 1) : ''}</div><ul class="blist">${briefs.slice(k, k + 4).map(briefItem).join('')}</ul><footer class="folio"><span>${en ? 'Below the line, still worth knowing' : 'Unter dem Strich, trotzdem wissenswert'}</span><span>${n}</span></footer></section>`);
    n++;
  }
  const m = src.markets;
  if (m) {
    toc.push([n, m.headline, L.markets]);
    const st = splitStat(m.stat);
    body.push(`<section class="page markets" id="p${n}"><div class="kicker">${L.markets}</div><h2>${esc(m.headline)}</h2>${m.deck ? `<p class="deck">${esc(m.deck)}</p>` : ''}${st && st.num ? `<div class="stat"><div class="num">${esc(st.num)}</div><span>${esc(st.text)}</span></div>` : ''}${(m.paragraphs || []).map(p => `<p>${esc(p)}</p>`).join('')}${m.outlook ? `<div class="read"><b>${L.outlook}</b><p>${esc(m.outlook)}</p></div>` : ''}<footer class="folio"><span>${esc((m.sources || []).join(' · '))}</span><span>${n}</span></footer></section>`);
    n++;
    if ((m.radar || []).length) {
      toc.push([n, m.radar_title || L.radar, `${m.radar.length} ${en ? 'dates' : 'Termine'}`]);
      body.push(`<section class="page radar" id="p${n}"><div class="kicker">${esc(m.radar_title || L.radar)}</div><ol class="rlist">${m.radar.map(r => `<li${/neu|new/i.test(r.kicker) ? ' class="new"' : ''}><span class="when">${esc(r.kicker)}</span><h3>${esc(r.headline)}</h3><p>${esc(r.text)}</p><span class="bs">${esc((r.sources || []).join(' · '))}</span></li>`).join('')}</ol><footer class="folio"><span>${L.radar}</span><span>${n}</span></footer></section>`);
      n++;
    }
  }
  toc.push([n, L.letter, L.back]);
  const theses = (src.theses || []);
  const links = (d.links || []);
  body.push(`<section class="page back" id="p${n}"><div class="kicker">${L.back}</div><h2>${L.letter}</h2><p>${esc(src.letter || '')}</p>
  ${theses.length ? `<div class="kicker sub">${L.theses}</div><ul class="tlist">${theses.map(t => `<li><span class="tn">${esc(t.name)}</span><span class="tp">${t.p != null ? Math.round(t.p * 100) + '%' : ''} ${esc(t.move || '')}</span><span class="tw">${esc(t.why || '')}</span></li>`).join('')}</ul>` : ''}
  ${links.length ? `<div class="kicker sub">${L.sources}</div><ul class="slist">${links.map(l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.title)}</a></li>`).join('')}</ul>` : ''}
  <footer class="folio"><span>Elev8 Fold</span><span>${n}</span></footer></section>`);
  const cover = `<section class="page cover" id="p0"><div class="mast"><span class="b1">Elev8</span> <span class="b2">Fold</span></div>
  <div class="dateline"><span>${longDate(d.date, en)}</span><span>${en ? 'Zurich' : 'Zürich'}</span></div>
  ${(src.stories || [])[0] ? `<div class="lead"><span class="kicker">${esc(src.stories[0].kicker)}</span><h1>${esc(src.stories[0].headline)}</h1><p>${esc(src.stories[0].deck || '')}</p></div>` : ''}
  <ol class="toc">${toc.map(([p, h, k]) => `<li><a href="#p${p}"><span class="pn">${roman(p)}</span><span class="tt"><small>${esc(k || '')}</small>${esc(h)}</span></a></li>`).join('')}</ol>
  <footer class="folio"><span>${L.cover}</span><span>${en ? 'Cover' : 'Titel'}</span></footer></section>`;
  return [cover, ...body].join('\n');
}
function issueHTML(d, isToday) {
  const hasEn = !!d.en;
  const book = `<div class="l-de">${issuePages(d, false)}</div>${hasEn ? `<div class="l-en">${issuePages(d, true)}</div>` : ''}`;
  const i = issues.indexOf(d);
  const prev = issues[i - 1], next = issues[i + 1];
  return layout({
    title: `Elev8 Fold · ${longDate(d.date)}`, active: isToday ? '/' : '/archiv/', bodyClass: 'reader',
    body: `<main class="stage">
  <div class="bar"><div class="edition">${isToday ? '<span class="live">Aktuelle Ausgabe</span>' : '<span>Archiv</span>'} ${esc(longDate(d.date))}</div>
  <div class="tools">${prev ? `<a class="ed" href="/ausgabe/${prev.date}/" title="Vorherige Ausgabe">‹ ${shortDate(prev.date)}</a>` : ''}${next ? `<a class="ed" href="/ausgabe/${next.date}/" title="Nächste Ausgabe">${shortDate(next.date)} ›</a>` : ''}
  ${hasEn ? '<span class="langs" role="group" aria-label="Sprache"><button data-l="de" aria-pressed="true">DE</button><button data-l="en" aria-pressed="false">EN</button></span>' : ''}</div></div>
  <div class="progress"><i></i></div>
  <div class="book" id="book" tabindex="0" aria-label="Ausgabe">${book}</div>
  <div class="turn"><button class="prev" aria-label="Zurück">←</button><span class="where"></span><button class="next" aria-label="Weiter">→</button></div>
</main>`
  });
}

// ---------- week-ahead ----------
function weekHTML(w) {
  const KIND = { results: 'Zahlen', conference: 'Konferenz', deadline: 'Frist', regulatory: 'Politik', appointment: 'Personalie', other: 'Weiteres' };
  return layout({
    title: `Elev8 Fold · Wochenvorschau ${w.week_label}`, active: '/archiv/', bodyClass: 'doc',
    body: `<main class="wrap"><p class="eyebrow">Wochenvorschau · ${esc(w.issued)}</p><h1 class="title">Die Woche vom ${esc(w.week_label)}</h1><p class="lede">${esc(w.lede)}</p>
<div class="cols"><section><h2 class="sec">Die Woche</h2>${w.days.map(d => `<div class="day"><div class="dn">${dt(d.date).getUTCDate()}<small>${DAYS[dt(d.date).getUTCDay()].slice(0, 2)}</small></div><div>${d.items.length ? d.items.map(it => `<div class="ditem"><span class="chip">${KIND[it.kind] || it.kind}</span>${it.confirmed === false ? '<span class="chip ghost">Datum unbestätigt</span>' : ''}<h3>${esc(it.title)}</h3><p>${esc(it.why || '')}</p></div>`).join('') : '<p class="muted">Nichts angesetzt.</p>'}</div></div>`).join('')}
${(w.later || []).length ? `<h2 class="sec">Später</h2><ul class="later">${w.later.map(l => `<li><b>${esc(l.date)}</b> ${esc(l.title)}</li>`).join('')}</ul>` : ''}</section>
<aside><h2 class="sec">Worauf achten</h2><ol class="watch">${(w.watch || []).map(x => `<li><h3>${esc(x.what)}</h3><p>${esc(x.signal)}</p></li>`).join('')}</ol></aside></div>
<h2 class="sec">Quellen</h2><ul class="links">${(w.sources || []).map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></li>`).join('')}</ul></main>`
  });
}

// ---------- archive ----------
function archiveHTML() {
  const entries = [...issues.map(d => ({ kind: 'issue', date: d.date, d })), ...weeks.map(w => ({ kind: 'week', date: w.date, w }))].sort((a, b) => b.date.localeCompare(a.date));
  const byMonth = {};
  entries.forEach(e => { const k = e.date.slice(0, 7); (byMonth[k] = byMonth[k] || []).push(e); });
  const cards = Object.entries(byMonth).map(([k, list]) => {
    const [y, mo] = k.split('-');
    return `<h2 class="month">${MONTHS[+mo - 1]} ${y}</h2><div class="grid">${list.map(e => e.kind === 'issue' ? `
    <a class="card" href="/ausgabe/${e.date}/"><div class="cdate"><span class="dd">${dt(e.date).getUTCDate()}</span><span>${DAYS[dt(e.date).getUTCDay()]}</span></div>
    <div class="cbody"><span class="kicker">${esc(e.d.stories[0]?.kicker || '')}</span><h3>${esc(e.d.stories[0]?.headline || '')}</h3>
    <ul>${e.d.stories.slice(1).map(s => `<li>${esc(s.headline)}</li>`).join('')}</ul>
    <p class="meta">${e.d.stories.length} Geschichten · ${(e.d.in_brief || []).length} Kurzmeldungen${e.d.markets ? ' · Märkte' : ''}${e.d.en ? ' · DE/EN' : ''}</p></div></a>` : `
    <a class="card week" href="/woche/${e.date}/"><div class="cdate"><span class="dd">${dt(e.date).getUTCDate()}</span><span>Sonntag</span></div>
    <div class="cbody"><span class="kicker">Wochenvorschau</span><h3>Die Woche vom ${esc(e.w.week_label)}</h3><p>${esc(e.w.lede)}</p></div></a>`).join('')}</div>`;
  }).join('');
  return layout({ title: 'Elev8 Fold · Archiv', active: '/archiv/', bodyClass: 'doc', body: `<main class="wrap"><p class="eyebrow">Archiv</p><h1 class="title">Alle Ausgaben</h1><p class="lede">${issues.length} Tagesausgaben und ${weeks.length} Wochenvorschau${weeks.length === 1 ? '' : 'en'} seit dem ${longDate(issues[0].date)}.</p>${cards}</main>` });
}

// ---------- search ----------
function searchIndex() {
  const out = [];
  issues.forEach(d => {
    let n = 1;
    d.stories.forEach(s => { out.push({ t: 'Geschichte', date: d.date, p: n, kicker: s.kicker, topic: topicOf(s.kicker), h: s.headline, x: [s.deck, ...paras(s), s.from_memory, s.my_read].filter(Boolean).join(' ') }); n++; });
    const b = d.in_brief || [];
    b.forEach((x, k) => out.push({ t: 'Kurz notiert', date: d.date, p: n + Math.floor(k / 4), kicker: x.kicker, topic: topicOf(x.kicker), h: x.headline, x: x.text }));
    n += Math.ceil(b.length / 4);
    if (d.markets) {
      out.push({ t: 'Märkte', date: d.date, p: n, kicker: d.markets.kicker, topic: 'Märkte', h: d.markets.headline, x: [d.markets.deck, ...(d.markets.paragraphs || []), d.markets.outlook].join(' ') });
      n++;
      (d.markets.radar || []).forEach(r => out.push({ t: 'Radar', date: d.date, p: n, kicker: r.kicker, topic: 'Regulierung', h: r.headline, x: r.text }));
    }
  });
  weeks.forEach(w => w.days.forEach(day => day.items.forEach(it => out.push({ t: 'Wochenvorschau', date: w.date, url: `/woche/${w.date}/`, kicker: 'Wochenvorschau · ' + shortDate(day.date), topic: 'Termine', h: it.title, x: it.why || '' }))));
  return out;
}
function searchHTML(topics) {
  return layout({
    title: 'Elev8 Fold · Suche', active: '/suche/', bodyClass: 'doc',
    body: `<main class="wrap"><p class="eyebrow">Suche</p><h1 class="title">Im Archiv suchen</h1>
<form class="search" role="search" onsubmit="return false"><input id="q" type="search" placeholder="z.B. Registrierungspflicht, Booking.com, Bali, PriceLabs" autocomplete="off" autofocus>
<div class="filters"><div class="chips" id="types">${['Alle', 'Geschichte', 'Kurz notiert', 'Märkte', 'Radar', 'Wochenvorschau'].map((t, i) => `<button type="button" data-t="${t}"${i ? '' : ' aria-pressed="true"'}>${t}</button>`).join('')}</div>
<select id="topic" aria-label="Rubrik"><option value="">Alle Rubriken</option>${topics.map(t => `<option>${esc(t)}</option>`).join('')}</select>
<select id="range" aria-label="Zeitraum"><option value="">Gesamter Zeitraum</option><option value="7">Letzte 7 Tage</option><option value="30">Letzte 30 Tage</option><option value="90">Letzte 90 Tage</option></select></div></form>
<p class="count" id="count"></p><ol class="results" id="results"></ol></main>`
  });
}

// ---------- theses ----------
function thesesHTML() {
  const series = {};
  issues.forEach(d => (d.theses || []).forEach(t => { if (t.p == null) return; (series[t.name] = series[t.name] || []).push({ date: d.date, p: t.p, why: t.why }); }));
  const claims = {};
  seedTheses.forEach(t => claims[t.name] = t);
  (weeks[weeks.length - 1]?.theses || []).forEach(t => claims[t.name] = { ...claims[t.name], claim: t.claim, resolves: t.resolves });
  const chart = pts => {
    const W = 560, H = 140, pad = 24;
    const xs = pts.map((_, i) => pad + (pts.length < 2 ? (W - 2 * pad) / 2 : i * (W - 2 * pad) / (pts.length - 1)));
    const ys = pts.map(p => H - pad - p.p * (H - 2 * pad));
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Wahrscheinlichkeit im Verlauf">
    ${[0, 0.25, 0.5, 0.75, 1].map(v => `<line x1="${pad}" x2="${W - pad}" y1="${H - pad - v * (H - 2 * pad)}" y2="${H - pad - v * (H - 2 * pad)}" class="grid"/><text x="2" y="${H - pad - v * (H - 2 * pad) + 4}" class="ax">${v * 100}</text>`).join('')}
    <polyline points="${xs.map((x, i) => x + ',' + ys[i]).join(' ')}" class="line"/>${xs.map((x, i) => `<circle cx="${x}" cy="${ys[i]}" r="3.5" class="dot"><title>${shortDate(pts[i].date)}: ${Math.round(pts[i].p * 100)}%</title></circle>`).join('')}
    <text x="${pad}" y="${H - 4}" class="ax">${shortDate(pts[0].date)}</text><text x="${W - pad}" y="${H - 4}" class="ax" text-anchor="end">${shortDate(pts[pts.length - 1].date)}</text></svg>`;
  };
  const cards = Object.entries(series).map(([name, pts]) => {
    const last = pts[pts.length - 1], first = pts[0], c = claims[name] || {};
    const delta = Math.round((last.p - first.p) * 100);
    return `<article class="thesis"><div class="th-head"><h2>${esc(name)}</h2><div class="pbig">${Math.round(last.p * 100)}<small>%</small></div></div>
    ${c.claim ? `<p class="claim">${esc(c.claim)}</p>` : ''}${chart(pts)}
    <p class="meta">Seit ${shortDate(first.date)}: ${delta > 0 ? '+' : ''}${delta} Punkte${c.resolves ? ` · entscheidet sich am ${esc(c.resolves)}` : ''}</p>
    <p><b>Zuletzt:</b> ${esc(last.why || '')}</p></article>`;
  }).join('');
  return layout({ title: 'Elev8 Fold · Thesen', active: '/thesen/', bodyClass: 'doc', body: `<main class="wrap"><p class="eyebrow">Thesen</p><h1 class="title">Was die Redaktion erwartet</h1><p class="lede">Jede These ist eine benannte Prognose mit Datum, an dem sie sich entscheidet. Die Wahrscheinlichkeit ändert sich nur mit Belegen, die Kurve zeigt jeden Schritt. Aufgelöste Thesen werden ehrlich bewertet (Brier-Score), nichts wird nachträglich geändert.</p><div class="theses">${cards}</div></main>` });
}

// ---------- radar ----------
function radarHTML() {
  const withRadar = issues.filter(d => d.markets && (d.markets.radar || []).length);
  const d = withRadar[withRadar.length - 1];
  const list = d ? d.markets.radar : [];
  return layout({ title: 'Elev8 Fold · Regulierungs-Radar', active: '/radar/', bodyClass: 'doc', body: `<main class="wrap"><p class="eyebrow">Regulierungs-Radar</p><h1 class="title">Was in den nächsten 90 Tagen kommt</h1><p class="lede">Regeländerungen für Kurzzeitvermietung in der Schweiz, DACH, der EU und auf Bali, nach Datum. Stand: ${d ? longDate(d.date) : '–'}. Wird mit jeder Ausgabe aktualisiert.</p>
  <ol class="timeline">${list.map(r => { const [when, place, ...status] = r.kicker.split(' · '); return `<li${/neu/i.test(r.kicker) ? ' class="new"' : ''}><div class="tw"><b>${esc(when)}</b><span>${esc(place || '')}</span></div><div class="tc"><span class="chip">${esc(status.join(' · '))}</span><h3>${esc(r.headline)}</h3><p>${esc(r.text)}</p><span class="bs">${esc((r.sources || []).join(' · '))}</span></div></li>`; }).join('')}</ol>
  ${d ? `<p class="more"><a href="/ausgabe/${d.date}/">Zur Ausgabe vom ${longDate(d.date)} →</a></p>` : ''}</main>` });
}

// ---------- newsroom ----------
function newsroomHTML() {
  const roles = [
    ['Chefredaktion', 'Claude (Anthropic)', 'Liest jeden Morgen die Berichte der Reporter, wählt nach festen Regeln aus, prüft gegen das Gedächtnis der Zeitung und schreibt die Ausgabe: Geschichten, Kurzmeldungen, «My read» und die Seite Märkte und Ausblick.'],
    ['Reporter', 'Claude-Agenten (Sonnet)', 'Vier bis sechs pro Lauf. Jeder liest einen Stapel Artikel im Volltext, schreibt Fakten mit wörtlichem Zitat ins Gedächtnis und meldet in wenigen Zeilen, was wichtig ist. Kein Fakt ohne Zitat aus dem Text.'],
    ['Desk Check', 'ein unabhängiger Claude-Agent', 'Prüft den Entwurf vor dem Druck: Ist jede Aussage belegt, sind die Quellen unabhängig, ist «Aus dem Gedächtnis» wirklich älter als heute, steht etwas schon in einer früheren Ausgabe?'],
    ['Gegenlesung', 'ein unabhängiger Claude-Agent', 'Schreibt aus denselben Belegen das stärkste Argument gegen die Einschätzung der Hauptgeschichte. Hält es, wird «My read» geschärft oder eingeschränkt.'],
    ['Herausgeber', 'Elev8', 'Bestimmt, worüber die Zeitung berichtet (Themen, Regionen, beobachtete Firmen) und gibt über das Antwortfeld jeder Ausgabe Rückmeldung. Die Zeitung lernt daraus Regeln.'],
  ];
  const principles = [
    ['Zwei Quellen', 'Eine Geschichte braucht mindestens zwei unabhängige Ursprünge oder eine Primärquelle (Gesetz, Behörde, Firmenmitteilung). Kopien einer Pressemitteilung zählen einmal.'],
    ['Kein Fakt ohne Zitat', 'Jeder Fakt im Gedächtnis trägt ein wörtliches Zitat aus dem Originaltext. Ein Werkzeug prüft es gegen den archivierten Artikel und lehnt ab, was nicht wörtlich dort steht.'],
    ['Aus dem Gedächtnis', 'Jede Geschichte bringt mindestens eine datierte Tatsache aus früheren Ausgaben oder dem Archiv, die heute in keiner Quelle steht.'],
    ['Widersprüche zeigen', 'Wenn Quellen sich widersprechen, steht beides in der Zeitung, mit Namen. Nichts wird geglättet.'],
    ['Einschätzung ist markiert', '«My read» und «Ausblick» sind Analyse der Redaktion und als solche gekennzeichnet; Zahlenprognosen nur, wenn eine Quelle sie liefert.'],
    ['Ehrliche Bilanz', 'Thesen und Frühsignale werden gegen das gemessen, was später passiert. Nichts wird nachträglich angepasst.'],
  ];
  const schedule = [['Montag bis Freitag', 'Tagesausgabe, fertig bis 06:55 Uhr Zürcher Zeit. Deutsch und Englisch.'], ['Samstag', 'Gedächtnis-Lauf: Fakten prüfen, Widersprüche klären, Doppelungen zusammenführen, Regeln aus der Woche lernen. Keine Ausgabe.'], ['Sonntag', 'Wochenvorschau: Termine, Fristen und Thesen der kommenden Woche.']];
  const kinds = { feed: 'Feed', page: 'Seite', newsroom: 'Newsroom', primary: 'Primärquelle', podcast: 'Podcast', calendar: 'Kalender' };
  return layout({
    title: 'Elev8 Fold · Die Redaktion', active: '/redaktion/', bodyClass: 'doc',
    body: `<main class="wrap"><p class="eyebrow">Die Redaktion</p><h1 class="title">Wer diese Zeitung macht</h1>
<p class="lede">Elev8 Fold ist eine persönliche Fachzeitung über Kurzzeitvermietung, Plattformen, Regulierung, Software und KI im Gästeservice. Sie wird jede Nacht von einer KI-Redaktion geschrieben. Es gibt keine menschlichen Journalisten hinter den Texten; die Redaktion besteht aus den Rollen unten, mit festen Regeln und einem Gedächtnis aus geprüften Fakten.</p>
<div class="roles">${roles.map(([r, w, t]) => `<article class="role"><span class="kicker">${r}</span><h2>${w}</h2><p>${t}</p></article>`).join('')}</div>
<h2 class="sec">Grundsätze</h2><div class="principles">${principles.map(([h, t]) => `<div><h3>${h}</h3><p>${t}</p></div>`).join('')}</div>
<h2 class="sec">Erscheinungsweise</h2><dl class="sched">${schedule.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>
<h2 class="sec">So entsteht eine Ausgabe</h2><ol class="steps"><li><b>Lesen.</b> Rund 30 Quellen werden gelesen und nach Relevanz gerankt; dazu gezielte Suchen pro Thema.</li><li><b>Berichten.</b> Reporter lesen die wichtigsten Artikel im Volltext und schreiben belegte Fakten ins Gedächtnis.</li><li><b>Auswählen.</b> Jede Kandidatin wird auf Wirkung, Neuheit, Zahl der unabhängigen Ursprünge und Tiefe bewertet; nur was die Schwelle schafft, wird Geschichte.</li><li><b>Schreiben.</b> Aus dem Dossier zu jeder Geschichte, nicht nur aus dem Tagesartikel.</li><li><b>Prüfen.</b> Desk Check und Gegenlesung, dann Korrektur.</li><li><b>Veröffentlichen.</b> Auf Deutsch und Englisch, mit allen Quellen als Links.</li></ol>
<h2 class="sec">Regelmässig gelesene Quellen</h2><ul class="sources">${sources.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a><span>${kinds[s.kind] || s.kind}${s.lang ? ' · ' + s.lang : ''}</span></li>`).join('')}</ul>
<p class="muted small">Dazu kommen Medien, die einzelne Meldungen liefern; sie stehen jeweils in den Quellen der Ausgabe.</p></main>`
  });
}

// ---------- login / 404 ----------
const loginHTML = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Elev8 Fold · Anmelden</title><meta name="robots" content="noindex,nofollow">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&display=swap"><link rel="stylesheet" href="/assets/site.css"></head>
<body class="login"><main class="gate"><div class="mast"><span class="b1">Elev8</span> <span class="b2">Fold</span></div><p class="tag">Die Morgenzeitung für Kurzzeitvermietung.</p>
<form method="post" action="/login"><label for="pw">Passwort</label><input id="pw" name="password" type="password" autocomplete="current-password" required autofocus><input type="hidden" name="next" value=""><button type="submit">Anmelden</button><p class="err" hidden>Falsches Passwort.</p></form></main>
<script>const u=new URL(location.href);document.querySelector('[name=next]').value=u.searchParams.get('next')||'/';if(u.searchParams.get('e'))document.querySelector('.err').hidden=false;</script></body></html>`;

// ---------- build ----------
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(path.join(DIST, 'assets'), { recursive: true });
fs.copyFileSync(path.join(SRC, 'site.css'), path.join(DIST, 'assets', 'site.css'));
fs.copyFileSync(path.join(SRC, 'site.js'), path.join(DIST, 'assets', 'site.js'));
write('index.html', issueHTML(latest, true));
issues.forEach(d => write(`ausgabe/${d.date}/index.html`, issueHTML(d, d === latest)));
weeks.forEach(w => write(`woche/${w.date}/index.html`, weekHTML(w)));
write('archiv/index.html', archiveHTML());
const idx = searchIndex();
write('search-index.json', JSON.stringify(idx));
write('suche/index.html', searchHTML([...new Set(idx.map(e => e.topic).filter(Boolean))].sort()));
write('thesen/index.html', thesesHTML());
write('radar/index.html', radarHTML());
write('redaktion/index.html', newsroomHTML());
write('login.html', loginHTML);
write('404.html', layout({ title: 'Elev8 Fold · Nicht gefunden', active: '', bodyClass: 'doc', body: '<main class="wrap"><p class="eyebrow">404</p><h1 class="title">Diese Seite gibt es nicht.</h1><p class="lede"><a href="/">Zur aktuellen Ausgabe →</a></p></main>' }));
console.log(`built ${issues.length} issues, ${weeks.length} week-ahead, ${idx.length} search entries -> ${path.relative(ROOT, DIST)}`);
