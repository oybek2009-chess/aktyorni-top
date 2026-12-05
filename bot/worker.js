// Aktyorni top! - Telegram bot (Cloudflare Worker)
// Token kerak emas: javob to'g'ridan-to'g'ri webhook so'roviga qaytariladi.
const APP = 'https://oybek2009-chess.github.io/aktyorni-top/';
const PIC = APP + 'icons/banner.png';
const T = {
  uz: ['Salom, <b>%</b>! 👋\n\n🎬 <b>Aktyorni top!</b> - rasmga qarab aktyorni topadigan o‘yin.\n\n• Hollywood, o‘zbek va xalqaro aktyorlar\n• 267 ta aktyor, har biri haqida ma’lumot\n• 10 ta tilda\n\nBoshlash uchun pastdagi tugmani bosing 👇', '▶ O‘ynash', 'Pastdagi «▶ O‘ynash» tugmasini bosing - o‘yin Telegram ichida ochiladi.'],
  ru: ['Привет, <b>%</b>! 👋\n\n🎬 <b>Aktyorni top!</b> - игра, где нужно угадать актёра по фото.\n\n• Голливуд, узбекские и мировые актёры\n• 267 актёров со справкой о каждом\n• 10 языков\n\nНажмите кнопку ниже, чтобы начать 👇', '▶ Играть', 'Нажмите «▶ Играть» - игра откроется прямо в Telegram.'],
  en: ['Hi, <b>%</b>! 👋\n\n🎬 <b>Aktyorni top!</b> - guess the actor from the photo.\n\n• Hollywood, Uzbek and international actors\n• 267 actors with a profile for each\n• 10 languages\n\nTap the button below to start 👇', '▶ Play', 'Tap «▶ Play» - the game opens right inside Telegram.'],
};
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const json = (o) => new Response(JSON.stringify(o), { headers: { 'Content-Type': 'application/json' } });

export default {
  async fetch(request) {
    if (request.method !== 'POST') return new Response('Aktyorni top! bot ishlayapti');
    const u = await request.json().catch(() => ({}));
    const m = u.message;
    if (!m || !m.chat || m.chat.type !== 'private') return new Response('ok');
    const lc = ((m.from && m.from.language_code) || 'uz').slice(0, 2);
    const L = T[lc] || (['kk', 'ky', 'tg', 'uk', 'be'].includes(lc) ? T.ru : T.en);
    const kb = { inline_keyboard: [[{ text: L[1], web_app: { url: APP } }]] };
    if ((m.text || '').startsWith('/start')) {
      const name = esc((m.from && m.from.first_name) || 'do‘st');
      return json({ method: 'sendPhoto', chat_id: m.chat.id, photo: PIC, caption: L[0].replace('%', () => name), parse_mode: 'HTML', reply_markup: kb });
    }
    return json({ method: 'sendMessage', chat_id: m.chat.id, text: L[2], reply_markup: kb });
  },
};
