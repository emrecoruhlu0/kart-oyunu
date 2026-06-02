// Seçilebilir avatar id'leri. HomeScreen seçenekleri (render) + sunucu
// doğrulaması (geçersiz değerleri reddetme) bu listeyi ortak kullanır.
// Dosyalar: client/public/avatars/<id>.png

export const AVATARS = ['av1', 'av2', 'av3', 'av4', 'av5', 'av6', 'av7', 'av8'];

export const DEFAULT_AVATAR = AVATARS[0];

/** Geçersiz/eksik avatar değerini varsayılana indirger (sunucu doğrulaması). */
export function sanitizeAvatar(avatar) {
  return AVATARS.includes(avatar) ? avatar : DEFAULT_AVATAR;
}
