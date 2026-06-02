// Oyun ses efektlerini yerel olarak sentezler (telifsiz, dış kaynak yok).
// 16-bit mono PCM WAV üretir: play (kart vuruşu), draw (çekme), ooh/aah (kalabalık).
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = join(__dirname, '..', 'client', 'public', 'sounds');
mkdirSync(OUT, { recursive: true });

const SR = 44100;

function toWav(samples) {
  const n = samples.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    let s = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  return buf;
}

const noise = () => Math.random() * 2 - 1;

// Kart vuruşu: kısa, sönen tıkırtı + hafif ton.
function play() {
  const dur = 0.12, n = Math.floor(SR * dur), out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.exp(-t * 38);
    out[i] = (noise() * 0.6 + Math.sin(2 * Math.PI * 320 * t) * 0.4) * env * 0.7;
  }
  return out;
}

// Çekme: yumuşak "fışş" (filtrelenmiş gürültü, daha uzun zarf).
function draw() {
  const dur = 0.22, n = Math.floor(SR * dur), out = new Float32Array(n);
  let prev = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.min(1, t * 20) * Math.exp(-t * 11);
    const lp = prev = prev * 0.85 + noise() * 0.15; // alçak geçiren
    out[i] = lp * env * 0.8;
  }
  return out;
}

// Kalabalık "ooh/aah": birden çok formant tonun hafif vibrato + gürültü dokusu.
function crowd(baseFreq, dur) {
  const n = Math.floor(SR * dur), out = new Float32Array(n);
  const voices = 7;
  const detune = [];
  for (let v = 0; v < voices; v++) detune.push(1 + (Math.random() - 0.5) * 0.04);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const env = Math.min(1, t * 6) * Math.min(1, (dur - t) * 6) * 0.9;
    const vib = 1 + Math.sin(2 * Math.PI * 5.5 * t) * 0.012;
    let s = 0;
    for (let v = 0; v < voices; v++) {
      const f = baseFreq * detune[v] * vib;
      s += Math.sin(2 * Math.PI * f * t) + 0.5 * Math.sin(2 * Math.PI * f * 2 * t);
    }
    s = (s / voices) * 0.5 + noise() * 0.08;
    out[i] = s * env * 0.5;
  }
  return out;
}

writeFileSync(join(OUT, 'play.wav'), toWav(play()));
writeFileSync(join(OUT, 'draw.wav'), toWav(draw()));
writeFileSync(join(OUT, 'ooh.wav'), toWav(crowd(300, 0.7)));  // hafif şaşırma "ooo"
writeFileSync(join(OUT, 'aah.wav'), toWav(crowd(420, 0.9)));  // büyük tepki "aaa"

console.log(`Wrote 4 sounds to ${OUT}`);
