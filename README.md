# 🃏 Kart Oyunu — Gerçek Zamanlı UNO

Tarayıcıdan oynanan, oda kodlu çok oyunculu UNO-benzeri kart oyunu.
Oyuncular bir oda kodu ile aynı odaya girer; oda sahibi modu seçer veya
**Ayarlı** modda kuralları oylatır.

## Teknoloji
- **Backend:** Node.js + Socket.IO (sunucu otoritatif — hile önleme)
- **Frontend:** React + Vite
- **State:** RAM (veritabanı yok; odalar geçici)
- **Test:** Vitest (`npm test`)
- Tek container / tek port: Express hem React build'ini hem Socket.IO'yu serve eder.

## Çalıştırma (geliştirme)

```bash
npm install
npm run dev
```

- Sunucu: http://localhost:3000
- İstemci (Vite, dev): http://localhost:5173 → `/socket.io` proxy ile 3000'e bağlanır

Test için birden çok tarayıcı sekmesi aç: biri "Oda Kur", diğerleri kodla "Odaya Katıl".

```bash
npm test          # birim testleri
npm run gen:assets  # avatar + ses dosyalarını yeniden üret
```

## Üretim derlemesi

```bash
npm run build   # client/dist üretir
npm start       # tek node process; http://localhost:3000 (PORT env ile değişir)
```

## Oyun modları

| Mod | Özet |
|-----|------|
| **Klasik** | Standart UNO (7 kart, UNO cezası açık). |
| **Hızlı** | 5 kart, stacking + zorunlu oynama. |
| **Kaos** | Stacking + çekerek eşleştir + zorunlu oynama. |
| **Maraton** | 10 kart + drawToMatch. |
| **Rulet** | Stacking + drawToMatch + forcePlay. |
| **No Mercy** | En agresif kombinasyon (5 kart, stacking, forcePlay, UNO cezası). |
| **7-0** | 7 = el takası, 0 = eller kayar. |
| **Bomba** | Destede bomba kartı (herkes +1 çeker). |
| **Özel Kartlar** | Kalkan, hediye, nişancı, çift oyna kartları. |
| **Blitz** | Sıra süresi (10/15/20 sn); süre dolunca otomatik çek + pas. |
| **Skor / Turnuva** | Çok ellik; kalan kartlar puana çevrilir. |
| **Eşli** | 2v2 (4 oyuncu) veya 3v3 (6 oyuncu); biri bitirince takım kazanır. |
| **Ayarlı** | Başlangıçta tüm kurallar oylanır (çoğunluk kazanır). |

Mod presetleri `shared/rules.js` içindeki `MODE_PRESETS` / `MODE_CONFIG_DEFAULTS`'ta tanımlıdır.

## Oylanabilir kurallar (Ayarlı mod — 10 kural)

| Kural | Açıklama |
|-------|----------|
| `stacking` | +2 / +4 üst üste konabilsin mi? |
| `drawToMatch` | Oynanabilir kart gelene kadar çek? |
| `forcePlay` | Çektiğin kart oynanabiliyorsa oynamak zorunlu mu? |
| `unoPenalty` | UNO demezsen +2 ceza? |
| `startingHand` | Başlangıç eli: 5 / 7 / 10 kart |
| `sevenZero` | 7 = el takası, 0 = el kaydırma |
| `bombCard` | Bomba kartı destede |
| `shieldCard` | Kalkan kartı (gelecek cezayı engeller) |
| `giftCard` | Hediye kartı (rakibe kart ver) |
| `skipAllCard` | Nişancı kartı (herkesi atla) |
| `doubleCard` | Çift oyna kartı (aynı turda 2 kart) |

## UNO kuralları

- **UNO!** — Elinde tam 2 kart varken butona bas (oynayınca 1'e düşeceksin).
- **UNO yakalama** — Rakibin elinde 1 kart varken UNO dememişse "UNO demedi!" ile +2 ceza ver (unoPenalty açıkken).
- Oynarken 1 karta düşüp UNO dememişsen o anda +2 ceza alırsın.

## Arayüz & ses
- **Avatar:** Başlangıçta seçilir (`shared/avatars.js`).
- **Çember masa:** Oyuncular masa etrafında; sıradaki oyuncu glow ile vurgulanır.
- **Kart animasyonu:** Atılan kart discard pile'a uçarak iner.
- **El sıralama:** Renk veya tipe göre sırala (tercih localStorage'da saklanır).
- **Sesler:** Kart atma/çekme, kalabalık tepkisi, özel kart sesleri (bomba/kalkan/hediye/nişancı/çift), UNO TTS.
- **Emote:** Hızlı reaksiyon balonları.

Varlıklar: `client/public/avatars/*.svg` — `npm run gen:assets` ile üretilir.
Ses dosyaları (`client/public/sounds/*.wav`) Kenney "Interface Sounds" setinden
alınmıştır (CC0 1.0 — kamu malı, atıf zorunlu değil): <https://kenney.nl/assets/interface-sounds>.
Not: `npm run gen:assets` ses üretimini de içeriyorsa bu gerçek sesleri sentetiklerle
ezebilir; ses güncellemek istemiyorsan yalnızca avatar üretimini çalıştır.

## Klasör yapısı
- `shared/` — event isimleri, kurallar, oynanabilirlik (`playable.js`)
- `server/src/` — Socket.IO, oda yönetimi, UNO kural motoru (`game/`)
- `client/src/` — React ekranları ve bileşenler
- `tests/` — Vitest birim testleri

## Deploy (VDS)
Tek container, iç port 3000. Nginx reverse proxy'de WebSocket için `Upgrade` / `Connection` header'ları gereklidir.
