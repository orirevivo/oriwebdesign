(() => {
  'use strict';
  const doc = document.documentElement;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
  const isStill = () => doc.classList.contains('still');
  const calm = () => reduceMQ.matches || isStill();

  /* ---------- hero intro ---------- */
  let introAnims = [];
  let introDone = false;

  function cleanupIntro() {
    doc.classList.remove('intro', 'intro-calm');
    introAnims.forEach(a => { try { a.cancel(); } catch (_) {} });
    introAnims = [];
    const hero = $('.hero');
    if (hero) hero.classList.add('is-landed');
  }
  function finishIntro() {
    if (introDone) return;
    introDone = true;
    introAnims.forEach(a => { try { a.finish(); } catch (_) {} });
    cleanupIntro();
  }

  function splitRole() {
    const el = $('.hero-role');
    if (!el) return [];
    if (el.dataset.split) return $$('.ch', el);
    const text = el.textContent.trim();
    el.textContent = '';
    const out = [];
    for (const ch of text) {
      const s = document.createElement('span');
      if (ch === ' ') { s.className = 'sp'; s.textContent = ' '; }
      else { s.className = 'ch'; s.textContent = ch; out.push(s); }
      el.appendChild(s);
    }
    el.dataset.split = '1';
    return out;
  }

  // Thrown in from the left: decelerates across the screen, runs ~2.4% past its mark, snaps back.
  // Leans forward with its speed (the slash angle) and wobbles once on impact.
  function flight(dist, D) {
    const tA = 0.5, over = 0.024, N = 96, frames = [];
    // the moment the name first reaches its mark (ease-out quad crossing 1)
    const impact = tA * (1 - Math.sqrt(1 - 1 / (1 + over))) * D;
    const pose = t => {
      let p, v;
      if (t <= tA) { const u = t / tA; p = (1 + over) * (1 - (1 - u) * (1 - u)); v = 1 - u; }
      else { const u = (t - tA) * D / 1000; p = 1 + over * Math.exp(-u * 9) * Math.cos(u * 16); v = 0; }
      let sk = -15 * v;
      if (t * D > impact) {
        const u = (t * D - impact) / 1000;
        sk += -6 * Math.exp(-u * 10) * Math.sin(u * 28);
      }
      return `translate3d(${(-dist * (1 - p)).toFixed(2)}px,0,0) skewX(${sk.toFixed(2)}deg)`;
    };
    for (let i = 0; i < N; i++) frames.push({ offset: i / N, transform: pose(i / N) });
    frames.push({ offset: 1, transform: 'translate3d(0px,0,0) skewX(0deg)' });
    return { frames, impact, pose };
  }

  function runIntro() {
    const fly = $('.hero-fly');
    const chars = splitRole();
    if (introDone) return;
    if (!fly || typeof fly.animate !== 'function') { introDone = true; cleanupIntro(); return; }

    if (doc.classList.contains('intro-calm')) {
      const opts = { duration: 420, easing: 'ease-out', fill: 'both' };
      introAnims = $$('.hero-title').map(el => el.animate([{ opacity: 0 }, { opacity: 1 }], opts));
      doc.classList.remove('intro-calm');
      Promise.all(introAnims.map(a => a.finished)).then(() => { if (!introDone) { introDone = true; cleanupIntro(); } }).catch(() => {});
      return;
    }

    const name = $('.hero-name'), echoes = $$('.hero-echo'), slash = $('.hero-slash');
    const dist = innerWidth + 48;
    const D = clamp(800 + dist * 0.3, 1000, 1350);
    const { frames, impact, pose } = flight(dist, D);
    const A = [];

    A.push(name.animate(frames, { duration: D, easing: 'linear', fill: 'both' }));

    const lags = [60, 130, 210], ops = [0.55, 0.34, 0.18];
    echoes.forEach((el, i) => {
      const end = Math.max(0.06, (impact - lags[i]) / D);
      const from = Math.max(0, end - 0.12);
      const ef = [];
      for (let j = 0; j <= 40; j++) {
        const t = end * j / 40;
        const o = t < from ? 1 : clamp(1 - (t - from) / (end - from));
        ef.push({ offset: j / 40, transform: pose(t), opacity: +(ops[i] * o).toFixed(3) });
      }
      A.push(el.animate(ef, { duration: end * D, delay: lags[i], easing: 'linear', fill: 'both' }));
    });

    const T = impact + 600;
    const at = ms => clamp(ms / T);
    const grown = Math.min(360, impact - 60);
    const sl = (x, s, y) => `translateX(${x}px) skewX(${s}deg) scaleY(${y})`;
    A.push(slash.animate([
      { offset: 0, transform: sl(0, -14, 0), easing: 'cubic-bezier(.16,1,.3,1)' },
      { offset: at(grown), transform: sl(0, -14, 1) },
      { offset: at(impact), transform: sl(0, -14, 1), easing: 'cubic-bezier(.2,.9,.3,1)' },
      { offset: at(impact + 70), transform: sl(6, -24, 0.95) },
      { offset: at(impact + 210), transform: sl(-1, -10, 1.02) },
      { offset: at(impact + 360), transform: sl(0, -15, 1) },
      { offset: 1, transform: sl(0, -14, 1) }
    ], { duration: T, fill: 'both' }));

    // WEB DESIGN switches in from the side the name landed on, gaps shrinking as it goes
    const order = chars.slice().reverse();
    const n = order.length;
    order.forEach((c, i) => {
      const x = n > 1 ? i / (n - 1) : 0;
      const delay = impact - 20 + 90 * (1 - (1 - x) * (1 - x));
      A.push(c.animate([
        { opacity: 0, transform: 'rotateX(-90deg) translateY(-.08em)' },
        { opacity: 1, transform: 'rotateX(-22deg) translateY(0em)', offset: 0.28 },
        { opacity: 1, transform: 'rotateX(10deg) translateY(0em)', offset: 0.62 },
        { opacity: 1, transform: 'rotateX(0deg) translateY(0em)' }
      ], { duration: 460, delay, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'both' }));
    });

    introAnims = A;
    doc.classList.remove('intro');
    Promise.all(A.map(a => a.finished)).then(() => { if (!introDone) { introDone = true; cleanupIntro(); } }).catch(() => {});
  }

  function fontsReady() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.race([
      Promise.all([document.fonts.load('900 100px Heebo', 'אורי רביבו'), document.fonts.load('800 100px Heebo', 'WEB DESIGN')]),
      new Promise(r => setTimeout(r, 1400))
    ]).catch(() => {});
  }

  splitRole();
  const introPending = doc.classList.contains('intro') || doc.classList.contains('intro-calm');
  const skippedEarly = () => doc.hasAttribute('data-intro-skip');
  if (!introPending || skippedEarly() || scrollY > 40 || location.hash.length > 1) { introDone = true; cleanupIntro(); }
  else {
    // any input finishes the intro at once, including input that arrives while the font is still loading
    const skip = () => finishIntro();
    ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(t => addEventListener(t, skip, { once: true, passive: true }));
    fontsReady().then(() => requestAnimationFrame(() => { if (skippedEarly()) finishIntro(); else runIntro(); }));
  }

  /* ---------- scroll-linked scenes ---------- */
  const nav = $('#nav');
  const progBar = $('.progress i');
  const hero = $('.hero');
  const rowName = $('.hero-row--name'), rowRole = $('.hero-row--role'), heroFoot = $('.hero-foot'), heroMeta = $('.hero-meta');
  const flood = $('.flood');
  const put = (el, prop, v) => { if (el && el['_' + prop] !== v) { el['_' + prop] = v; el.style[prop] = v; } };
  const cases = $$('.case');
  const cards = cases.map(c => $('.case-card', c));
  const dims = cards.map(c => $('.case-dim', c));
  const path = $('.path');
  const pathItems = path ? $$('li', path) : [];
  const sheet = $('.sheet');
  const steps = $$('.step');
  const contact = $('.contact');
  let vh = innerHeight;
  let ticking = false;
  let stickyOn = true;
  let stopAt = [];

  function measure() {
    vh = innerHeight;
    stickyOn = cases.length > 0 && getComputedStyle(cases[0]).position === 'sticky';
    stopAt = path ? pathItems.map(li => (li.offsetTop + 34) / Math.max(1, path.offsetHeight)) : [];
  }

  function update() {
    ticking = false;
    const y = scrollY;
    const max = doc.scrollHeight - vh;
    const still = calm();
    if (y > 40 && !introDone) finishIntro();
    put(progBar, 'transform', `scaleX(${max > 0 ? clamp(y / max).toFixed(4) : 0})`);
    if (nav) nav.classList.toggle('is-solid', y > 24);
    if (hero) {
      const hx = still ? 0 : clamp(y / (hero.offsetHeight * 0.95));
      put(rowName, 'transform', hx ? `translate3d(${(hx * 22).toFixed(3)}vw,0,0)` : '');
      put(rowRole, 'transform', hx ? `translate3d(${(-hx * 26).toFixed(3)}vw,0,0)` : '');
      const o = hx ? clamp(1 - hx * 1.6).toFixed(3) : '';
      put(heroFoot, 'opacity', o);
      put(heroMeta, 'opacity', o);
    }

    let current = -1;
    for (let i = 0; i < cases.length; i++) {
      const top = cases[i].getBoundingClientRect().top;
      if (top < vh * 0.5) current = i;
      let cov = 0;
      if (i < cases.length - 1 && stickyOn) {
        const h = cases[i].offsetHeight;
        cov = clamp((top + h - cases[i + 1].getBoundingClientRect().top) / h);
      }
      cases[i].dataset.covered = cov > 0.55 ? '1' : '0';
      const c = still ? 0 : cov;
      put(cards[i], 'transform', c ? `scale(${(1 - c * 0.05).toFixed(4)})` : '');
      put(dims[i], 'opacity', c ? (c * 0.62).toFixed(3) : '');
    }
    cases.forEach((c, i) => c.classList.toggle('is-current', i === current));
    videos.refresh();

    if (path) {
      const r = path.getBoundingClientRect();
      const d = still ? 1 : clamp((vh * 0.72 - r.top) / (r.height * 0.92));
      path.style.setProperty('--draw', d.toFixed(4));
      pathItems.forEach((li, i) => li.classList.toggle('is-on', still || d >= stopAt[i]));
    }
    if (sheet) {
      const r = sheet.getBoundingClientRect();
      const t = still ? 0 : clamp((r.top - vh * 0.3) / (vh * 0.6));
      put(sheet, 'transform', t ? `perspective(1600px) rotateX(${(t * 9).toFixed(3)}deg) translateY(${(t * 70).toFixed(2)}px)` : '');
    }
    for (const s of steps) {
      if (s.classList.contains('is-on')) continue;
      if (still || s.getBoundingClientRect().top < vh * 0.72) s.classList.add('is-on');
    }
    if (contact) {
      const r = contact.getBoundingClientRect();
      const f = still ? 1 : clamp((vh - r.top) / (vh * 0.75));
      put(flood, 'transform', f < 1 ? `translate3d(${((1 - f) * 100).toFixed(3)}%,0,0) skewX(-14deg)` : '');
    }
  }
  const requestUpdate = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };

  // Keyboard focus inside a card that a later card is covering: bring that card back on top.
  const casesList = $('.cases');
  cases.forEach((c, i) => c.addEventListener('focusin', () => {
    const later = cases[i + 1];
    if (!stickyOn || !casesList || !later) return;
    const h = c.offsetHeight;
    if (later.getBoundingClientRect().top >= c.getBoundingClientRect().top + h - 2) return;
    const cs = getComputedStyle(c);
    const staticTop = casesList.getBoundingClientRect().top + scrollY + i * (h + (parseFloat(cs.marginBottom) || 0));
    window.scrollTo({ top: Math.max(0, staticTop - (parseFloat(cs.top) || 0)), behavior: 'instant' });
  }));

  /* ---------- the work clips ---------- */
  const videos = (() => {
    const vids = $$('.case video');
    const visible = new Set();
    const shown = v => v.offsetParent !== null;
    const caseOf = v => v.closest('.case');
    const stateOf = c => (c && c.dataset.vstate) || 'auto';

    function load(v) {
      if (v.dataset.loaded) return;
      v.dataset.loaded = '1';
      if (v.dataset.poster) v.poster = v.dataset.poster;
      $$('source', v).forEach(s => { if (s.dataset.src) s.src = s.dataset.src; });
      v.load();
    }
    function wants(v) {
      const c = caseOf(v), st = stateOf(c);
      if (!visible.has(v) || !shown(v) || (c && c.dataset.covered === '1')) return false;
      return st === 'playing' || (st === 'auto' && !calm());
    }
    function refresh() {
      vids.forEach(v => {
        if (wants(v)) {
          load(v);
          if (v.paused) { const p = v.play(); if (p && p.catch) p.catch(() => {}); }
        } else if (!v.paused) v.pause();
      });
      $$('[data-vid-toggle]').forEach(sync);
    }
    function sync(btn) {
      const c = btn.closest('.case');
      const vs = $$('video', c).filter(shown);
      const playing = vs.some(v => !v.paused) || stateOf(c) === 'playing' || (stateOf(c) === 'auto' && !calm());
      btn.classList.toggle('is-paused', !playing);
      const label = $('[data-vid-label]', btn);
      if (label) label.textContent = (playing ? 'לעצור את הסרטונים של ' : 'להפעיל את הסרטונים של ') + btn.dataset.name;
    }

    if ('IntersectionObserver' in window) {
      const near = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && shown(e.target)) load(e.target); }), { rootMargin: '700px 0px' });
      const vis = new IntersectionObserver(es => {
        es.forEach(e => { if (e.isIntersecting && e.intersectionRatio >= 0.3) visible.add(e.target); else visible.delete(e.target); });
        refresh();
      }, { threshold: [0, 0.3, 0.6] });
      vids.forEach(v => { near.observe(v); vis.observe(v); });
    } else vids.forEach(v => { load(v); visible.add(v); });

    // posters are light: fetch them once the page is idle, so frames are never black on a fast scroll
    const warm = () => vids.forEach(v => { if (shown(v) && !v.poster && v.dataset.poster) v.poster = v.dataset.poster; });
    addEventListener('load', () => ('requestIdleCallback' in window ? requestIdleCallback(warm, { timeout: 2500 }) : setTimeout(warm, 1200)));

    $$('[data-vid-toggle]').forEach(btn => {
      const c = btn.closest('.case');
      btn.addEventListener('click', () => {
        const vs = $$('video', c).filter(shown);
        const playing = vs.some(v => !v.paused);
        c.dataset.vstate = playing ? 'paused' : 'playing';
        if (!playing) vs.forEach(v => { load(v); visible.add(v); });
        refresh();
      });
    });
    vids.forEach(v => ['play', 'pause'].forEach(t => v.addEventListener(t, () => { const b = $('[data-vid-toggle]', caseOf(v)); if (b) sync(b); })));
    return { refresh, resetManual: () => cases.forEach(c => { if (c.dataset.vstate === 'playing') c.dataset.vstate = 'auto'; }) };
  })();

  /* ---------- the footer repeats the opening: the name lands on the slash once more ---------- */
  const footMark = $('.foot-mark');
  if (footMark && !calm() && 'IntersectionObserver' in window && typeof footMark.animate === 'function') {
    footMark.classList.add('pre');
    const fio = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      fio.disconnect();
      const nm = $('.foot-name', footMark), sl = $('.brand-slash', footMark);
      footMark.classList.remove('pre');
      if (calm()) return;
      const dist = nm.getBoundingClientRect().right + 48;
      const D = clamp(800 + dist * 0.3, 1000, 1350);
      const { frames, impact } = flight(dist, D);
      nm.animate(frames, { duration: D, easing: 'linear', fill: 'backwards' });
      const T = impact + 600, at = ms => clamp(ms / T);
      const k = (x, s) => `translateX(${x}px) skewX(${s}deg)`;
      sl.animate([
        { offset: 0, transform: k(0, -14) },
        { offset: at(impact), transform: k(0, -14), easing: 'cubic-bezier(.2,.9,.3,1)' },
        { offset: at(impact + 70), transform: k(6, -24) },
        { offset: at(impact + 210), transform: k(-1, -10) },
        { offset: at(impact + 360), transform: k(0, -15) },
        { offset: 1, transform: k(0, -14) }
      ], { duration: T });
      const sub = $('.foot-web', footMark);
      if (sub) sub.animate([{ opacity: 0, transform: 'translateY(.4em)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 460, delay: impact + 40, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
    }, { rootMargin: '0px 0px -18% 0px', threshold: 0.6 });
    fio.observe(footMark);
  }

  /* ---------- floating WhatsApp: only between the hero and the contact section ---------- */
  const waFloat = $('.wa-float');
  if (waFloat && 'IntersectionObserver' in window) {
    const inView = new Map();
    const sync = () => waFloat.classList.toggle('is-on', ![...inView.values()].some(Boolean));
    const watch = (el, threshold) => {
      if (!el) return;
      inView.set(el, true);
      new IntersectionObserver(([e]) => { inView.set(el, e.isIntersecting); sync(); }, { threshold }).observe(el);
    };
    watch($('.hero'), 0.2);
    watch($('#contact'), 0.04);
    watch($('.foot'), 0);
  } else if (waFloat) waFloat.classList.add('is-on');

  /* ---------- reveals ---------- */
  if ('IntersectionObserver' in window) {
    const gaps = [0, 100, 180, 240, 290];
    $$('[data-reveal="up"]').forEach(el => {
      const sibs = $$(':scope > [data-reveal]', el.parentElement);
      const at = sibs.indexOf(el);
      const k = sibs.filter(s => s.dataset.reveal === 'up').indexOf(el);
      const afterWipe = sibs.some((s, i) => i < at && s.dataset.reveal === 'wipe');
      el.style.setProperty('--d', ((afterWipe ? 300 : 0) + gaps[Math.min(k, gaps.length - 1)]) + 'ms');
    });
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });
    $$('[data-reveal]').forEach(el => io.observe(el));
  } else $$('[data-reveal]').forEach(el => el.classList.add('is-in'));

  /* ---------- nav: brand after the hero, current section ---------- */
  const heroTitle = $('.hero-title');
  if (nav && heroTitle && 'IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => nav.classList.toggle('show-brand', !e.isIntersecting), { rootMargin: '-70px 0px 0px 0px' }).observe(heroTitle);
    const links = $$('.nav-links a');
    const sio = new IntersectionObserver(es => es.forEach(e => {
      links.forEach(a => { if (a.getAttribute('href') === '#' + e.target.id) a.classList.toggle('is-active', e.isIntersecting); });
    }), { rootMargin: '-45% 0px -50% 0px' });
    links.map(a => $(a.getAttribute('href'))).filter(Boolean).forEach(s => sio.observe(s));
  } else if (nav) nav.classList.add('show-brand');

  /* ---------- mobile menu ---------- */
  const menu = $('#menu');
  const openBtn = $('[data-menu-open]');
  if (menu && openBtn && typeof menu.showModal === 'function') {
    let anim = null;
    const closeMenu = (instant) => {
      if (!menu.open) return;
      if (anim) anim.cancel();
      const done = () => { menu.close(); doc.style.overflow = ''; };
      if (instant || calm()) { done(); return; }
      anim = menu.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(100%)' }], { duration: 220, easing: 'cubic-bezier(.23,1,.32,1)' });
      anim.onfinish = done;
    };
    openBtn.addEventListener('click', () => {
      if (anim) anim.cancel();
      menu.showModal();
      doc.style.overflow = 'hidden';
      if (!calm()) anim = menu.animate([{ transform: 'translateX(100%)' }, { transform: 'translateX(0)' }], { duration: 440, easing: 'cubic-bezier(.16,1,.3,1)' });
    });
    $('[data-menu-close]', menu).addEventListener('click', () => closeMenu(false));
    menu.addEventListener('cancel', e => { e.preventDefault(); closeMenu(false); });
    $$('a', menu).forEach(a => a.addEventListener('click', () => closeMenu(true)));
    addEventListener('resize', () => { if (innerWidth > 900) closeMenu(true); });
  }

  /* ---------- motion control ---------- */
  const motionBtns = $$('[data-motion-toggle]');
  function syncMotion() {
    const s = isStill();
    motionBtns.forEach(b => {
      const l = $('.motion-label', b);
      if (l) l.textContent = s ? 'להפעיל אנימציות' : 'לעצור אנימציות';
    });
  }
  motionBtns.forEach(b => b.addEventListener('click', () => {
    const on = !isStill();
    doc.classList.toggle('still', on);
    try { localStorage.setItem('or-motion', on ? 'off' : 'on'); } catch (_) {}
    if (on) { finishIntro(); videos.resetManual(); }
    syncMotion();
    update();
  }));
  syncMotion();
  reduceMQ.addEventListener && reduceMQ.addEventListener('change', () => { if (reduceMQ.matches) finishIntro(); update(); });

  measure();
  update();
  addEventListener('scroll', requestUpdate, { passive: true });
  addEventListener('resize', () => { measure(); requestUpdate(); });
  addEventListener('load', () => { measure(); requestUpdate(); });
  addEventListener('pageshow', () => { measure(); requestUpdate(); });
})();

/* ---------- the form: composes a WhatsApp message to Ori; nothing is sent to or kept on this site ---------- */
(() => {
  'use strict';
  const form = document.getElementById('lead');
  if (!form) return;
  const PHONE = '972509911224';
  const PHONE_UNSET = /^9725?0+$/.test(PHONE);
  const submit = form.querySelector('button[type="submit"]');
  if (PHONE_UNSET) {
    document.addEventListener('click', e => {
      const a = e.target.closest && e.target.closest('a[href*="972509911224"]');
      if (a) e.preventDefault();
    });
  }
  const get = id => document.getElementById(id);
  const nameEl = get('f-name'), cityEl = get('f-city'), bizEl = get('f-biz'), aboutEl = get('f-about'), needEl = get('f-need'), consentEl = get('f-consent');
  const err = get('f-error'), ok = get('f-ok');
  submit.disabled = false;

  function describe(el, on) {
    const ids = new Set((el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
    if (on) ids.add('f-error'); else ids.delete('f-error');
    if (ids.size) el.setAttribute('aria-describedby', [...ids].join(' ')); else el.removeAttribute('aria-describedby');
  }
  function mark(el, bad) {
    if (bad) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
    describe(el, bad);
  }
  const read = () => ({ name: nameEl.value.trim(), need: needEl.value.trim(), consent: consentEl.checked });
  function missingOf(s) {
    const m = [];
    if (!s.name) m.push('למלא שם');
    if (!s.need) m.push('לכתוב מה צריך באתר');
    if (!s.consent) m.push('לסמן את האישור');
    return m;
  }
  const sentence = m => 'כדי לשלוח, צריך ' + (m.length > 1 ? m.slice(0, -1).join(', ') + ' ו' + m[m.length - 1] : m[0]) + '.';

  form.addEventListener('submit', e => {
    e.preventDefault();
    const s = read();
    const missing = missingOf(s);
    mark(nameEl, !s.name);
    mark(needEl, !s.need);
    mark(consentEl, !s.consent);
    if (missing.length) {
      err.textContent = sentence(missing);
      ok.hidden = true;
      (!s.name ? nameEl : !s.need ? needEl : consentEl).focus();
      return;
    }
    if (PHONE_UNSET) {
      err.textContent = 'הטופס עוד לא מחובר למספר טלפון, אז ההודעה לא נשלחה.';
      ok.hidden = true;
      return;
    }
    err.textContent = '';
    const lines = ['היי אורי, הגעתי מהאתר שלך.', 'שם: ' + s.name];
    const city = cityEl.value.trim(), biz = bizEl.value.trim(), about = aboutEl.value.trim();
    if (city) lines.push('מיקום: ' + city);
    if (biz) lines.push('העסק: ' + biz);
    if (about) lines.push('על העסק: ' + about);
    lines.push('מה צריך: ' + s.need);
    const url = 'https://wa.me/' + PHONE + '?text=' + encodeURIComponent(lines.join('\n'));
    const w = window.open(url, '_blank');
    if (w) { try { w.opener = null; } catch (_) {} } else location.href = url;
    ok.hidden = false;
  });

  function recheck(e) {
    if (!err.textContent) return;
    const s = read(), m = missingOf(s);
    if (s.name) mark(nameEl, false);
    if (s.need) mark(needEl, false);
    if (s.consent) mark(consentEl, false);
    if (!m.length) err.textContent = '';
    else if (e.type === 'change' && err.textContent !== sentence(m)) err.textContent = sentence(m);
  }
  form.addEventListener('input', recheck);
  form.addEventListener('change', recheck);
})();
