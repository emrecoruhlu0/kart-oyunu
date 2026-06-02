# 🃏 Kart Oyunu — Gerçek Zamanlı UNO

Tarayıcıdan oynanan, oda kodlu çok oyunculu UNO-benzeri kart oyunu.
Oyuncular bir oda kodu ile aynı odaya girer; oda sahibi **Klasik** veya
**Ayarlı** (kuralların oylandığı) modu seçer.

## Teknoloji
- **Backend:** Node.js + Socket.IO (sunucu otoritatif — hile önleme)
- **Frontend:** React + Vite
- **State:** RAM (veritabanı yok; odalar geçici)
- Tek container / tek port: Express hem React build'ini hem Socket.IO'yu serve eder.

## Çalıştırma (geliştirme)

```bash
npm install
npm run dev
```

- Sunucu: http://localhost:3000
- İstemci (Vite, dev): http://localhost:5173 → `/socket.io` proxy ile 3000'e bağlanır

Test için birden çok tarayıcı sekmesi aç: biri "Oda Kur", diğerleri kodla "Odaya Katıl".

## Üretim derlemesi

```bash
npm run build   # client/dist üretir
npm start       # tek node process; http://localhost:3000 (PORT env ile değişir)
```

## Oyun modları
- **Klasik:** Standart UNO kuralları (7 kart, UNO cezası açık).
- **Hızlı:** 5 kart, +2/+4 üst üste (stacking) ve zorunlu oynama açık — kısa, agresif el.
- **Kaos:** stacking + çekerek eşleştir (drawToMatch) + zorunlu oynama; en hareketli mod.
- **Blitz (süreli):** Her sıra için süre var (oda sahibi 10/15/20 sn seçer). Süre dolunca
  oyuncu otomatik çek + pas yapar; sıradaki oyuncunun avatarı etrafında geri sayım halkası daralır.
- **Skor / Turnuva:** Çok ellik. Her el sonunda kaybedenlerin kalan kartları kazanana puan yazar
  (sayı=değer, +2/skip/reverse=20, wild/+4=50). Kazanma koşulu oda sahibince ayarlanır:
  **hedef puan** (örn. 200) veya **sabit el sayısı**. Eller arası özet ekranında kümülatif skor görünür.
- **Ayarlı:** Başlangıçta tüm oyunculara 5 kural oylatılır (çoğunluk kazanır,
  beraberlik = varsayılan): `stacking`, `drawToMatch`, `forcePlay`, `unoPenalty`,
  `startingHand` (5 / 7 / 10).

Mod presetleri `shared/rules.js` içindeki `MODE_PRESETS`/`MODE_CONFIG_DEFAULTS`'ta tanımlıdır.

## Arayüz & ses
- **Avatar:** Başlangıçta seçilir (`shared/avatars.js`), oyuncuyla birlikte taşınır.
- **Çember masa:** Oyuncular masa etrafında avatarlarıyla dizilir ("sen" altta); sıradaki oyuncu
  glow/pulse ile vurgulanır.
- **Sesler:** Kart atma/çekme efekti, "UNO" tarayıcı konuşma sentezi (TTS) ile söylenir, kart
  atıldığında kalabalık tepkisi çıkar ve **+2/+4 birikimi arttıkça tepki yükselir**. Sağ üstteki
  🔊/🔇 düğmesiyle açılıp kapanır. Hızlı emote balonları da gönderilebilir.
- **Varlıklar:** `client/public/avatars/*.svg` ve `client/public/sounds/*.wav` yerel olarak üretilir
  (telifsiz). Yeniden üretmek için: `npm run gen:assets`.

## Klasör yapısı
- `shared/` — event isimleri ve kural tanımları (client + server ortak)
- `server/src/` — Socket.IO, oda yönetimi, UNO kural motoru (`game/`)
- `client/src/` — React ekranları (`screens/`) ve bileşenler (`components/`)

## Deploy (VDS)
Tek container, iç port 3000 → `127.0.0.1:5004`. Nginx reverse proxy'de
WebSocket için `Upgrade`/`Connection` header'ları gereklidir. Detay plan:
`.claude/plans/...` dosyasındaki "Sonraki Adım" bölümü.
