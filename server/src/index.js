import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import express from 'express';
import { Server } from 'socket.io';
import { registerSocket } from './socket.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
// Not: 3000 yerel ortamda open-webui (Docker), 3002 başka bir node süreci tarafından
// kullanıldığı için 3003 varsayıldı. Gerekirse PORT env ile değiştirilebilir.
const PORT = process.env.PORT || 3003;
// Prod'da yalnız izinli origin'lere CORS aç. Virgülle ayrılmış liste; boşsa
// same-origin (reverse proxy arkasında) varsayılır.
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '')
  .split(',').map((s) => s.trim()).filter(Boolean);

const app = express();
app.disable('x-powered-by'); // sunucu parmak izini gizle
const httpServer = createServer(app);
const io = new Server(httpServer, {
  // Reverse proxy arkasında same-origin çalışır; ALLOWED_ORIGINS verilirse ona kısıtla.
  cors: { origin: ALLOWED_ORIGINS.length ? ALLOWED_ORIGINS : true },
  // Flood koruması: tek mesaj en fazla 8 KB (oyun mesajları küçüktür).
  maxHttpBufferSize: 8 * 1024,
});

registerSocket(io);

// Temel güvenlik header'ları (statik dosyalar + tüm yanıtlar için).
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

// Üretimde client build'ini serve et (varsa).
const clientDist = join(__dirname, '../../client/dist');
app.use(express.static(clientDist));
app.get('/health', (_req, res) => res.json({ ok: true }));
// SPA fallback — bilinmeyen yollar index.html'e gider.
app.get('*', (_req, res) => {
  res.sendFile(join(clientDist, 'index.html'), (err) => {
    if (err) res.status(404).send('Client build bulunamadı. Önce `npm run build` çalıştırın.');
  });
});

httpServer.listen(PORT, () => {
  console.log(`[kart-oyunu] sunucu http://localhost:${PORT} dinliyor`);
});
