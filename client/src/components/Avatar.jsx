import { DEFAULT_AVATAR } from '../../../shared/avatars.js';

/**
 * Avatar görseli. id → /avatars/<id>.png. Dosya yüklenemezse isim baş harfine düşer.
 * @param {{id?:string, name?:string, size?:number, className?:string}} props
 */
export default function Avatar({ id, name, size = 56, className = '' }) {
  const src = `/avatars/${id || DEFAULT_AVATAR}.svg`;
  const initial = (name || '?').trim().charAt(0).toUpperCase();
  return (
    <span
      className={`avatar ${className}`}
      style={{ width: size, height: size }}
      data-initial={initial}
    >
      <img
        src={src}
        alt={name || 'avatar'}
        width={size}
        height={size}
        onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }}
      />
    </span>
  );
}
