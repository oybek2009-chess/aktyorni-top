(() => {
  'use strict';

  const DATA = window.ACTOR_DATA || { hollywood: [], international: [], uz: [] };
  const CATS = {
    hw:  { key: 'hollywood',     title: 'Hollywood',         icon: '🎥', text: 'Amerika kinosi yulduzlari' },
    uz:  { key: 'uz',            title: "O'zbek aktyorlari", icon: '🎭', text: "O'zimizning sevimli aktyorlar" },
    int: { key: 'international', title: 'Xalqaro',           icon: '🌍', text: 'Dunyoning turli mamlakatlaridan' },
    mix: { key: null,            title: 'Aralash',           icon: '🎲', text: 'Hammasi bitta viktorinada' },
  };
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
  const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];

  function parseDate(s) { const [y, m, d] = s.split('-').map(Number); return { y, m, d }; }
  function fmtDate(s, yearOnly) {
    const { y, m, d } = parseDate(s);
    return yearOnly ? `${y}-yil` : `${y}-yil ${d}-${MONTHS[m - 1]}`;
  }
  function yearsBetween(a, b) {
    let n = b.y - a.y;
    if (b.m < a.m || (b.m === a.m && b.d < a.d)) n--;
    return n;
  }
  function today() { const t = new Date(); return { y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate() }; }
  function femaleWord(a) { return a.g === 'f' ? 'Aktrisa' : 'Aktyor'; }

  function facts(a) {
    const rows = [];
    if (a.born) {
      const b = parseDate(a.born);
      const end = a.died ? parseDate(a.died) : today();
      const age = yearsBetween(b, end);
      rows.push(['Tug\'ilgan', fmtDate(a.born, a.bornY) + (a.place ? `, ${esc(a.place)}` : '')]);
      if (a.died) rows.push(['Vafot etgan', `${fmtDate(a.died)} (${age} yoshda)`]);
      else rows.push(['Yoshi', `${age} yosh`]);
    } else if (a.place) rows.push(['Tug\'ilgan joyi', esc(a.place)]);
    if (a.h) rows.push(["Bo'yi", `${a.h} sm`]);
    if (a.country) rows.push(['Fuqaroligi', esc(a.country)]);
    if (a.start) {
      const endY = a.died ? parseDate(a.died).y : today().y;
      const len = endY - a.start;
      rows.push(['Faoliyati', a.died ? `${a.start}–${endY} (${len} yil)` : `${a.start}-yildan beri (${len} yil)`]);
    }
    if (a.films) rows.push(['Film va seriallar', `${a.films} ta (Wikidata bo'yicha)`]);
    if (a.awards) rows.push(['Mukofotlar', `${a.awards} ta`]);
    return rows;
  }

  function infoHtml(a, withLink) {
    const rows = facts(a).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
    const top = a.top?.length ? `<dt>Mashhur ishlari</dt><dd><div class="tags">${a.top.map((f) => `<span class="tag">${esc(f.t)}${f.y ? ` (${f.y})` : ''}</span>`).join('')}</div></dd>` : '';
    const aw = a.awardNames?.length ? `<dt>Mukofotlardan</dt><dd><div class="tags">${a.awardNames.map((n) => `<span class="tag">${esc(n)}</span>`).join('')}</div></dd>` : '';
    return `
      <h3>${esc(a.name)}</h3>
      <p class="desc">${femaleWord(a)}${a.desc ? ` · ${esc(a.desc)}` : ''}</p>
      <dl class="facts">${rows}${top}${aw}</dl>
      ${withLink ? `<div class="row" style="justify-content:flex-start"><a href="#/actor/${a.id}">To'liq ma'lumot →</a></div>` : ''}`;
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

  const BANNERS = {
    hw:  { title: 'Hollywood', sub: 'Shon-shuhrat xiyobonining yulduzlari' },
    uz:  { title: "O'zbek kinosi", sub: "O'zimizning sevimli aktyorlar" },
    int: { title: 'Dunyo kinosi', sub: 'Hindiston, Koreya, Yevropa va boshqa mamlakatlar yulduzlari' },
    mix: { title: 'Aralash', sub: 'Hollywood, o\'zbek va dunyo kinosi bitta o\'yinda' },
  };
  const GLOBE = `<svg class="globe" viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="50" cy="50" r="44"/><ellipse cx="50" cy="50" rx="20" ry="44"/><path d="M6 50h88M12 28h76M12 72h76M50 6v88"/></g></svg>`;
  function banner(cat, small) {
    const b = BANNERS[cat];
    return `<section class="banner b-${cat}${small ? ' small' : ''}">
      ${cat === 'int' ? GLOBE : ''}
      <div class="b-text">${cat === 'hw' ? '<div class="stars">★ ★ ★ ★ ★</div>' : ''}<h1>${b.title}</h1>${small ? '' : `<p>${b.sub}</p>`}</div>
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
        <p class="sub">Rasmga qarab zamonaviy aktyorlarning ismini toping. Har bir o'yin ${ROUND} ta savoldan iborat.</p>
      </section>
      <h2>Viktorina</h2>
      <div class="cats">
        ${Object.entries(CATS).map(([k, c]) => `
          <a class="card cat cat-${k}" href="#/quiz/${k}">
            <div class="ico">${c.icon}</div>
            <b>${c.title}</b>
            <span>${c.text} · ${pool(k).length} ta</span>
            ${best.get(k) ? `<div class="best">Rekord: ${best.get(k)}/${rounds(k)}</div>` : ''}
          </a>`).join('')}
      </div>
      <h2>Aktyorlar ro'yxati</h2>
      <div class="cats">
        <a class="card cat" href="#/list/hw"><div class="ico">📚</div><b>Ensiklopediya</b>
          <span>${total} ta aktyor va aktrisa haqida batafsil ma'lumot</span></a>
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
    if (pool(cat).length < 4) { app.innerHTML = `<p>Bu bo'limda hali yetarli ma'lumot yo'q.</p>`; return; }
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
        <div class="quiz-head"><span>${CATS[quiz.cat].icon} ${CATS[quiz.cat].title}</span><span>Savol ${quiz.n}/${quiz.total} · Ball: ${quiz.score}</span></div>
        <div class="bar"><i style="width:${((quiz.n - 1) / quiz.total) * 100}%"></i></div>
        <img class="photo" src="${esc(a.img)}" alt="Kim bu?" referrerpolicy="no-referrer">
        <p class="question">Bu kim?</p>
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
    app.querySelector('.quiz-head span:last-child').textContent = `Savol ${quiz.n}/${quiz.total} · Ball: ${quiz.score}`;
    app.querySelector('.bar i').style.width = `${(quiz.n / quiz.total) * 100}%`;
    const after = app.querySelector('#after');
    after.innerHTML = `
      <div class="verdict ${right ? 'ok' : 'bad'}">${right ? '✅ Ha, to\'g\'ri!' : `❌ Noto'g'ri. Bu — ${esc(a.name)}`}</div>
      <div class="card info">${infoHtml(a, true)}</div>
      <div class="row"><button class="btn" id="next">${quiz.n >= quiz.total ? 'Natijani ko\'rish' : 'Keyingi savol →'}</button></div>`;
    const next = after.querySelector('#next');
    next.addEventListener('click', nextQuestion);
    next.focus({ preventScroll: true });
    after.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function finishQuiz() {
    const { cat, score } = quiz;
    const wasBest = best.get(cat);
    best.set(cat, score);
    const msg = score === quiz.total ? 'Mukammal! Siz haqiqiy kino biluvchisiz! 🏆'
      : score >= 7 ? 'Zo\'r natija! 👏' : score >= 4 ? 'Yomon emas, yana urinib ko\'ring! 💪' : 'Mashq qilish kerak, ro\'yxatni ko\'rib chiqing 📚';
    app.innerHTML = `
      <div class="card result">
        <div>${CATS[cat].icon} ${CATS[cat].title}</div>
        <div class="big">${score}/${quiz.total}</div>
        <p>${msg}</p>
        ${score > wasBest ? '<p><b>🎉 Yangi rekord!</b></p>' : `<p class="muted">Rekord: ${Math.max(wasBest, score)}/${quiz.total}</p>`}
        <div class="row">
          <button class="btn" id="again">Yana o'ynash</button>
          <a class="btn ghost" href="#/">Bosh sahifa</a>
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
      <input class="search" type="search" placeholder="Ism bo'yicha qidirish..." value="${esc(listState.q)}">
      <p class="count"></p>
      <div class="grid"></div>`;
    const grid = app.querySelector('.grid');
    const count = app.querySelector('.count');
    const input = app.querySelector('.search');

    const render = () => {
      const q = listState.q.trim().toLowerCase();
      const shown = q ? people.filter((a) => a.name.toLowerCase().includes(q) || (a.alt || '').toLowerCase().includes(q)) : people;
      count.textContent = `${shown.length} ta`;
      grid.innerHTML = shown.map((a) => `
        <a class="card person" href="#/actor/${a.id}">
          <img src="${esc(a.img)}" alt="${esc(a.name)}" loading="lazy" referrerpolicy="no-referrer">
          <div>${esc(a.name)}<small>${femaleWord(a)}${a.born ? ` · ${parseDate(a.born).y}` : ''}</small></div>
        </a>`).join('') || '<p class="muted">Hech kim topilmadi.</p>';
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
  const LANG_NAMES = { uz: "O'zbekcha", ru: 'Ruscha', en: 'Inglizcha' };
  const SKIP = /^(примечания|ссылки|литература|источники|см\. также|references|external links|see also|notes|further reading|bibliography|izohlar|manbalar|havolalar|adabiyotlar|yana qarang)$/i;
  const articleCache = new Map();

  function actorPage(id) {
    setNav('list');
    const a = byId.get(id);
    if (a) setTheme(catOf(a));
    if (!a) { app.innerHTML = `<p>Topilmadi. <a href="#/list/hw">Ro'yxatga qaytish</a></p>`; return; }
    const langs = ['uz', 'en', 'ru'].filter((l) => a.wiki?.[l]);
    const order = a.cat === 'uz' ? ['uz', 'ru', 'en'] : ['uz', 'en', 'ru'];
    let lang = order.find((l) => a.wiki?.[l]);
    app.innerHTML = `
      <a class="back" href="#/list/${catOf(a)}">← ${CATS[catOf(a)].title} ro'yxatiga</a>
      <div class="profile">
        <aside class="card side">
          <img src="${esc(a.img)}" alt="${esc(a.name)}" referrerpolicy="no-referrer" onerror="this.remove()">
          <h1>${esc(a.name)}</h1>
          ${a.alt ? `<p class="alt">${esc(a.alt)}</p>` : '<p class="alt"></p>'}
          <dl class="facts">${facts(a).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
        </aside>
        <article class="card article">
          ${langs.length > 1 ? `<div class="langs">${langs.map((l) => `<button data-l="${l}">${LANG_NAMES[l]}</button>`).join('')}</div>` : ''}
          <div class="summary">${infoSummary(a)}</div>
          <div id="wiki"></div>
        </article>
      </div>`;
    const load = (l) => {
      lang = l;
      app.querySelectorAll('.langs button').forEach((b) => b.classList.toggle('active', b.dataset.l === l));
      loadArticle(a, l);
    };
    app.querySelectorAll('.langs button').forEach((b) => b.addEventListener('click', () => load(b.dataset.l)));
    window.scrollTo(0, 0);
    if (lang) load(lang);
    else app.querySelector('#wiki').innerHTML = '<p class="muted">Bu aktyor haqida Vikipediyada maqola topilmadi.</p>';
  }

  function infoSummary(a) {
    const parts = [];
    if (a.top?.length) parts.push(`<h3>Mashhur ishlari</h3><div class="tags">${a.top.map((f) => `<span class="tag">${esc(f.t)}${f.y ? ` (${f.y})` : ''}</span>`).join('')}</div>`);
    if (a.awardNames?.length) parts.push(`<h3>Mukofotlari</h3><div class="tags">${a.awardNames.map((n) => `<span class="tag">${esc(n)}</span>`).join('')}</div>`);
    return parts.join('');
  }

  async function loadArticle(a, lang) {
    const box = app.querySelector('#wiki');
    const key = `${lang}:${a.wiki[lang]}`;
    box.innerHTML = '<p class="loading">Maqola yuklanmoqda...</p>';
    try {
      let text = articleCache.get(key);
      if (!text) {
        const url = `https://${lang}.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&exsectionformat=wiki&redirects=1&format=json&formatversion=2&origin=*&titles=${encodeURIComponent(a.wiki[lang])}`;
        const res = await fetch(url);
        const json = await res.json();
        text = json.query?.pages?.[0]?.extract || '';
        articleCache.set(key, text);
      }
      if (!app.contains(box)) return;
      box.innerHTML = renderArticle(text) +
        `<p class="muted" style="font-size:.85rem">Manba: <a href="https://${lang}.wikipedia.org/wiki/${encodeURIComponent(a.wiki[lang])}" target="_blank" rel="noopener">Vikipediya (${LANG_NAMES[lang]})</a></p>`;
    } catch (e) {
      if (app.contains(box)) box.innerHTML = '<p class="muted">Maqolani yuklab bo\'lmadi. Internet aloqasini tekshiring.</p>';
    }
  }

  function renderArticle(text) {
    if (!text.trim()) return '<p class="muted">Maqola bo\'sh.</p>';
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
  route();
})();
