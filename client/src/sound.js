// Oyun ses efektleri. Hook değil — store dinleyicisinden de çağrılabilsin diye
// modül seviyesinde. Dosyalar client/public/sounds/ altında servis edilir.
// UNO için dosya yok: tarayıcı konuşma sentezi (Web Speech API) kullanılır.

const SRC = {
  play: '/sounds/play.wav',
  draw: '/sounds/draw.wav',
  ooh: '/sounds/ooh.wav',   // hafif şaşırma
  aah: '/sounds/aah.wav',   // büyük tepki / hayal kırıklığı
};

const STORAGE_KEY = 'kart-oyunu-sound';

let enabled = (() => {
  try { return localStorage.getItem(STORAGE_KEY) !== '0'; } catch { return true; }
})();

export function isSoundEnabled() {
  return enabled;
}

export function setEnabled(on) {
  enabled = !!on;
  try { localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0'); } catch { /* yoksay */ }
}

/** Tek bir efekt çalar. Üst üste çalabilmek için her seferinde klonlanır. */
export function playSound(name, { volume = 1, rate = 1 } = {}) {
  if (!enabled) return;
  const src = SRC[name];
  if (!src) return;
  try {
    const a = new Audio(src);
    a.volume = Math.max(0, Math.min(1, volume));
    a.playbackRate = rate;
    a.play().catch(() => { /* autoplay kısıtı vb. — sessizce yut */ });
  } catch { /* yoksay */ }
}

/** Tarayıcı "UNO" der. */
export function speakUno() {
  if (!enabled) return;
  try {
    const synth = window.speechSynthesis;
    if (!synth) return;
    const u = new SpeechSynthesisUtterance('UNO');
    u.rate = 1.05;
    u.pitch = 1.1;
    u.volume = 1;
    synth.cancel(); // birikmesin
    synth.speak(u);
  } catch { /* yoksay */ }
}

/**
 * Kalabalık tepkisi. intensity 0..1 — yükseldikçe daha gür/tiz ve "aah"a kayar.
 * +2/+4 birikimi arttıkça GameScreen bunu büyük intensity ile çağırır.
 */
export function crowd(intensity = 0.3) {
  if (!enabled) return;
  const i = Math.max(0, Math.min(1, intensity));
  const name = i >= 0.55 ? 'aah' : 'ooh';
  // Şiddetle birlikte ses yükselir ve hafif tizleşir (heyecan hissi).
  playSound(name, { volume: 0.5 + i * 0.5, rate: 0.95 + i * 0.25 });
}
