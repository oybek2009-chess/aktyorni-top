(() => {
  'use strict';

  const DATA = window.ACTOR_DATA || { hollywood: [], international: [], uz: [] };
  const { t } = window.I18N;
  const CATS = {
    hw:  { key: 'hollywood',     icon: '🎥', get title() { return t('cat_hw')[0]; },  get text() { return t('cat_hw')[1]; } },
    uz:  { key: 'uz',            icon: '🎭', get title() { return t('cat_uz')[0]; },  get text() { return t('cat_uz')[1]; } },
    int: { key: 'international', icon: '🌍', get title() { return t('cat_int')[0]; }, get text() { return t('cat_int')[1]; } },
    mix: { key: null,            icon: '🎲', get title() { return t('cat_mix')[0]; }, get text() { return t('cat_mix')[1]; } },
  };
  // Wikidata tavsifi, tug'ilgan joy va fuqarolik faqat o'zbekcha bor — boshqa tillarda ko'rsatilmaydi
  const isUz = () => window.I18N.lang === 'uz';
  const ROUND = 10;
  const rounds = (cat) => Math.min(ROUND, pool(cat).length);  // bo'limda aktyor kam bo'lsa savollar ham kamroq
  const app = document.getElementById('app');
  const byId = new Map();
  for (const c of ['hw', 'uz', 'int']) for (const a of DATA[CATS[c].key]) byId.set(a.id, a);

  // ---------- yordamchilar ----------
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pool = (cat) => cat === 'mix' ? [...DATA.hollywood, ...DATA.uz, ...DATA.international] : DATA[CATS[cat].key];
  const catOf = (a) => a.cat === 'hw' ? 'hw' : a.cat === 'uz' ? 'uz' : 'int';
  function parseDate(s) { const [y, m, d] = s.split('-').map(Number); return { y, m, d }; }
  function fmtDate(s, yearOnly) {
    const { y, m, d } = parseDate(s);
    return window.I18N.date(y, m, d, yearOnly);
  }
  function yearsBetween(a, b) {
    let n = b.y - a.y;
    if (b.m < a.m || (b.m === a.m && b.d < a.d)) n--;
    return n;
  }
  function today() { const t = new Date(); return { y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate() }; }
  function femaleWord(a) { return a.g === 'f' ? t('actress') : t('actor'); }

  function facts(a) {
    const rows = [];
    const place = isUz() && a.place ? esc(a.place) : '';
    if (a.born) {
      const b = parseDate(a.born);
      const end = a.died ? parseDate(a.died) : today();
      const age = yearsBetween(b, end);
      rows.push([t('born'), fmtDate(a.born, a.bornY) + (place ? `, ${place}` : '')]);
      if (a.died) rows.push([t('died'), t('diedV', { d: fmtDate(a.died), n: age })]);
      else rows.push([t('age'), t('ageV', { n: age })]);
    } else if (place) rows.push([t('birthplace'), place]);
    if (a.h) rows.push([t('height'), t('heightV', { n: a.h })]);
    if (a.country && isUz()) rows.push([t('citizen'), esc(a.country)]);
    if (a.start) {
      const endY = a.died ? parseDate(a.died).y : today().y;
      const len = endY - a.start;
      rows.push([t('career'), a.died ? t('span', { a: a.start, b: endY, n: len }) : t('since', { y: a.start, n: len })]);
    }
    if (a.films) rows.push([t('films'), t('filmsV', { n: a.films })]);
    if (a.awards) rows.push([t('awards'), t('awardsV', { n: a.awards })]);
    return rows;
  }

  function infoHtml(a, withLink) {
    const rows = facts(a).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
    const top = a.top?.length ? `<dt>${t('famous')}</dt><dd><div class="tags">${a.top.map((f) => `<span class="tag">${esc(f.t)}${f.y ? ` (${f.y})` : ''}</span>`).join('')}</div></dd>` : '';
    const aw = a.awardNames?.length ? `<dt>${t('awardsSome')}</dt><dd><div class="tags">${a.awardNames.map((n) => `<span class="tag">${esc(n)}</span>`).join('')}</div></dd>` : '';
    return `
      <h3>${esc(a.name)}</h3>
      <p class="desc">${femaleWord(a)}${a.desc && isUz() ? ` · ${esc(a.desc)}` : ''}</p>
      <dl class="facts">${rows}${top}${aw}</dl>
      ${withLink ? `<div class="row" style="justify-content:flex-start"><a href="#/actor/${a.id}">${t('details')}</a></div>` : ''}`;
  }

  const best = {
    get: (cat) => Number(localStorage.getItem('best-' + cat) || 0),
    set: (cat, v) => { if (v > best.get(cat)) localStorage.setItem('best-' + cat, String(v)); },
  };

  function setNav(name) {
    document.querySelectorAll('[data-nav]').forEach((el) => el.classList.toggle('active', el.dataset.nav === name));
  }

  // Har bir bo'limning o'z uslubi: hw — Hollywood, uz — milliy, int — xalqaro
  function setTheme(t) { document.body.dataset.theme = t; }

  // Bo'lim sarlavhasi: jurnal uslubidagi katta yozuv
  function banner(cat, small) {
    const [title, sub] = t('ban_' + cat);
    return `<section class="banner b-${cat}${small ? ' small' : ''}">
      ${small ? '' : `<p class="caps">${t('section')}</p>`}
      <h1>${title}</h1>${small ? '' : `<p class="b-sub">${sub}</p>`}
    </section>`;
  }

  const lines = (s) => s.split('|').map(esc).join('<br>');
  const total = () => DATA.hollywood.length + DATA.uz.length + DATA.international.length;
  const ARROW = '<span class="arr" aria-hidden="true">→</span>';
  // Bosh sahifa suratlari: fonda kino yozuvi bilan chiroyli ko'rinadiganlar
  const HERO_IDS = ['Q38111', 'Q35332', 'Q37079', 'Q40096'];
  const MIX_IDS = ['Q4726987', 'Q1092624', 'Q12823918'];
  const pickFrom = (ids, fallback) => {
    const have = ids.map((id) => byId.get(id)).filter(Boolean);
    return have.length ? have[Math.floor(Math.random() * have.length)] : fallback;
  };
  const ICONS = {
    people: '<svg viewBox="0 0 32 32"><circle cx="12" cy="11" r="4.5"/><path d="M4 26c0-4.4 3.6-8 8-8s8 3.6 8 8"/><circle cx="23" cy="12" r="3.5"/><path d="M21 18.4c.6-.2 1.3-.4 2-.4 3.3 0 6 2.7 6 6"/></svg>',
    globe: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="11"/><path d="M5 16h22M16 5c3 3.2 4.6 6.9 4.6 11S19 24 16 27c-3-3.2-4.6-6.9-4.6-11S13 8.2 16 5z"/></svg>',
    book: '<svg viewBox="0 0 32 32"><path d="M6 6h8a3 3 0 0 1 3 3v17a3 3 0 0 0-3-3H6zM26 6h-6a3 3 0 0 0-3 3v17a3 3 0 0 1 3-3h6z"/></svg>',
    trophy: '<svg viewBox="0 0 32 32"><path d="M10 5h12v6a6 6 0 0 1-12 0zM10 8H5v2a5 5 0 0 0 5 5M22 8h5v2a5 5 0 0 1-5 5M16 17v5M11 27h10M13 22h6v5h-6z"/></svg>',
  };

  // ---------- bosh sahifa muqovasi (16:9, kino uslubida) ----------
  const BOT_URL = 'https://t.me/Aktyorni_top_bot';
  const SITE_URL = 'https://oybek2009-chess.github.io/aktyorni-top/';
  const SVG = {
    silhouette: `<svg class="cv-sil" viewBox="0 0 300 330" aria-hidden="true">
      <defs>
        <linearGradient id="silQ" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2c2ff"/><stop offset="1" stop-color="#8b2cff"/></linearGradient>
        <linearGradient id="silRim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b57cff"/><stop offset=".6" stop-color="#6a1fd1" stop-opacity=".6"/><stop offset="1" stop-color="#6a1fd1" stop-opacity="0"/></linearGradient>
      </defs>
      <g fill="#07040d" stroke="url(#silRim)" stroke-width="2">
        <path d="M112 200v26c-52 10-84 38-98 104h272c-14-66-46-94-98-104v-26z"/>
        <ellipse cx="150" cy="150" rx="52" ry="62"/>
        <path d="M86 116c4-60 26-82 64-84 38 2 60 24 64 84-42-10-86-10-128 0z"/>
        <path d="M30 122c40-22 200-22 240 0-30 18-210 18-240 0z"/>
      </g>
      <path d="M88 108c42-9 82-9 124 0" stroke="#2a1450" stroke-width="7" fill="none"/>
      <text x="150" y="188" text-anchor="middle" font-family="Poppins, sans-serif" font-weight="800" font-size="82" fill="url(#silQ)">?</text>
    </svg>`,
    clapper: `<svg class="cv-clap" viewBox="0 0 220 170" aria-hidden="true">
      <defs>
        <pattern id="clapStripe" width="36" height="36" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="36" height="36" fill="#f4f1fa"/><rect width="18" height="36" fill="#141019"/></pattern>
      </defs>
      <rect x="10" y="60" width="200" height="104" rx="8" fill="#121018" stroke="#3a2c5c" stroke-width="2"/>
      <rect x="10" y="40" width="200" height="22" rx="3" fill="url(#clapStripe)"/>
      <g transform="rotate(-13 14 40)"><rect x="10" y="14" width="200" height="22" rx="3" fill="url(#clapStripe)"/></g>
      <circle cx="22" cy="51" r="4.5" fill="#c9c3d6"/><circle cx="22" cy="30" r="4.5" fill="#c9c3d6"/>
      <path d="M98 88l34 22-34 22z" fill="#b57cff"/>
    </svg>`,
    reel: `<svg class="cv-reel" viewBox="0 0 200 200" aria-hidden="true">
      <defs><linearGradient id="reelG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1eef7"/><stop offset=".5" stop-color="#8f86a3"/><stop offset="1" stop-color="#dcd6e8"/></linearGradient></defs>
      <circle cx="100" cy="100" r="94" fill="url(#reelG)"/>
      <circle cx="100" cy="100" r="80" fill="none" stroke="#5b5270" stroke-width="3"/>
      <g fill="#0d0a14">${[0, 72, 144, 216, 288].map((d) => `<circle cx="${100 + 48 * Math.cos((d - 90) * Math.PI / 180)}" cy="${100 + 48 * Math.sin((d - 90) * Math.PI / 180)}" r="22"/>`).join('')}</g>
      <circle cx="100" cy="100" r="14" fill="#5b5270"/><circle cx="100" cy="100" r="6" fill="#0d0a14"/>
    </svg>`,
    popcorn: `<svg class="cv-pop" viewBox="0 0 200 220" aria-hidden="true">
      <defs>
        <clipPath id="bucket"><path d="M28 92h144l-20 124H48z"/></clipPath>
        <radialGradient id="kern" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fffaf0"/><stop offset=".6" stop-color="#f3dfb6"/><stop offset="1" stop-color="#d7b57a"/></radialGradient>
      </defs>
      <g fill="url(#kern)">${[[40, 80, 17], [62, 64, 19], [88, 56, 20], [114, 58, 19], [140, 66, 18], [162, 82, 16], [52, 90, 15], [78, 80, 18], [104, 76, 19], [130, 82, 17], [152, 94, 14], [96, 38, 16], [70, 44, 14], [124, 42, 15]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>
      <g clip-path="url(#bucket)">
        <rect x="0" y="90" width="200" height="130" fill="#f7f3ef"/>
        ${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${22 + i * 32}" y="90" width="16" height="130" fill="#d7263d"/>`).join('')}
        <rect x="0" y="90" width="200" height="130" fill="url(#kern)" opacity=".08"/>
      </g>
      <path d="M24 88h152l-3 12H27z" fill="#e9e4ef"/>
    </svg>`,
    crown: `<svg class="cv-crown" viewBox="0 0 120 80" aria-hidden="true">
      <defs><linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a3"/><stop offset=".5" stop-color="#e0a92e"/><stop offset="1" stop-color="#9c6a12"/></linearGradient></defs>
      <path d="M10 66 4 22l28 20L60 8l28 34 28-20-6 44z" fill="url(#gold)"/>
      <rect x="10" y="62" width="100" height="12" rx="3" fill="url(#gold)"/>
      <circle cx="4" cy="20" r="5" fill="#ffe9a3"/><circle cx="60" cy="7" r="6" fill="#ffe9a3"/><circle cx="116" cy="20" r="5" fill="#ffe9a3"/>
      <path d="M60 40l7 9-7 9-7-9z" fill="#8b2cff"/>
    </svg>`,
    strip: `<svg class="cv-strip" viewBox="0 0 1600 300" preserveAspectRatio="none" aria-hidden="true">
      <path d="M-40 210C260 110 560 300 860 200S1380 110 1640 220" fill="none" stroke="#1a0f2e" stroke-width="78"/>
      <path d="M-40 210C260 110 560 300 860 200S1380 110 1640 220" fill="none" stroke="#3b1d6e" stroke-width="78" stroke-opacity=".55"/>
      <path d="M-40 184C260 84 560 274 860 174S1380 84 1640 194" fill="none" stroke="#b57cff" stroke-opacity=".55" stroke-width="10" stroke-dasharray="12 16"/>
      <path d="M-40 236C260 136 560 326 860 226S1380 136 1640 246" fill="none" stroke="#b57cff" stroke-opacity=".55" stroke-width="10" stroke-dasharray="12 16"/>
    </svg>`,
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>',
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>',
    trophy: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 14v3M8.5 20.5h7M10 17h4v3.5h-4z"/></svg>',
    plane: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 4 3 11.2l6.2 2.3L18 7l-6.9 7.6.3 5.4 3-3.6 3.8 2.8z"/></svg>',
  };

  // Muqovadagi polaroidlar uchun: eng mashhur aktyorlar va aktrisalar (aralash)
  function coverStars() {
    const top = DATA.hollywood.filter((a) => a.img).sort((a, b) => b.sl - a.sl).slice(0, 30);
    const m = shuffle(top.filter((a) => a.g !== 'f')).slice(0, 4);
    const f = shuffle(top.filter((a) => a.g === 'f')).slice(0, 4);
    const out = [];
    for (let i = 0; i < 4; i++) { if (m[i]) out.push(m[i]); if (f[i]) out.push(f[i]); }
    return out;
  }

  function cover() {
    const stars = coverStars();
    const pol = (a, i) => `<figure class="pol p${i + 1}"><img src="${esc(a.img)}" alt="" referrerpolicy="no-referrer"></figure>`;
    const sparks = Array.from({ length: 26 }, () =>
      `<i style="left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 100).toFixed(1)}%;animation-delay:${(Math.random() * 5).toFixed(2)}s;--s:${(0.5 + Math.random()).toFixed(2)}"></i>`).join('');
    const inTg = !!TG;
    const share = `https://t.me/share/url?url=${encodeURIComponent(BOT_URL)}&text=${encodeURIComponent(t('cvSub'))}`;
    const lastHref = inTg ? share : BOT_URL;
    return `
      <section class="cover" aria-label="Aktyorni top">
        <div class="cv-glow" aria-hidden="true"></div>
        <div class="cv-sparks" aria-hidden="true">${sparks}</div>
        ${SVG.strip}
        <div class="cv-pols" aria-hidden="true">${stars.map(pol).join('')}</div>
        ${SVG.silhouette}
        <span class="cv-q q1" aria-hidden="true">?</span><span class="cv-q q2" aria-hidden="true">?</span><span class="cv-q q3" aria-hidden="true">?</span>
        ${SVG.clapper}
        ${SVG.reel}
        ${SVG.popcorn}
        <h1 class="cv-logo">
          ${SVG.crown}
          <span class="l1" data-t="AKTYÖRNI">AKTYÖRNI</span>
          <span class="l2"><span data-t="T">T</span><a class="o" href="#/quiz/mix" aria-label="${esc(t('start'))}">${SVG.play}</a><span data-t="P">P</span></span>
        </h1>
        <p class="cv-sub">${esc(t('cvSub'))}</p>
        <nav class="cv-cards">
          <a class="cv-card" href="#/quiz/hw">${SVG.search}<span>${esc(t('c1'))}</span></a>
          <a class="cv-card" href="#/list/hw">${SVG.star}<span>${esc(t('c2'))}</span></a>
          <a class="cv-card" href="#/quiz/mix">${SVG.trophy}<span>${esc(t('c3'))}</span></a>
          <a class="cv-card cv-bot" href="${esc(lastHref)}" target="_blank" rel="noopener">${SVG.plane}<span>${esc(inTg ? t('c4tg') : t('c4'))}</span><b aria-hidden="true">›</b></a>
        </nav>
      </section>`;
  }

  // Telegram ichida "ulashish" havolasini Telegram'ning o'zi ochadi
  app.addEventListener('click', (e) => {
    const a = e.target.closest('.cv-bot');
    if (a && TG && TG.openTelegramLink) { e.preventDefault(); TG.openTelegramLink(a.href); }
  });
  // Pastki qismdagi aloqa havolalari: Telegram ichida t.me ni Telegram, boshqalarini tashqi brauzer ochadi
  document.querySelector('.foot-links')?.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a || !TG) return;
    if (a.href.startsWith('https://t.me/') && TG.openTelegramLink) { e.preventDefault(); TG.openTelegramLink(a.href); }
  });

  // ---------- bosh sahifa ----------
  function home() {
    setNav('home');
    setTheme('home');
    const mix = pickFrom(MIX_IDS, DATA.uz[0]);
    const all = [...DATA.hollywood, ...DATA.uz, ...DATA.international];
    const famous = shuffle(all.slice().sort((a, b) => b.sl - a.sl).slice(0, 24)).slice(0, 8);
    const topOf = (k) => DATA[CATS[k].key].slice().sort((a, b) => b.sl - a.sl)[0];
    app.innerHTML = `
      ${cover()}

      <section class="h-cats">
        ${['hw', 'uz', 'int'].map((k) => {
          const top = topOf(k);
          return `<a class="h-cat" href="#/quiz/${k}">
            ${top ? `<img src="${esc(top.img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}
            <div>
              <h3>${CATS[k].title}</h3>
              <p>${CATS[k].text}</p>
              <span class="more">${t('play')} ${ARROW}</span>
              ${best.get(k) ? `<span class="best">${t('record')} ${best.get(k)}/${rounds(k)}</span>` : ''}
            </div>
          </a>`;
        }).join('')}
      </section>

      <section class="h-mix">
        <div class="h-mix-text">
          <p class="caps">${t('mixLabel')}</p>
          <h2>${lines(t('mixTitle'))}</h2>
          <p>${esc(t('mixText'))}</p>
          <a class="btn" href="#/quiz/mix">${t('start')}</a>
          ${best.get('mix') ? `<p class="best caps">${t('record')} ${best.get('mix')}/${rounds('mix')}</p>` : ''}
        </div>
        ${mix ? `<img src="${esc(mix.img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}
      </section>

      <section class="h-best">
        <div class="h-best-head"><h2>${t('bestH')}</h2><a class="link" href="#/list/hw">${t('viewAll')}</a></div>
        <div class="h-grid">
          ${famous.map((a) => `
            <a class="h-card" href="#/actor/${a.id}">
              <div class="pic"><img src="${esc(a.img)}" alt="${esc(a.name)}" loading="lazy" referrerpolicy="no-referrer"></div>
              <b>${esc(a.name)}</b><small>${CATS[catOf(a)].title}</small>
            </a>`).join('')}
        </div>
      </section>`;
  }

  // ---------- viktorina ----------
  let quiz = null;
  const decks = {};

  function nextFromDeck(cat) {
    if (!decks[cat] || !decks[cat].length) decks[cat] = shuffle(pool(cat));
    return decks[cat].pop();
  }

  function startQuiz(cat) {
    setNav('home');
    if (pool(cat).length < 4) { app.innerHTML = `<p>${t('notEnough')}</p>`; return; }
    quiz = { cat, n: 0, score: 0, total: rounds(cat) };
    // bitta o'yinda aktyor takrorlanmasligi uchun to'plam yetarli bo'lmasa yangidan aralashtiramiz
    if (!decks[cat] || decks[cat].length < quiz.total) decks[cat] = shuffle(pool(cat));
    nextQuestion();
  }

  function makeOptions(a) {
    const same = pool(catOf(a)).filter((x) => x.g === a.g && x.id !== a.id && x.name !== a.name);
    // mashhurlik darajasi yaqinroq bo'lganlarni ko'proq tanlaymiz
    const near = shuffle(same.slice().sort((x, y) => Math.abs(x.sl - a.sl) - Math.abs(y.sl - a.sl)).slice(0, 25));
    const picks = [];
    for (const x of near) { if (picks.length === 3) break; if (!picks.some((p) => p.name === x.name)) picks.push(x); }
    // bo'limda shu jinsdagilar kam bo'lsa, o'sha bo'limdan boshqalari bilan to'ldiramiz
    for (const x of shuffle(pool(catOf(a)))) {
      if (picks.length === 3) break;
      if (x.id !== a.id && !picks.some((p) => p.id === x.id || p.name === x.name)) picks.push(x);
    }
    return shuffle([a, ...picks]);
  }

  const qHead = () => t('qHead', { n: quiz.n, t: quiz.total, s: quiz.score });

  function preload(a) { const img = new Image(); img.referrerPolicy = 'no-referrer'; img.src = a.img; return a; }

  function nextQuestion() {
    if (quiz.n >= quiz.total) return finishQuiz();
    const a = quiz.upcoming || nextFromDeck(quiz.cat);
    quiz.upcoming = quiz.n + 1 < quiz.total ? preload(nextFromDeck(quiz.cat)) : null;
    const opts = makeOptions(a);
    quiz.current = a;
    quiz.answered = false;
    quiz.n++;
    // Aralash o'yinda uslub har savolda aktyorning bo'limiga qarab almashadi
    const themeCat = quiz.cat === 'mix' ? catOf(a) : quiz.cat;
    setTheme(themeCat);
    app.innerHTML = `
      <div class="quiz">
        ${banner(quiz.cat === 'mix' ? themeCat : quiz.cat, true)}
        <div class="quiz-head"><span>${CATS[quiz.cat].title}</span><span>${qHead()}</span></div>
        <div class="bar"><i style="width:${((quiz.n - 1) / quiz.total) * 100}%"></i></div>
        <img class="photo" src="${esc(a.img)}" alt="${t('question')}" referrerpolicy="no-referrer">
        <p class="question">${t('question')}</p>
        <div class="options">${opts.map((o, i) => `<button class="opt" data-id="${o.id}"><span class="key">${i + 1}</span>${esc(o.name)}</button>`).join('')}</div>
        <div id="after"></div>
      </div>`;
    const img = app.querySelector('.photo');
    img.addEventListener('error', () => { quiz.n--; nextQuestion(); }, { once: true });
    app.querySelectorAll('.opt').forEach((b) => b.addEventListener('click', () => answer(b.dataset.id)));
  }

  // Klaviatura: 1–4 javob tanlaydi, Enter keyingi savolga o'tadi
  document.addEventListener('keydown', (e) => {
    if (!quiz || !app.querySelector('.quiz') || e.altKey || e.ctrlKey || e.metaKey) return;
    if (!quiz.answered && /^[1-4]$/.test(e.key)) {
      const btn = app.querySelectorAll('.opt')[Number(e.key) - 1];
      if (btn) btn.click();
    } else if (quiz.answered && e.key === 'Enter' && document.activeElement?.id !== 'next') {
      app.querySelector('#next')?.click();
    }
  });

  function answer(id) {
    if (quiz.answered) return;
    quiz.answered = true;
    const a = quiz.current;
    const right = id === a.id;
    if (right) quiz.score++;
    if (TG && TG.HapticFeedback) TG.HapticFeedback.notificationOccurred(right ? 'success' : 'error');
    app.querySelectorAll('.opt').forEach((b) => {
      b.disabled = true;
      if (b.dataset.id === a.id) b.classList.add('ok');
      else if (b.dataset.id === id) b.classList.add('bad');
    });
    app.querySelector('.quiz-head span:last-child').textContent = qHead();
    app.querySelector('.bar i').style.width = `${(quiz.n / quiz.total) * 100}%`;
    const after = app.querySelector('#after');
    after.innerHTML = `
      <div class="verdict ${right ? 'ok' : 'bad'}">${right ? t('right') : t('wrong', { name: esc(a.name) })}</div>
      <div class="card info">${infoHtml(a, true)}</div>
      <div class="row"><button class="btn" id="next">${quiz.n >= quiz.total ? t('result') : t('next')}</button></div>`;
    const next = after.querySelector('#next');
    next.addEventListener('click', nextQuestion);
    next.focus({ preventScroll: true });
    after.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function finishQuiz() {
    const { cat, score } = quiz;
    const wasBest = best.get(cat);
    best.set(cat, score);
    const ratio = score / quiz.total;
    const msg = t(score === quiz.total ? 'perfect' : ratio >= 0.7 ? 'good' : ratio >= 0.4 ? 'ok' : 'practice');
    app.innerHTML = `
      <div class="card result">
        <div>${CATS[cat].title}</div>
        <div class="big">${score}/${quiz.total}</div>
        <p>${msg}</p>
        ${score > wasBest ? `<p><b>${t('newRecord')}</b></p>` : `<p class="muted">${t('record')}: ${Math.max(wasBest, score)}/${quiz.total}</p>`}
        <div class="row">
          <button class="btn" id="again">${t('again')}</button>
          <a class="btn ghost" href="#/">${t('navHome')}</a>
        </div>
      </div>`;
    app.querySelector('#again').addEventListener('click', () => startQuiz(cat));
  }

  // ---------- ro'yxat ----------
  const listState = { q: '' };

  function list(cat) {
    setNav('list');
    if (!['hw', 'uz', 'int'].includes(cat)) cat = 'hw';
    setTheme(cat);
    const people = DATA[CATS[cat].key].slice().sort((a, b) => a.name.localeCompare(b.name));
    app.innerHTML = `
      ${banner(cat)}
      <div class="tabs">${['hw', 'uz', 'int'].map((k) => `<a class="tab ${k === cat ? 'active' : ''}" href="#/list/${k}">${CATS[k].title}</a>`).join('')}</div>
      <input class="search" type="search" placeholder="${t('search')}" value="${esc(listState.q)}">
      <p class="count"></p>
      <div class="grid"></div>`;
    const grid = app.querySelector('.grid');
    const count = app.querySelector('.count');
    const input = app.querySelector('.search');

    const render = () => {
      const q = listState.q.trim().toLowerCase();
      const shown = q ? people.filter((a) => a.name.toLowerCase().includes(q) || (a.alt || '').toLowerCase().includes(q)) : people;
      count.textContent = t('count', { n: shown.length });
      grid.innerHTML = shown.map((a) => `
        <a class="card person" href="#/actor/${a.id}">
          <img src="${esc(a.img)}" alt="${esc(a.name)}" loading="lazy" referrerpolicy="no-referrer">
          <div>${esc(a.name)}<small>${femaleWord(a)}${a.born ? ` · ${parseDate(a.born).y}` : ''}</small></div>
        </a>`).join('') || `<p class="muted">${t('nobody')}</p>`;
      grid.querySelectorAll('img').forEach((img) => img.addEventListener('error', () => {
        const ph = document.createElement('div');
        ph.className = 'ph';
        ph.textContent = (img.alt || '?').charAt(0);
        img.replaceWith(ph);
      }, { once: true }));
    };
    input.addEventListener('input', () => { listState.q = input.value; render(); });
    render();
  }

  // ---------- aktyor sahifasi ----------
  const SKIP = /^(примечания|ссылки|литература|источники|см\. также|references|external links|see also|notes|further reading|bibliography|izohlar|manbalar|havolalar|adabiyotlar|yana qarang|einzelnachweise|weblinks|literatur|notes et références|liens externes|voir aussi|références|referencias|enlaces externos|véase también|notas|kaynakça|dış bağlantılar|ayrıca bakınız|kaynaklar|дереккөздер|сілтемелер|шилтемелер|булактар|эзоҳҳо|сарчашмаҳо|пайвандҳо)$/i;
  const articleCache = new Map();
  const titleCache = new Map();

  // Tanlangan tildagi Vikipediya sarlavhasi: bazada uz/en/ru bor, qolganlarini inglizcha maqolaning til havolalaridan topamiz
  async function wikiTitle(a, lang) {
    if (a.wiki?.[lang]) return a.wiki[lang];
    const from = a.wiki?.en ? 'en' : a.wiki?.ru ? 'ru' : a.wiki?.uz ? 'uz' : null;
    if (!from) return null;
    const key = `${a.id}:${lang}`;
    if (!titleCache.has(key)) {
      const url = `https://${from}.wikipedia.org/w/api.php?action=query&prop=langlinks&lllang=${lang}&redirects=1&format=json&formatversion=2&origin=*&titles=${encodeURIComponent(a.wiki[from])}`;
      const json = await (await fetch(url)).json();
      titleCache.set(key, json.query?.pages?.[0]?.langlinks?.[0]?.title || null);
    }
    return titleCache.get(key);
  }

  function actorPage(id) {
    setNav('list');
    const a = byId.get(id);
    if (a) setTheme(catOf(a));
    if (!a) { app.innerHTML = `<p>${t('notFound')} <a href="#/list/hw">${t('backList')}</a></p>`; return; }
    const ui = window.I18N.lang;
    const hasAny = ['uz', 'en', 'ru'].some((l) => a.wiki?.[l]);
    // Interfeys tili birinchi, keyin bazadagi tillar
    const langs = hasAny ? [...new Set([ui, ...(a.cat === 'uz' ? ['uz', 'ru', 'en'] : ['uz', 'en', 'ru']).filter((l) => a.wiki?.[l])])] : [];
    let lang = langs[0];
    app.innerHTML = `
      <a class="back" href="#/list/${catOf(a)}">${t('back', { cat: CATS[catOf(a)].title })}</a>
      <div class="profile">
        <aside class="card side">
          <img src="${esc(a.img)}" alt="${esc(a.name)}" referrerpolicy="no-referrer" onerror="this.remove()">
          ${a.credit ? `<a class="credit" href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(a.credit.file.replace(/ /g, '_'))}" target="_blank" rel="noopener" title="Wikimedia Commons · cropped">📷 ${esc(a.credit.by)} · ${esc(a.credit.lic)} ✂</a>` : ''}
          <h1>${esc(a.name)}</h1>
          ${a.alt ? `<p class="alt">${esc(a.alt)}</p>` : '<p class="alt"></p>'}
          <dl class="facts">${facts(a).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
        </aside>
        <article class="card article">
          ${langs.length > 1 ? `<div class="langs">${langs.map((l) => `<button data-l="${l}">${window.I18N.native(l)}</button>`).join('')}</div>` : ''}
          <div class="summary">${infoSummary(a)}</div>
          <div id="wiki"></div>
        </article>
      </div>`;
    const load = (l) => {
      lang = l;
      app.querySelectorAll('.langs button').forEach((b) => b.classList.toggle('active', b.dataset.l === l));
      app.querySelector('#wiki').dataset.lang = l;
      loadArticle(a, l);
    };
    app.querySelectorAll('.langs button').forEach((b) => b.addEventListener('click', () => load(b.dataset.l)));
    window.scrollTo(0, 0);
    if (lang) load(lang);
    else app.querySelector('#wiki').innerHTML = `<p class="muted">${t('noArticle')}</p>`;
  }

  function infoSummary(a) {
    const parts = [];
    if (a.top?.length) parts.push(`<h3>${t('famous')}</h3><div class="tags">${a.top.map((f) => `<span class="tag">${esc(f.t)}${f.y ? ` (${f.y})` : ''}</span>`).join('')}</div>`);
    if (a.awardNames?.length) parts.push(`<h3>${t('awardsH')}</h3><div class="tags">${a.awardNames.map((n) => `<span class="tag">${esc(n)}</span>`).join('')}</div>`);
    return parts.join('');
  }

  async function loadArticle(a, lang) {
    const box = app.querySelector('#wiki');
    box.innerHTML = `<p class="loading">${t('loading')}</p>`;
    try {
      const title = await wikiTitle(a, lang);
      if (!app.contains(box) || box.dataset.lang !== lang) return;
      if (!title) { box.innerHTML = `<p class="muted">${t('noArticleLang')}</p>`; return; }
      const key = `${lang}:${title}`;
      let text = articleCache.get(key);
      if (text === undefined) {
        const url = `https://${lang}.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exsectionformat=wiki&redirects=1&format=json&formatversion=2&origin=*&titles=${encodeURIComponent(title)}`;
        const res = await fetch(url);
        const json = await res.json();
        text = json.query?.pages?.[0]?.extract || '';
        articleCache.set(key, text);
      }
      if (!app.contains(box) || box.dataset.lang !== lang) return;
      box.innerHTML = renderArticle(text) +
        `<p class="muted" style="font-size:.85rem">${t('source')}: <a href="https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title)}" target="_blank" rel="noopener">${t('wiki')} (${window.I18N.native(lang)})</a></p>`;
    } catch (e) {
      if (app.contains(box)) box.innerHTML = `<p class="muted">${t('loadFail')}</p>`;
    }
  }

  function renderArticle(text) {
    if (!text.trim()) return `<p class="muted">${t('empty')}</p>`;
    const out = [];
    let skipLevel = 0;
    for (const raw of text.split('\n')) {
      const line = raw.trim();
      if (!line) continue;
      const h = line.match(/^(={2,6})\s*(.*?)\s*\1$/);
      if (h) {
        const level = h[1].length;
        if (skipLevel && level > skipLevel) continue;
        skipLevel = SKIP.test(h[2]) ? level : 0;
        if (!skipLevel) out.push(level === 2 ? `<h2>${esc(h[2])}</h2>` : `<h3>${esc(h[2])}</h3>`);
        continue;
      }
      if (!skipLevel) out.push(`<p>${esc(line)}</p>`);
    }
    // bo'sh sarlavhalarni olib tashlash
    const lvl = (s) => (s.startsWith('<h2') ? 2 : s.startsWith('<h3') ? 3 : 0);
    const kept = [];
    for (let i = out.length - 1; i >= 0; i--) {
      const L = lvl(out[i]);
      const next = kept[0];
      if (L && (!next || (lvl(next) && lvl(next) <= L))) continue;
      kept.unshift(out[i]);
    }
    return kept.join('');
  }

  // ---------- Telegram Mini App ----------
  const TG = window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initData ? window.Telegram.WebApp : null;
  if (TG) {
    document.documentElement.classList.add('in-tg');
    TG.ready();
    TG.expand();
    try { TG.setHeaderColor('#080610'); TG.setBackgroundColor('#080610'); } catch (e) {}
    if (TG.disableVerticalSwipes) TG.disableVerticalSwipes();
    // orqaga: aktyor sahifasidan ro'yxatga, qolganidan bosh sahifaga
    TG.BackButton.onClick(() => {
      if (location.hash.startsWith('#/actor/') && history.length > 1) history.back();
      else location.hash = '#/';
    });
  }

  // ---------- marshrutlash ----------
  function route() {
    const [, page, arg] = (location.hash || '#/').split('/');
    app.className = ['quiz', 'list', 'actor'].includes(page) ? 'page' : 'home';
    if (TG) { if (app.className === 'page') TG.BackButton.show(); else TG.BackButton.hide(); }
    window.scrollTo(0, 0);
    if (page === 'quiz' && CATS[arg]) startQuiz(arg);
    else if (page === 'list') list(arg);
    else if (page === 'actor' && arg) actorPage(arg);
    else home();
  }
  window.addEventListener('hashchange', route);

  // ---------- til tanlash ----------
  const langSel = document.getElementById('lang');
  function applyStatic() {
    document.documentElement.lang = window.I18N.lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-cat]').forEach((el) => { el.textContent = CATS[el.dataset.i18nCat].title; });
    document.getElementById('announce').textContent = t('announce', { n: total() });
    langSel.setAttribute('aria-label', t('lang'));
  }
  langSel.innerHTML = window.I18N.codes.map((c) => `<option value="${c}">${window.I18N.native(c)}</option>`).join('');
  langSel.value = window.I18N.lang;
  langSel.addEventListener('change', () => {
    window.I18N.set(langSel.value);
    applyStatic();
    // o'yin davomida savol qayta boshlanmasin: yangi til keyingi savoldan ko'rinadi
    if (!app.querySelector('.quiz')) route();
  });
  applyStatic();

  // ---------- telefonga o'rnatish ----------
  const installBtn = document.getElementById('install');
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; installBtn.hidden = false; });
  window.addEventListener('appinstalled', () => { installBtn.hidden = true; deferredPrompt = null; });
  if (isIOS && !standalone && !TG) installBtn.hidden = false;
  installBtn.addEventListener('click', async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      deferredPrompt = null;
      installBtn.hidden = true;
    } else {
      alert(t('iosHint'));
    }
  });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  route();
})();
