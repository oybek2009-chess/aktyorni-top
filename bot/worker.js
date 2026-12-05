// Aktyorni top! — Telegram bot (Cloudflare Worker)
// Kerakli sozlama: BOT_TOKEN (Settings → Variables and Secrets → Secret)
// Telegram webhook'ni shu Worker manziliga ulaydi. Maxfiy kalit tokenning SHA-256 xeshidan olinadi.

const APP_URL = 'https://oybek2009-chess.github.io/aktyorni-top/';
const BANNER = 'https://oybek2009-chess.github.io/aktyorni-top/icons/banner.png';

const TEXT = {
  uz: {
    hello: (n) => `Salom, <b>${n}</b>! 👋\n\n🎬 <b>Aktyorni top!</b> — rasmga qarab aktyorni topadigan o'yin.\n\n• Hollywood, o'zbek va xalqaro aktyorlar\n• 267 ta aktyor, har biri haqida ma'lumot\n• 10 ta tilda\n\nBoshlash uchun pastdagi tugmani bosing 👇`,
    play: "▶ O'ynash",
    help: "Pastdagi «▶ O'ynash» tugmasini bosing — o'yin Telegram ichida ochiladi.",
  },
  ru: {
    hello: (n) => `Привет, <b>${n}</b>! 👋\n\n🎬 <b>Aktyorni top!</b> — игра, где нужно угадать актёра по фото.\n\n• Голливуд, узбекские и мировые актёры\n• 267 актёров со справкой о каждом\n• 10 языков\n\nНажмите кнопку ниже, чтобы начать 👇`,
    play: '▶ Играть',
    help: 'Нажмите кнопку «▶ Играть» — игра откроется прямо в Telegram.',
  },
  en: {
    hello: (n) => `Hi, <b>${n}</b>! 👋\n\n🎬 <b>Aktyorni top!</b> — guess the actor from the photo.\n\n• Hollywood, Uzbek and international actors\n• 267 actors with a profile for each\n• 10 languages\n\nTap the button below to start 👇`,
    play: '▶ Play',
    help: 'Tap «▶ Play» — the game opens right inside Telegram.',
  },
};

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

async function secretOf(token) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 48);
}

async function tg(env, method, body) {
  return fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export default {
  async fetch(request, env) {
    if (request.method !== 'POST') return new Response('Aktyorni top! bot ishlayapti ✅');
    if (request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== (await secretOf(env.BOT_TOKEN))) {
      return new Response('forbidden', { status: 403 });
    }
    const update = await request.json().catch(() => ({}));
    const msg = update.message;
    if (!msg || !msg.chat || msg.chat.type !== 'private') return new Response('ok');

    const code = (msg.from && msg.from.language_code || '').slice(0, 2);
    const L = TEXT[code] || (['kk', 'ky', 'tg', 'be', 'uk'].includes(code) ? TEXT.ru : code === 'uz' || !code ? TEXT.uz : TEXT.en);
    const name = esc((msg.from && msg.from.first_name) || 'do‘st');
    const keyboard = { inline_keyboard: [[{ text: L.play, web_app: { url: APP_URL } }]] };
    const text = msg.text || '';

    if (text.startsWith('/start')) {
      const r = await tg(env, 'sendPhoto', {
        chat_id: msg.chat.id, photo: BANNER, caption: L.hello(name), parse_mode: 'HTML', reply_markup: keyboard,
      });
      if (!r.ok) await tg(env, 'sendMessage', { chat_id: msg.chat.id, text: L.hello(name), parse_mode: 'HTML', reply_markup: keyboard });
    } else {
      await tg(env, 'sendMessage', { chat_id: msg.chat.id, text: L.help, reply_markup: keyboard });
    }
    return new Response('ok');
  },
};
