// 8 farklı, telifsiz (yerel üretim) avatar SVG'si üretir. Dış kaynak/lisans yok.
// Her avatar: renkli arka plan + basit karakter yüzü (saç/göz/ağız varyasyonu).
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = join(__dirname, '..', 'client', 'public', 'avatars');
mkdirSync(OUT, { recursive: true });

const SPECS = [
  { bg: '#e23b3b', skin: '#ffd9b3', hair: '#3b2a1a', accessory: 'glasses' },
  { bg: '#2a7ade', skin: '#f4c79a', hair: '#1a1a1a', accessory: 'cap' },
  { bg: '#2faa4f', skin: '#ffe0bd', hair: '#a64b2a', accessory: 'none' },
  { bg: '#e8b21a', skin: '#d9a066', hair: '#0d0d0d', accessory: 'beard' },
  { bg: '#8e44ad', skin: '#ffd9b3', hair: '#e8b21a', accessory: 'bow' },
  { bg: '#16a085', skin: '#c68642', hair: '#2c2c2c', accessory: 'glasses' },
  { bg: '#e67e22', skin: '#ffe0bd', hair: '#5b3a1a', accessory: 'cap' },
  { bg: '#34495e', skin: '#f4c79a', hair: '#bdc3c7', accessory: 'none' },
];

function accessory(kind, hair) {
  switch (kind) {
    case 'glasses':
      return `<g stroke="#222" stroke-width="3" fill="none">
        <circle cx="40" cy="56" r="10"/><circle cx="60" cy="56" r="10"/>
        <line x1="50" y1="56" x2="50" y2="56"/><line x1="30" y1="54" x2="22" y2="52"/><line x1="70" y1="54" x2="78" y2="52"/>
      </g>`;
    case 'cap':
      return `<path d="M22 34 Q50 14 78 34 L78 38 L22 38 Z" fill="${hair}"/>
              <rect x="48" y="34" width="34" height="6" rx="3" fill="${hair}"/>`;
    case 'beard':
      return `<path d="M30 62 Q50 90 70 62 Q70 78 50 80 Q30 78 30 62 Z" fill="${hair}" opacity="0.85"/>`;
    case 'bow':
      return `<path d="M40 28 l-10 -6 v12 z M60 28 l10 -6 v12 z" fill="#fff" stroke="#222" stroke-width="1.5"/>
              <circle cx="50" cy="28" r="4" fill="#fff" stroke="#222" stroke-width="1.5"/>`;
    default:
      return '';
  }
}

SPECS.forEach((s, i) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
  <rect width="100" height="100" fill="${s.bg}"/>
  <circle cx="50" cy="105" r="44" fill="${s.skin}" opacity="0.25"/>
  <!-- saç -->
  <path d="M24 50 Q24 22 50 22 Q76 22 76 50 L76 44 Q66 30 50 30 Q34 30 24 44 Z" fill="${s.hair}"/>
  <!-- yüz -->
  <circle cx="50" cy="54" r="26" fill="${s.skin}"/>
  <!-- gözler -->
  <circle cx="40" cy="54" r="3.4" fill="#222"/>
  <circle cx="60" cy="54" r="3.4" fill="#222"/>
  <!-- ağız -->
  <path d="M40 66 Q50 74 60 66" stroke="#9b4a3a" stroke-width="3" fill="none" stroke-linecap="round"/>
  ${accessory(s.accessory, s.hair)}
</svg>`;
  writeFileSync(join(OUT, `av${i + 1}.svg`), svg, 'utf8');
});

console.log(`Wrote ${SPECS.length} avatars to ${OUT}`);
