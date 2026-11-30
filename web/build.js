#!/usr/bin/env node
// Elev8 Fold website: static build from the instance's issues/*.json (+ .en.json), sources.json, theses.json
// and web/src/desk.json. Every page is bilingual: German and English blocks, one switch in the header.
// Usage: node web/build.js  ->  web/dist/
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
const maybeJSON = f => (fs.existsSync(f) ? readJSON(f) : null);
const write = (rel, content) => { const f = path.join(DIST, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, content); };
const bi = (de, en) => `<div class="l-de">${de}</div><div class="l-en">${en}</div>`;
const T = { de: {}, en: {} };
const M = { de: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'], en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] };
const D = { de: ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'], en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] };
const dt = d => new Date(d + 'T12:00:00Z');
const longDate = (d, l = 'de') => { const x = dt(d); return l === 'en' ? `${D.en[x.getUTCDay()]}, ${x.getUTCDate()} ${M.en[x.getUTCMonth()]} ${x.getUTCFullYear()}` : `${D.de[x.getUTCDay()]}, ${x.getUTCDate()}. ${M.de[x.getUTCMonth()]} ${x.getUTCFullYear()}`; };
const shortDate = (d, l = 'de') => { const x = dt(d); return l === 'en' ? `${x.getUTCDate()} ${M.en[x.getUTCMonth()].slice(0, 3)}` : `${x.getUTCDate()}. ${M.de[x.getUTCMonth()].slice(0, 3)}.`; };
const roman = n => ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV'][n] || String(n);
function splitStat(s) {
  if (!s) return null;
  if (typeof s === 'object') return s;
  const m = String(s).match(/^(\D{0,6}?\d[\d.,:%’'\s]*?(?:%|Mio\.?|Mrd\.?)?)(?=\s*[A-Za-zÄÖÜäöüß«(])/);
  return m ? { num: m[1].trim(), text: s.slice(m[1].length).trim() } : { num: '', text: s };
}
const paras = s => { const p = s.paragraphs || String(s.body || '').split(/\n\n+/).filter(Boolean); return p.length > 1 && s.my_read && p[p.length - 1].trim() === s.my_read.trim() ? p.slice(0, -1) : p; };
const topicOf = k => (String(k || '').split('·')[0] || '').trim();
const THESIS_EN = { 'Bali-Registrierung greift': 'Bali registration takes hold', 'KI-Gästeservice wird Standard': 'AI guest service becomes standard', 'PMS-Konsolidierung': 'PMS consolidation' };

// ---------- data ----------
const files = fs.readdirSync(path.join(ROOT, 'issues'));
const issues = files.filter(f => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort().map(f => {
  const d = readJSON(path.join(ROOT, 'issues', f));
  d.en = maybeJSON(path.join(ROOT, 'issues', f.replace('.json', '.en.json')));
  return d;
});
const weeks = files.filter(f => /-week\.json$/.test(f)).sort().map(f => {
  const w = { ...readJSON(path.join(ROOT, 'issues', f)), date: f.slice(0, 10) };
  w.en = maybeJSON(path.join(ROOT, 'issues', f.replace('.json', '.en.json')));
  return w;
});
const sources = readJSON(path.join(ROOT, 'sources.json')).sources.filter(s => !['dead', 'citation'].includes(s.status));
const seedTheses = readJSON(path.join(ROOT, 'theses.json'));
const desk = readJSON(path.join(SRC, 'desk.json'));
const latest = issues[issues.length - 1];
const deskByName = Object.fromEntries(desk.agents.map(a => [a.name, a]));

// ---------- layout ----------
const NAV = [['/', 'Heute', 'Today'], ['/archiv/', 'Archiv', 'Archive'], ['/suche/', 'Suche', 'Search'], ['/thesen/', 'Thesen', 'Theses'], ['/radar/', 'Radar', 'Radar'], ['/redaktion/', 'Redaktion', 'Newsroom']];
const LANG_BOOT = `<script>(function(){var l='de';try{l=new URLSearchParams(location.search).get('lang')||localStorage.getItem('fold-lang')||'de'}catch(e){}document.documentElement.dataset.lang=l==='en'?'en':'de';document.documentElement.lang=document.documentElement.dataset.lang})()</script>`;
function layout({ title, active, body, bodyClass = '' }) {
  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title><meta name="robots" content="noindex,nofollow">${LANG_BOOT}
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap">
<link rel="stylesheet" href="/assets/site.css">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%23000'/%3E%3Crect x='7' y='22' width='18' height='3' fill='%23F6BB12'/%3E%3Ctext x='16' y='19' font-family='Arial' font-weight='700' font-size='14' fill='%23fff' text-anchor='middle'%3EF%3C/text%3E%3C/svg%3E">
</head><body class="${bodyClass}">
<header class="top"><a class="brand" href="/"><span class="b1">Elev8</span><span class="b2">Fold</span></a>
<nav class="menu" aria-label="Navigation">${NAV.map(([h, de, en]) => `<a href="${h}"${active === h ? ' aria-current="page"' : ''}><span class="l-de">${de}</span><span class="l-en">${en}</span></a>`).join('')}</nav>
<span class="langs" role="group" aria-label="Sprache / Language"><button type="button" data-l="de">DE</button><button type="button" data-l="en">EN</button></span>
<a class="logout" href="/logout"><span class="l-de">Abmelden</span><span class="l-en">Sign out</span></a></header>
${body}
<script src="/assets/site.js" defer></script>
</body></html>`;
}
const page = (wrapClass, de, en) => `<main class="wrap ${wrapClass || ''}">${bi(de, en)}</main>`;

// ---------- issue reader ----------
const LBL = {
  de: { brief: 'Kurz notiert', markets: 'Märkte und Ausblick', radar: 'Regulierungs-Radar', back: 'Rückseite', letter: 'Brief an die Redaktion', theses: 'Thesen', sources: 'Quellen', outlook: 'Ausblick', cover: 'Über Nacht geschrieben von der KI-Redaktion', coverShort: 'Titel', mem: 'Aus dem Gedächtnis', items: 'Meldungen', dates: 'Termine', below: 'Unter dem Strich, trotzdem wissenswert', place: 'Zürich', research: 'Recherche', text: 'Text', onlyDe: 'Diese Ausgabe gibt es nur auf Deutsch.' },
  en: { brief: 'In brief', markets: 'Markets and outlook', radar: 'Regulation radar', back: 'Back page', letter: 'Letter to the editor', theses: 'Theses', sources: 'Sources', outlook: 'Outlook', cover: 'Written overnight by the AI newsroom', coverShort: 'Cover', mem: 'From the memory', items: 'items', dates: 'dates', below: 'Below the line, still worth knowing', place: 'Zurich', research: 'Research', text: 'Text', onlyDe: 'This edition is only available in German.' },
};
function byline(s, L) {
  const names = (s.desk || []).filter(n => deskByName[n]);
  return names.length ? `<p class="byline">${L.research}: ${names.map(esc).join(', ')} · ${L.text}: Meridian</p>` : '';
}
function issuePages(d, l) {
  const L = LBL[l], src = l === 'en' ? d.en : d;
  let n = 1;
  const toc = [], body = [];
  (src.stories || []).forEach((s, i) => {
    const st = splitStat(s.stat), orig = d.stories[i] || {};
    s.desk = s.desk || orig.desk;
    toc.push([n, s.headline, s.kicker]);
    body.push(`<section class="page story" id="p${n}"><div class="kicker">${esc(s.kicker)}</div><h2>${esc(s.headline)}</h2>
  ${s.deck ? `<p class="deck">${esc(s.deck)}</p>` : ''}${byline(s, L)}
  ${st && st.num ? `<div class="stat"><div class="num">${esc(st.num)}</div><span>${esc(st.text)}</span></div>` : ''}
  ${paras(s).map((p, k) => `<p${k ? '' : ' class="first"'}>${esc(p)}</p>`).join('\n  ')}
  ${s.from_memory ? `<aside class="mem"><b>${L.mem}</b><p>${esc(s.from_memory)}</p></aside>` : ''}
  ${s.my_read ? `<div class="read"><b>My read</b><p>${esc(s.my_read)}</p></div>` : ''}
  <footer class="folio"><span>${esc((s.sources || orig.sources || []).join(' · '))}</span><span>${n}</span></footer></section>`);
    n++;
  });
  const briefs = src.in_brief || [];
  for (let k = 0; k < briefs.length; k += 4) {
    if (!k) toc.push([n, L.brief, `${briefs.length} ${L.items}`]);
    body.push(`<section class="page briefs" id="p${n}"><div class="kicker">${L.brief}${k ? ' · ' + (k / 4 + 1) : ''}</div><ul class="blist">${briefs.slice(k, k + 4).map(b => `<li><span class="bk">${esc(b.kicker)}</span><h3>${esc(b.headline)}</h3><p>${esc(b.text)}</p>${(b.sources || []).length ? `<span class="bs">${esc(b.sources.join(' · '))}</span>` : ''}</li>`).join('')}</ul><footer class="folio"><span>${L.below}</span><span>${n}</span></footer></section>`);
    n++;
  }
  const m = src.markets;
  if (m) {
    toc.push([n, m.headline, L.markets]);
    const st = splitStat(m.stat);
    body.push(`<section class="page markets" id="p${n}"><div class="kicker">${L.markets}</div><h2>${esc(m.headline)}</h2>${m.deck ? `<p class="deck">${esc(m.deck)}</p>` : ''}<p class="byline">${L.research}: Tide, Compass · ${L.text}: Meridian</p>${st && st.num ? `<div class="stat"><div class="num">${esc(st.num)}</div><span>${esc(st.text)}</span></div>` : ''}${(m.paragraphs || []).map(p => `<p>${esc(p)}</p>`).join('')}${m.outlook ? `<div class="read"><b>${L.outlook}</b><p>${esc(m.outlook)}</p></div>` : ''}<footer class="folio"><span>${esc((m.sources || []).join(' · '))}</span><span>${n}</span></footer></section>`);
    n++;
    if ((m.radar || []).length) {
      toc.push([n, m.radar_title || L.radar, `${m.radar.length} ${L.dates}`]);
      body.push(`<section class="page radar" id="p${n}"><div class="kicker">${esc(m.radar_title || L.radar)}</div><ol class="rlist">${m.radar.map(r => `<li${/neu|new/i.test(r.kicker) ? ' class="new"' : ''}><span class="when">${esc(r.kicker)}</span><h3>${esc(r.headline)}</h3><p>${esc(r.text)}</p><span class="bs">${esc((r.sources || []).join(' · '))}</span></li>`).join('')}</ol><footer class="folio"><span>${L.radar}</span><span>${n}</span></footer></section>`);
      n++;
    }
  }
  toc.push([n, L.letter, L.back]);
  const links = d.links || [];
  body.push(`<section class="page back" id="p${n}"><div class="kicker">${L.back}</div><h2>${L.letter}</h2><p>${esc(src.letter || '')}</p>
  ${(src.theses || []).length ? `<div class="kicker sub">${L.theses}</div><ul class="tlist">${src.theses.map(t => `<li><span class="tn">${esc(t.name)}</span><span class="tp">${t.p != null ? Math.round(t.p * 100) + '%' : ''} ${esc(t.move || '')}</span><span class="tw">${esc(t.why || '')}</span></li>`).join('')}</ul>` : ''}
  ${links.length ? `<div class="kicker sub">${L.sources}</div><ul class="slist">${links.map(x => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a></li>`).join('')}</ul>` : ''}
  <footer class="folio"><span>Elev8 Fold</span><span>${n}</span></footer></section>`);
  const lead = (src.stories || [])[0];
  const cover = `<section class="page cover" id="p0"><div class="mast"><span class="b1">Elev8</span> <span class="b2">Fold</span></div>
  <div class="dateline"><span>${longDate(d.date, l)}</span><span>${L.place}</span></div>
  ${lead ? `<div class="lead"><span class="kicker">${esc(lead.kicker)}</span><h1>${esc(lead.headline)}</h1><p>${esc(lead.deck || '')}</p></div>` : ''}
  <ol class="toc">${toc.map(([p, h, k]) => `<li><a href="#p${p}"><span class="pn">${roman(p)}</span><span class="tt"><small>${esc(k || '')}</small>${esc(h)}</span></a></li>`).join('')}</ol>
  <footer class="folio"><span>${L.cover}</span><span>${L.coverShort}</span></footer></section>`;
  return [cover, ...body].join('\n');
}
function issueHTML(d, isToday) {
  const i = issues.indexOf(d), prev = issues[i - 1], next = issues[i + 1];
  const book = bi(issuePages(d, 'de'), d.en ? issuePages(d, 'en') : issuePages(d, 'de'));
  const label = (de, en) => `<span class="l-de">${de}</span><span class="l-en">${en}</span>`;
  return layout({
    title: `Elev8 Fold · ${longDate(d.date)}`, active: isToday ? '/' : '/archiv/', bodyClass: 'reader',
    body: `<main class="stage">
  <div class="bar"><div class="edition">${isToday ? `<span class="live">${label('Aktuelle Ausgabe', "Today's edition")}</span>` : `<span>${label('Archiv', 'Archive')}</span>`} <span class="edate">${label(longDate(d.date), longDate(d.date, 'en'))}</span>${d.en ? '' : `<span class="note l-en">${LBL.en.onlyDe}</span>`}</div>
  <div class="tools">${prev ? `<a class="ed" href="/ausgabe/${prev.date}/">‹ ${label(shortDate(prev.date), shortDate(prev.date, 'en'))}</a>` : ''}${next ? `<a class="ed" href="/ausgabe/${next.date}/">${label(shortDate(next.date), shortDate(next.date, 'en'))} ›</a>` : ''}</div></div>
  <div class="progress"><i></i></div>
  <div class="book" id="book" tabindex="0" aria-label="Elev8 Fold">${book}</div>
  <div class="turn"><button class="prev" aria-label="←">←</button><span class="where"></span><button class="next" aria-label="→">→</button></div>
</main>`
  });
}

// ---------- week-ahead ----------
function weekBlock(w, l) {
  const K = l === 'en' ? { results: 'Figures', conference: 'Conference', deadline: 'Deadline', regulatory: 'Policy', appointment: 'Appointment', other: 'Other' } : { results: 'Zahlen', conference: 'Konferenz', deadline: 'Frist', regulatory: 'Politik', appointment: 'Personalie', other: 'Weiteres' };
  const x = l === 'en' && w.en ? { ...w, ...w.en } : w;
  const t = l === 'en' ? { eb: 'Week ahead', title: 'The week of', week: 'The week', later: 'Later', watch: 'What to watch', src: 'Sources', none: 'Nothing scheduled.', unconf: 'date unconfirmed' } : { eb: 'Wochenvorschau', title: 'Die Woche vom', week: 'Die Woche', later: 'Später', watch: 'Worauf achten', src: 'Quellen', none: 'Nichts angesetzt.', unconf: 'Datum unbestätigt' };
  return `<p class="eyebrow">${t.eb} · ${esc(x.issued)}</p><h1 class="title">${t.title} ${esc(x.week_label)}</h1><p class="lede">${esc(x.lede)}</p>
<div class="cols"><section><h2 class="sec">${t.week}</h2>${x.days.map(d => `<div class="day"><div class="dn">${dt(d.date).getUTCDate()}<small>${D[l][dt(d.date).getUTCDay()].slice(0, 2)}</small></div><div>${d.items.length ? d.items.map(it => `<div class="ditem"><span class="chip">${K[it.kind] || esc(it.kind)}</span>${it.confirmed === false ? `<span class="chip ghost">${t.unconf}</span>` : ''}<h3>${esc(it.title)}</h3><p>${esc(it.why || '')}</p></div>`).join('') : `<p class="muted">${t.none}</p>`}</div></div>`).join('')}
${(x.later || []).length ? `<h2 class="sec">${t.later}</h2><ul class="later">${x.later.map(e => `<li><b>${esc(e.date)}</b> ${esc(e.title)}</li>`).join('')}</ul>` : ''}</section>
<aside><h2 class="sec">${t.watch}</h2><ol class="watch">${(x.watch || []).map(e => `<li><h3>${esc(e.what)}</h3><p>${esc(e.signal)}</p></li>`).join('')}</ol></aside></div>
<h2 class="sec">${t.src}</h2><ul class="links">${(x.sources || []).map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></li>`).join('')}</ul>`;
}
const weekHTML = w => layout({ title: `Elev8 Fold · ${w.week_label}`, active: '/archiv/', bodyClass: 'doc', body: page('', weekBlock(w, 'de'), weekBlock(w, 'en')) });

// ---------- archive ----------
function archiveBlock(l) {
  const en = l === 'en';
  const entries = [...issues.map(d => ({ kind: 'issue', date: d.date, d })), ...weeks.map(w => ({ kind: 'week', date: w.date, w }))].sort((a, b) => b.date.localeCompare(a.date));
  const byMonth = {};
  entries.forEach(e => { (byMonth[e.date.slice(0, 7)] = byMonth[e.date.slice(0, 7)] || []).push(e); });
  const cards = Object.entries(byMonth).map(([k, list]) => {
    const [y, mo] = k.split('-');
    return `<h2 class="month">${M[l][+mo - 1]} ${y}</h2><div class="grid">${list.map(e => {
      if (e.kind === 'week') { const w = en && e.w.en ? { ...e.w, ...e.w.en } : e.w; return `<a class="card week" href="/woche/${e.date}/"><div class="cdate"><span class="dd">${dt(e.date).getUTCDate()}</span><span>${D[l][0]}</span></div><div class="cbody"><span class="kicker">${en ? 'Week ahead' : 'Wochenvorschau'}</span><h3>${en ? 'The week of' : 'Die Woche vom'} ${esc(w.week_label)}</h3><p>${esc(w.lede)}</p></div></a>`; }
      const s = en && e.d.en ? e.d.en : e.d;
      return `<a class="card" href="/ausgabe/${e.date}/"><div class="cdate"><span class="dd">${dt(e.date).getUTCDate()}</span><span>${D[l][dt(e.date).getUTCDay()]}</span></div><div class="cbody"><span class="kicker">${esc(s.stories[0]?.kicker || '')}</span><h3>${esc(s.stories[0]?.headline || '')}</h3><ul>${s.stories.slice(1).map(x => `<li>${esc(x.headline)}</li>`).join('')}</ul><p class="meta">${s.stories.length} ${en ? 'stories' : 'Geschichten'} · ${(s.in_brief || []).length} ${en ? 'briefs' : 'Kurzmeldungen'}${e.d.markets ? (en ? ' · Markets' : ' · Märkte') : ''}${en && !e.d.en ? ' · German only' : ''}</p></div></a>`;
    }).join('')}</div>`;
  }).join('');
  return en ? `<p class="eyebrow">Archive</p><h1 class="title">All editions</h1><p class="lede">${issues.length} daily editions and ${weeks.length} week-ahead edition${weeks.length === 1 ? '' : 's'} since ${longDate(issues[0].date, 'en')}.</p>${cards}`
    : `<p class="eyebrow">Archiv</p><h1 class="title">Alle Ausgaben</h1><p class="lede">${issues.length} Tagesausgaben und ${weeks.length} Wochenvorschau${weeks.length === 1 ? '' : 'en'} seit ${longDate(issues[0].date)}.</p>${cards}`;
}

// ---------- search ----------
function searchIndex() {
  const out = [];
  const add = (d, src, lang) => {
    let n = 1;
    (src.stories || []).forEach(s => { out.push({ l: lang, t: 'story', date: d.date, p: n, kicker: s.kicker, topic: topicOf(s.kicker), h: s.headline, x: [s.deck, ...paras(s), s.from_memory, s.my_read].filter(Boolean).join(' ') }); n++; });
    const b = src.in_brief || [];
    b.forEach((x, k) => out.push({ l: lang, t: 'brief', date: d.date, p: n + Math.floor(k / 4), kicker: x.kicker, topic: topicOf(x.kicker), h: x.headline, x: x.text }));
    n += Math.ceil(b.length / 4);
    if (src.markets) {
      out.push({ l: lang, t: 'markets', date: d.date, p: n, kicker: src.markets.kicker, topic: topicOf(src.markets.kicker), h: src.markets.headline, x: [src.markets.deck, ...(src.markets.paragraphs || []), src.markets.outlook].join(' ') });
      n++;
      (src.markets.radar || []).forEach(r => out.push({ l: lang, t: 'radar', date: d.date, p: n, kicker: r.kicker, topic: lang === 'en' ? 'Regulation' : 'Regulierung', h: r.headline, x: r.text }));
    }
  };
  issues.forEach(d => { add(d, d, 'de'); add(d, d.en || d, 'en'); });
  weeks.forEach(w => ['de', 'en'].forEach(lang => { const x = lang === 'en' && w.en ? w.en : w; x.days.forEach(day => day.items.forEach(it => out.push({ l: lang, t: 'week', date: w.date, url: `/woche/${w.date}/`, kicker: shortDate(day.date, lang), topic: lang === 'en' ? 'Dates' : 'Termine', h: it.title, x: it.why || '' }))); }));
  return out;
}
function searchBlock(l, topics) {
  const en = l === 'en';
  const types = en ? [['all', 'All'], ['story', 'Stories'], ['brief', 'In brief'], ['markets', 'Markets'], ['radar', 'Radar'], ['week', 'Week ahead']] : [['all', 'Alle'], ['story', 'Geschichten'], ['brief', 'Kurz notiert'], ['markets', 'Märkte'], ['radar', 'Radar'], ['week', 'Wochenvorschau']];
  return `<p class="eyebrow">${en ? 'Search' : 'Suche'}</p><h1 class="title">${en ? 'Search the archive' : 'Im Archiv suchen'}</h1>
<form class="search" role="search" onsubmit="return false"><input class="q" type="search" placeholder="${en ? 'e.g. registration, Booking.com, Bali, PriceLabs' : 'z.B. Registrierungspflicht, Booking.com, Bali, PriceLabs'}" autocomplete="off">
<div class="filters"><div class="chips types">${types.map(([k, t], i) => `<button type="button" data-t="${k}"${i ? '' : ' aria-pressed="true"'}>${t}</button>`).join('')}</div>
<select class="topic" aria-label="${en ? 'Section' : 'Rubrik'}"><option value="">${en ? 'All sections' : 'Alle Rubriken'}</option>${topics.map(t => `<option>${esc(t)}</option>`).join('')}</select>
<select class="range" aria-label="${en ? 'Period' : 'Zeitraum'}"><option value="">${en ? 'All time' : 'Gesamter Zeitraum'}</option><option value="7">${en ? 'Last 7 days' : 'Letzte 7 Tage'}</option><option value="30">${en ? 'Last 30 days' : 'Letzte 30 Tage'}</option><option value="90">${en ? 'Last 90 days' : 'Letzte 90 Tage'}</option></select></div></form>
<p class="count"></p><ol class="results"></ol>`;
}

// ---------- theses ----------
function thesesBlock(l) {
  const en = l === 'en';
  const series = {};
  issues.forEach(d => (d.theses || []).forEach((t, k) => {
    if (t.p == null) return;
    const why = en && d.en && d.en.theses ? (d.en.theses.find(x => x.name === THESIS_EN[t.name]) || {}).why || t.why : t.why;
    (series[t.name] = series[t.name] || []).push({ date: d.date, p: t.p, why });
  }));
  const claims = {};
  seedTheses.forEach(t => claims[t.name] = { claim: t.claim, resolves: t.resolves });
  const lw = weeks[weeks.length - 1];
  (lw?.theses || []).forEach((t, k) => claims[t.name] = { claim: en && lw.en ? (lw.en.theses[k] || {}).claim || t.claim : t.claim, resolves: t.resolves });
  const chart = pts => {
    const W = 560, H = 140, pad = 24;
    const xs = pts.map((_, i) => pad + (pts.length < 2 ? (W - 2 * pad) / 2 : i * (W - 2 * pad) / (pts.length - 1)));
    const ys = pts.map(p => H - pad - p.p * (H - 2 * pad));
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${en ? 'Probability over time' : 'Wahrscheinlichkeit im Verlauf'}">
    ${[0, .25, .5, .75, 1].map(v => `<line x1="${pad}" x2="${W - pad}" y1="${H - pad - v * (H - 2 * pad)}" y2="${H - pad - v * (H - 2 * pad)}" class="grid"/><text x="2" y="${H - pad - v * (H - 2 * pad) + 4}" class="ax">${v * 100}</text>`).join('')}
    <polyline points="${xs.map((x, i) => x + ',' + ys[i]).join(' ')}" class="line"/>${xs.map((x, i) => `<circle cx="${x}" cy="${ys[i]}" r="3.5" class="dot"><title>${shortDate(pts[i].date, l)}: ${Math.round(pts[i].p * 100)}%</title></circle>`).join('')}
    <text x="${pad}" y="${H - 4}" class="ax">${shortDate(pts[0].date, l)}</text><text x="${W - pad}" y="${H - 4}" class="ax" text-anchor="end">${shortDate(pts[pts.length - 1].date, l)}</text></svg>`;
  };
  const cards = Object.entries(series).map(([name, pts]) => {
    const last = pts[pts.length - 1], first = pts[0], c = claims[name] || {};
    const delta = Math.round((last.p - first.p) * 100);
    return `<article class="thesis"><div class="th-head"><h2>${esc(en ? THESIS_EN[name] || name : name)}</h2><div class="pbig">${Math.round(last.p * 100)}<small>%</small></div></div>
    ${c.claim ? `<p class="claim">${esc(c.claim)}</p>` : ''}${chart(pts)}
    <p class="meta">${en ? 'Since' : 'Seit'} ${shortDate(first.date, l)}: ${delta > 0 ? '+' : ''}${delta} ${en ? 'points' : 'Punkte'}${c.resolves ? ` · ${en ? 'resolves on' : 'entscheidet sich am'} ${esc(c.resolves)}` : ''}</p>
    <p><b>${en ? 'Latest' : 'Zuletzt'}:</b> ${esc(last.why || '')}</p></article>`;
  }).join('');
  return en ? `<p class="eyebrow">Theses</p><h1 class="title">What the newsroom expects</h1><p class="lede">Each thesis is a named forecast with a date on which it resolves. The probability moves only with evidence, and the curve shows every step. Resolved theses are scored honestly (Brier score); nothing is changed after the fact.</p><div class="theses">${cards}</div>`
    : `<p class="eyebrow">Thesen</p><h1 class="title">Was die Redaktion erwartet</h1><p class="lede">Jede These ist eine benannte Prognose mit Datum, an dem sie sich entscheidet. Die Wahrscheinlichkeit ändert sich nur mit Belegen, die Kurve zeigt jeden Schritt. Aufgelöste Thesen werden ehrlich bewertet (Brier-Score), nichts wird nachträglich geändert.</p><div class="theses">${cards}</div>`;
}

// ---------- radar ----------
function radarBlock(l) {
  const en = l === 'en';
  const withRadar = issues.filter(d => d.markets && (d.markets.radar || []).length);
  const d = withRadar[withRadar.length - 1];
  const src = d && en && d.en && d.en.markets ? d.en.markets : d && d.markets;
  const list = src ? src.radar : [];
  return `<p class="eyebrow">${en ? 'Regulation radar' : 'Regulierungs-Radar'}</p><h1 class="title">${en ? 'What comes in the next 90 days' : 'Was in den nächsten 90 Tagen kommt'}</h1>
  <p class="lede">${en ? `Rule changes for short-term rentals in Switzerland, DACH, the EU and Bali, by date. As of ${d ? longDate(d.date, 'en') : '–'}. Updated with every edition; compiled by Compass.` : `Regeländerungen für Kurzzeitvermietung in der Schweiz, DACH, der EU und auf Bali, nach Datum. Stand: ${d ? longDate(d.date) : '–'}. Wird mit jeder Ausgabe aktualisiert; zusammengestellt von Compass.`}</p>
  <ol class="timeline">${list.map(r => { const [when, place, ...status] = r.kicker.split(' · '); return `<li${/neu|new/i.test(r.kicker) ? ' class="new"' : ''}><div class="tw"><b>${esc(when)}</b><span>${esc(place || '')}</span></div><div class="tc"><span class="chip">${esc(status.join(' · '))}</span><h3>${esc(r.headline)}</h3><p>${esc(r.text)}</p><span class="bs">${esc((r.sources || []).join(' · '))}</span></div></li>`; }).join('')}</ol>
  ${d ? `<p class="more"><a href="/ausgabe/${d.date}/">${en ? 'To the edition of ' + longDate(d.date, 'en') : 'Zur Ausgabe vom ' + longDate(d.date)} →</a></p>` : ''}`;
}

// ---------- newsroom ----------
const KIND_LABEL = { de: { editor: 'Chefredaktion', reporter: 'Reporter', check: 'Prüfung', translator: 'Übersetzung', memory: 'Gedächtnis' }, en: { editor: 'Editor', reporter: 'Reporter', check: 'Check', translator: 'Translation', memory: 'Memory' } };
function newsroomBlock(l) {
  const en = l === 'en';
  const agent = a => `<article class="role ${a.kind}"><div class="avatar" aria-hidden="true">${esc(a.name[0])}</div><div><div class="rhead"><h2>${esc(a.name)}</h2><span class="chip ai">${en ? 'AI agent' : 'KI-Agent'}</span></div><span class="kicker">${esc(a.role[l])}</span><p>${esc(a.task[l])}</p>${a.rules ? `<p class="muted small">${esc(a.rules[l])}</p>` : ''}</div></article>`;
  const groups = [['editor', en ? 'Editor-in-chief' : 'Chefredaktion'], ['reporter', en ? 'Reporters' : 'Reporter'], ['check', en ? 'Checking' : 'Prüfung'], ['translator', en ? 'Translation' : 'Übersetzung'], ['memory', en ? 'Memory' : 'Gedächtnis']];
  const principles = en ? [['Two sources', 'A story needs at least two independent origins or one primary source (a law, an authority, a company release). Copies of one press release count once.'], ['No fact without a quote', 'Every fact in the memory carries a verbatim quote from the original text. A tool checks it against the archived article and rejects anything not found word for word.'], ['From the memory', 'Every story brings at least one dated fact from earlier editions or the archive that no source has today.'], ['Show contradictions', 'When sources disagree, both appear in the paper, by name. Nothing is smoothed over.'], ['Assessment is labelled', '"My read" and "Outlook" are the newsroom\'s analysis and marked as such; numerical forecasts only when a source provides them.'], ['Honest record', 'Theses and early signals are measured against what happens later. Nothing is adjusted afterwards.']]
    : [['Zwei Quellen', 'Eine Geschichte braucht mindestens zwei unabhängige Ursprünge oder eine Primärquelle (Gesetz, Behörde, Firmenmitteilung). Kopien einer Pressemitteilung zählen einmal.'], ['Kein Fakt ohne Zitat', 'Jeder Fakt im Gedächtnis trägt ein wörtliches Zitat aus dem Originaltext. Ein Werkzeug prüft es gegen den archivierten Artikel und lehnt ab, was nicht wörtlich dort steht.'], ['Aus dem Gedächtnis', 'Jede Geschichte bringt mindestens eine datierte Tatsache aus früheren Ausgaben oder dem Archiv, die heute in keiner Quelle steht.'], ['Widersprüche zeigen', 'Wenn Quellen sich widersprechen, steht beides in der Zeitung, mit Namen. Nichts wird geglättet.'], ['Einschätzung ist markiert', '«My read» und «Ausblick» sind Analyse der Redaktion und als solche gekennzeichnet; Zahlenprognosen nur, wenn eine Quelle sie liefert.'], ['Ehrliche Bilanz', 'Thesen und Frühsignale werden gegen das gemessen, was später passiert. Nichts wird nachträglich angepasst.']];
  const schedule = en ? [['Monday to Friday', 'Daily edition, ready by 06:55 Zurich time. German and English.'], ['Saturday', 'Memory run (Mnemo): check facts, resolve contradictions, merge duplicates, learn rules from the week. No edition.'], ['Sunday', 'Week ahead: dates, deadlines and theses for the coming week.']]
    : [['Montag bis Freitag', 'Tagesausgabe, fertig bis 06:55 Uhr Zürcher Zeit. Deutsch und Englisch.'], ['Samstag', 'Gedächtnis-Lauf (Mnemo): Fakten prüfen, Widersprüche klären, Doppelungen zusammenführen, Regeln aus der Woche lernen. Keine Ausgabe.'], ['Sonntag', 'Wochenvorschau: Termine, Fristen und Thesen der kommenden Woche.']];
  const steps = en ? ['<b>Read.</b> Around 30 sources are read and ranked by relevance, plus targeted searches per beat.', '<b>Report.</b> Atlas, Lex, Stack, Echo, Tide and Compass read the key articles in full and write sourced facts into the memory.', '<b>Select.</b> Meridian scores every candidate on impact, novelty, independent origins and depth; only what clears the bar becomes a story.', '<b>Write.</b> From the dossier of each story, not just the day\'s article.', '<b>Check.</b> Proof and Contra read the draft; Meridian corrects.', '<b>Translate and publish.</b> Lingua renders the edition into English; it appears in both languages with all sources as links.']
    : ['<b>Lesen.</b> Rund 30 Quellen werden gelesen und nach Relevanz gerankt; dazu gezielte Suchen pro Thema.', '<b>Berichten.</b> Atlas, Lex, Stack, Echo, Tide und Compass lesen die wichtigsten Artikel im Volltext und schreiben belegte Fakten ins Gedächtnis.', '<b>Auswählen.</b> Meridian bewertet jede Kandidatin auf Wirkung, Neuheit, unabhängige Ursprünge und Tiefe; nur was die Schwelle schafft, wird Geschichte.', '<b>Schreiben.</b> Aus dem Dossier zu jeder Geschichte, nicht nur aus dem Tagesartikel.', '<b>Prüfen.</b> Proof und Contra lesen den Entwurf; Meridian korrigiert.', '<b>Übersetzen und veröffentlichen.</b> Lingua überträgt die Ausgabe ins Englische; sie erscheint in beiden Sprachen mit allen Quellen als Links.'];
  const kinds = en ? { feed: 'Feed', page: 'Page', newsroom: 'Newsroom', primary: 'Primary source', podcast: 'Podcast', calendar: 'Calendar' } : { feed: 'Feed', page: 'Seite', newsroom: 'Newsroom', primary: 'Primärquelle', podcast: 'Podcast', calendar: 'Kalender' };
  return `<p class="eyebrow">${en ? 'Newsroom' : 'Die Redaktion'}</p><h1 class="title">${en ? 'Who makes this paper' : 'Wer diese Zeitung macht'}</h1>
<p class="lede">${en ? 'Elev8 Fold is a personal trade paper on short-term rentals, platforms, regulation, software and AI in guest service. It is written every night by an AI newsroom: the agents below are instances of Claude (by Anthropic), each with one job, fixed rules and a shared memory of checked facts. There are no human journalists behind the texts; the names are the agents\' names.' : 'Elev8 Fold ist eine persönliche Fachzeitung über Kurzzeitvermietung, Plattformen, Regulierung, Software und KI im Gästeservice. Sie wird jede Nacht von einer KI-Redaktion geschrieben: Die Agenten unten sind Instanzen von Claude (Anthropic), jede mit einer Aufgabe, festen Regeln und einem gemeinsamen Gedächtnis aus geprüften Fakten. Hinter den Texten stehen keine menschlichen Journalisten; die Namen sind die Namen der Agenten.'}</p>
${groups.map(([k, h]) => `<h2 class="sec">${h}</h2><div class="roles">${desk.agents.filter(a => a.kind === k).map(agent).join('')}</div>`).join('')}
<h2 class="sec">${en ? 'Publisher' : 'Herausgeber'}</h2><div class="roles"><article class="role publisher"><div class="avatar" aria-hidden="true">E</div><div><div class="rhead"><h2>${esc(desk.publisher.name)}</h2></div><span class="kicker">${esc(desk.publisher.role[l])}</span><p>${esc(desk.publisher.task[l])}</p></div></article></div>
<h2 class="sec">${en ? 'Principles' : 'Grundsätze'}</h2><div class="principles">${principles.map(([h, t]) => `<div><h3>${h}</h3><p>${t}</p></div>`).join('')}</div>
<h2 class="sec">${en ? 'Schedule' : 'Erscheinungsweise'}</h2><dl class="sched">${schedule.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>
<h2 class="sec">${en ? 'How an edition is made' : 'So entsteht eine Ausgabe'}</h2><ol class="steps">${steps.map(s => `<li>${s}</li>`).join('')}</ol>
<h2 class="sec">${en ? 'Sources read regularly' : 'Regelmässig gelesene Quellen'}</h2><ul class="sources">${sources.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a><span>${kinds[s.kind] || s.kind}${s.lang ? ' · ' + s.lang : ''}</span></li>`).join('')}</ul>
<p class="muted small">${en ? 'Plus outlets that supply single reports; they are listed in each edition\'s sources.' : 'Dazu kommen Medien, die einzelne Meldungen liefern; sie stehen jeweils in den Quellen der Ausgabe.'}</p>`;
}

// ---------- login / 404 ----------
const loginHTML = `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Elev8 Fold</title><meta name="robots" content="noindex,nofollow">${LANG_BOOT}
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&display=swap"><link rel="stylesheet" href="/assets/site.css"></head>
<body class="login"><main class="gate"><div class="mast"><span class="b1">Elev8</span> <span class="b2">Fold</span></div><p class="tag"><span class="l-de">Die Morgenzeitung für Kurzzeitvermietung.</span><span class="l-en">The morning paper for short-term rentals.</span></p>
<form method="post" action="/login"><label for="pw"><span class="l-de">Passwort</span><span class="l-en">Password</span></label><input id="pw" name="password" type="password" autocomplete="current-password" required autofocus><input type="hidden" name="next" value=""><button type="submit"><span class="l-de">Anmelden</span><span class="l-en">Sign in</span></button><p class="err" hidden><span class="l-de">Falsches Passwort.</span><span class="l-en">Wrong password.</span></p></form>
<p class="switch"><a href="?lang=de" data-l="de">Deutsch</a> · <a href="?lang=en" data-l="en">English</a></p></main>
<script>const u=new URL(location.href);document.querySelector('[name=next]').value=u.searchParams.get('next')||'/';if(u.searchParams.get('e'))document.querySelector('.err').hidden=false;document.querySelectorAll('.switch a').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();try{localStorage.setItem('fold-lang',a.dataset.l)}catch(_){}document.documentElement.dataset.lang=a.dataset.l}));</script></body></html>`;

// ---------- build ----------
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(path.join(DIST, 'assets'), { recursive: true });
fs.copyFileSync(path.join(SRC, 'site.css'), path.join(DIST, 'assets', 'site.css'));
fs.copyFileSync(path.join(SRC, 'site.js'), path.join(DIST, 'assets', 'site.js'));
write('index.html', issueHTML(latest, true));
issues.forEach(d => write(`ausgabe/${d.date}/index.html`, issueHTML(d, d === latest)));
weeks.forEach(w => write(`woche/${w.date}/index.html`, weekHTML(w)));
write('archiv/index.html', layout({ title: 'Elev8 Fold · Archiv', active: '/archiv/', bodyClass: 'doc', body: page('', archiveBlock('de'), archiveBlock('en')) }));
const idx = searchIndex();
write('search-index.json', JSON.stringify(idx));
const topics = l => [...new Set(idx.filter(e => e.l === l).map(e => e.topic).filter(Boolean))].sort();
write('suche/index.html', layout({ title: 'Elev8 Fold · Suche', active: '/suche/', bodyClass: 'doc', body: page('searchpage', searchBlock('de', topics('de')), searchBlock('en', topics('en'))) }));
write('thesen/index.html', layout({ title: 'Elev8 Fold · Thesen', active: '/thesen/', bodyClass: 'doc', body: page('', thesesBlock('de'), thesesBlock('en')) }));
write('radar/index.html', layout({ title: 'Elev8 Fold · Radar', active: '/radar/', bodyClass: 'doc', body: page('', radarBlock('de'), radarBlock('en')) }));
write('redaktion/index.html', layout({ title: 'Elev8 Fold · Redaktion', active: '/redaktion/', bodyClass: 'doc', body: page('', newsroomBlock('de'), newsroomBlock('en')) }));
write('login.html', loginHTML);
write('version.json', JSON.stringify({ latest: latest.date, issues: issues.length, built: new Date().toISOString() }));
write('404.html', layout({ title: 'Elev8 Fold · 404', active: '', bodyClass: 'doc', body: page('', '<p class="eyebrow">404</p><h1 class="title">Diese Seite gibt es nicht.</h1><p class="lede"><a href="/">Zur aktuellen Ausgabe →</a></p>', '<p class="eyebrow">404</p><h1 class="title">This page does not exist.</h1><p class="lede"><a href="/">To today\'s edition →</a></p>') }));
const enCount = issues.filter(d => d.en).length;
console.log(`built ${issues.length} issues (${enCount} with English), ${weeks.length} week-ahead, ${idx.length} search entries -> ${path.relative(ROOT, DIST)}`);
