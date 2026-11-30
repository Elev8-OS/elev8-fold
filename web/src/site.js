// Elev8 Fold website: language switch (whole site), page turning in the reader, search.
(function () {
  'use strict';
  const root = document.documentElement;
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } } };
  const lang = () => (root.dataset.lang === 'en' ? 'en' : 'de');
  const listeners = [];

  // ---------- language ----------
  const langs = document.querySelector('.top .langs');
  function setLang(l, silent) {
    root.dataset.lang = l; root.lang = l; store.set('fold-lang', l);
    if (langs) langs.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.l === l)));
    if (!silent) listeners.forEach(fn => fn(l));
  }
  if (langs) langs.addEventListener('click', e => { const b = e.target.closest('button[data-l]'); if (b) setLang(b.dataset.l); });
  setLang(lang(), true);

  // ---------- reader ----------
  const book = document.getElementById('book');
  if (book) {
    const prev = document.querySelector('.turn .prev'), next = document.querySelector('.turn .next');
    const where = document.querySelector('.turn .where'), bar = document.querySelector('.progress i');
    const pages = () => [...book.querySelectorAll((lang() === 'en' ? '.l-en' : '.l-de') + ' > .page')];
    const perView = () => (matchMedia('(min-width:980px)').matches ? 2 : 1);
    const pageW = () => book.clientWidth / perView();
    const idx = () => Math.round(book.scrollLeft / pageW());
    function update() {
      const ps = pages(), n = perView(), i = idx(), last = Math.max(0, ps.length - n);
      prev.disabled = i <= 0; next.disabled = i >= last;
      const cover = lang() === 'en' ? 'Cover' : 'Titel';
      where.textContent = n === 2 ? (i === 0 ? cover + ' · 1' : `${i}–${Math.min(i + 1, ps.length - 1)} / ${ps.length - 1}`) : (i === 0 ? cover : `${i} / ${ps.length - 1}`);
      bar.style.width = (last ? (i / last) * 100 : 100) + '%';
      const p = ps[i];
      if (p && history.replaceState) history.replaceState(null, '', i ? '#' + p.id : location.pathname);
    }
    let anim = null;
    function go(i, instant) {
      const ps = pages(); i = Math.max(0, Math.min(i, ps.length - perView()));
      if (perView() === 2) i -= i % 2;
      const to = i * pageW(), from = book.scrollLeft;
      if (instant || matchMedia('(prefers-reduced-motion:reduce)').matches) { book.scrollLeft = to; update(); return; }
      cancelAnimationFrame(anim); book.classList.add('animating');
      const t0 = performance.now(), dur = 620, ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
      const step = now => { const t = Math.min(1, (now - t0) / dur); book.scrollLeft = from + (to - from) * ease(t); if (t < 1) anim = requestAnimationFrame(step); else { book.classList.remove('animating'); update(); } };
      anim = requestAnimationFrame(step);
    }
    prev.addEventListener('click', () => go(idx() - perView()));
    next.addEventListener('click', () => go(idx() + perView()));
    book.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
    addEventListener('resize', () => go(idx(), true));
    document.addEventListener('keydown', e => {
      if (e.target.closest('input,textarea,select')) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); next.click(); }
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); prev.click(); }
      if (e.key === 'Home') go(0);
    });
    book.addEventListener('click', e => {
      const a = e.target.closest('a[href^="#p"]'); if (!a) return;
      e.preventDefault(); const t = pages().findIndex(p => '#' + p.id === a.getAttribute('href')); if (t >= 0) go(t);
    });
    listeners.push(() => { const keep = idx(); requestAnimationFrame(() => go(keep, true)); });
    const start = location.hash ? pages().findIndex(p => '#' + p.id === location.hash) : 0;
    requestAnimationFrame(() => { go(Math.max(0, start), true); book.focus({ preventScroll: true }); });
  }

  // ---------- search ----------
  if (document.querySelector('.searchpage')) {
    const LBL = { de: { story: 'Geschichte', brief: 'Kurz notiert', markets: 'Märkte', radar: 'Radar', week: 'Wochenvorschau', hits: 'Treffer', entries: 'Einträge im Archiv. Suchbegriff eingeben oder filtern.', loc: 'de-CH' },
      en: { story: 'Story', brief: 'In brief', markets: 'Markets', radar: 'Radar', week: 'Week ahead', hits: 'results', entries: 'entries in the archive. Type a search term or filter.', loc: 'en-GB' } };
    let data = [];
    const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const block = () => document.querySelector('.searchpage > .' + (lang() === 'en' ? 'l-en' : 'l-de'));
    function highlight(s, terms) {
      let h = esc(s);
      terms.filter(t => t.length > 1).forEach(t => {
        const re = new RegExp('(' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').split('').map(c => ({ a: '[aàáâäå]', o: '[oòóôö]', u: '[uùúûü]', e: '[eèéêë]', i: '[iìíîï]', s: '(?:s|ß)' }[c] || c)).join('') + ')', 'gi');
        h = h.replace(re, '<mark>$1</mark>');
      });
      return h;
    }
    function snippet(text, terms) {
      const n = norm(text); let pos = -1;
      for (const t of terms) { pos = n.indexOf(t); if (pos >= 0) break; }
      const start = Math.max(0, pos - 90);
      return highlight((start ? '… ' : '') + text.slice(start, start + 260) + (text.length > start + 260 ? ' …' : ''), terms);
    }
    function run() {
      const b = block(), l = lang(), L = LBL[l];
      const q = b.querySelector('.q'), topic = b.querySelector('.topic'), range = b.querySelector('.range');
      const type = (b.querySelector('.types [aria-pressed="true"]') || {}).dataset?.t || 'all';
      const terms = norm(q.value).split(/\s+/).filter(Boolean);
      const since = range.value ? new Date(Date.now() - range.value * 864e5).toISOString().slice(0, 10) : '';
      let hits = data.filter(e => e.l === l && (type === 'all' || e.t === type) && (!topic.value || e.topic === topic.value) && (!since || e.date >= since));
      if (terms.length) {
        hits = hits.map(e => { const h = norm(e.h), x = norm(e.x + ' ' + e.kicker); let s = 0; for (const t of terms) { if (h.includes(t)) s += 3; else if (x.includes(t)) s += 1; else return null; } return [s, e]; })
          .filter(Boolean).sort((a, c) => c[0] - a[0] || c[1].date.localeCompare(a[1].date)).map(a => a[1]);
      } else hits.sort((a, c) => c.date.localeCompare(a.date));
      const total = data.filter(e => e.l === l).length;
      b.querySelector('.count').textContent = terms.length || type !== 'all' || topic.value || since ? `${hits.length} ${L.hits}` : `${total} ${L.entries}`;
      const fmt = d => new Date(d + 'T12:00:00Z').toLocaleDateString(L.loc, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
      b.querySelector('.results').innerHTML = hits.slice(0, 80).map(e => `<li><a href="${e.url || `/ausgabe/${e.date}/#p${e.p}`}"><div class="rk"><b>${esc(L[e.t] || e.t)}</b><span>${esc(e.kicker || '')}</span><span>${fmt(e.date)}</span></div><h3>${highlight(e.h, terms)}</h3><p>${snippet(e.x || '', terms)}</p></a></li>`).join('');
    }
    document.querySelectorAll('.searchpage .types').forEach(g => g.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      g.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); run();
    }));
    document.querySelectorAll('.searchpage .q, .searchpage .topic, .searchpage .range').forEach(el => el.addEventListener('input', run));
    listeners.push(() => { run(); block().querySelector('.q').focus(); });
    const init = new URLSearchParams(location.search).get('q'); if (init) block().querySelector('.q').value = init;
    block().querySelector('.q').focus();
    fetch('/search-index.json').then(r => r.json()).then(d => { data = d; run(); });
  }
})();
