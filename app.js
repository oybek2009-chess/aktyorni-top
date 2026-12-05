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

  const GLOBE = `<svg class="globe" viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="50" cy="50" r="44"/><ellipse cx="50" cy="50" rx="20" ry="44"/><path d="M6 50h88M12 28h76M12 72h76M50 6v88"/></g></svg>`;
  function banner(cat, small) {
    const [title, sub] = t('ban_' + cat);
    return `<section class="banner b-${cat}${small ? ' small' : ''}">
      ${cat === 'int' ? GLOBE : ''}
      <div class="b-text">${cat === 'hw' ? '<div class="stars">★ ★ ★ ★ ★</div>' : ''}<h1>${title}</h1>${small ? '' : `<p>${sub}</p>`}</div>
    </section>`;
  }

  // ---------- bosh sahifa ----------
  function home() {
    setNav('home');
    setTheme('home');
    const total = DATA.hollywood.length + DATA.uz.length + DATA.international.length;
    app.innerHTML = `
      <section class="hero">
        <h1>Aktyorni top! 🎬</h1>
        <p class="sub">${t('hero', { n: ROUND })}</p>
      </section>
      <h2>${t('quizH')}</h2>
      <div class="cats">
        ${Object.entries(CATS).map(([k, c]) => `
          <a class="card cat cat-${k}" href="#/quiz/${k}">
            <div class="ico">${c.icon}</div>
            <b>${c.title}</b>
            <span>${c.text} · ${t('count', { n: pool(k).length })}</span>
            ${best.get(k) ? `<div class="best">${t('record')}: ${best.get(k)}/${rounds(k)}</div>` : ''}
          </a>`).join('')}
      </div>
      <h2>${t('listH')}</h2>
      <div class="cats">
        <a class="card cat" href="#/list/hw"><div class="ico">📚</div><b>${t('encyc')}</b>
          <span>${t('encycSub', { n: total })}</span></a>
      </div>`;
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
        <div class="quiz-head"><span>${CATS[quiz.cat].icon} ${CATS[quiz.cat].title}</span><span>${qHead()}</span></div>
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
        <div>${CATS[cat].icon} ${CATS[cat].title}</div>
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
      <div class="tabs">${['hw', 'uz', 'int'].map((k) => `<a class="tab ${k === cat ? 'active' : ''}" href="#/list/${k}">${CATS[k].icon} ${CATS[k].title}</a>`).join('')}</div>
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

  // ---------- marshrutlash ----------
  function route() {
    const [, page, arg] = (location.hash || '#/').split('/');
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
  route();
})();
