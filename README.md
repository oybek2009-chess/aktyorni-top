# 🎬 Aktyorni top!

10 kunlik challenge'ning 1-ilovasi (2026-yil 4-dekabr).

Rasmga qarab aktyorning ismini topish o'yini va aktyorlar ensiklopediyasi.

## Imkoniyatlari
- **Viktorina**: 4 bo'lim (Hollywood, O'zbek aktyorlari, Xalqaro, Aralash), har o'yinda 10 ta savol, har savolda 4 ta variant.
- To'g'ri yoki noto'g'ri javobdan keyin aktyor haqida qisqa ma'lumot chiqadi: yoshi, tug'ilgan joyi, bo'yi, faoliyat muddati, mashhur filmlari va mukofotlari.
- Har bir bo'lim uchun eng yaxshi natija (rekord) saqlanadi.
- **Ensiklopediya**: barcha aktyorlar ro'yxati va qidiruv. Aktyorni bossangiz, Vikipediyadagi to'liq maqola o'zbek, rus yoki ingliz tilida ochiladi.
- Klaviatura: javob uchun `1`–`4`, keyingi savolga `Enter`.

## Ishga tushirish
```powershell
powershell -ExecutionPolicy Bypass -File tools\serve.ps1
```
Keyin brauzerda http://localhost:8080 manzilini oching. Rasmlar va maqolalar internetdan yuklanadi.

## Ma'lumotlarni yangilash
```powershell
powershell -ExecutionPolicy Bypass -File tools\build-data.ps1
```
Skript Wikidata (QLever serveri) va Vikipediyadan ma'lumot yig'ib, `data/actors.js` faylini qaytadan yaratadi.
