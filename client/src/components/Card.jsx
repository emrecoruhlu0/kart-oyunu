import { CARD_TYPE } from '../../../shared/events.js';

const SYMBOL = {
  [CARD_TYPE.SKIP]: '⊘',
  [CARD_TYPE.REVERSE]: '⇄',
  [CARD_TYPE.DRAW2]: '+2',
  [CARD_TYPE.WILD]: '★',
  [CARD_TYPE.WILD4]: '+4',
  [CARD_TYPE.BOMB]: '💣',
  // P5: yeni özel kartlar
  [CARD_TYPE.SHIELD]: '🛡️',
  [CARD_TYPE.GIFT]: '🎁',
  [CARD_TYPE.SKIPALL]: '🎯',
  [CARD_TYPE.DOUBLE]: '🌀',
};

// P5: özel kartlara renkli arka plan sınıfı (bomba ile aynı kalıp).
const SPECIAL_CLASS = {
  [CARD_TYPE.BOMB]: 'bomb',
  [CARD_TYPE.SHIELD]: 'shield',
  [CARD_TYPE.GIFT]: 'gift',
  [CARD_TYPE.SKIPALL]: 'skipall',
  [CARD_TYPE.DOUBLE]: 'double',
};

/** Tek bir kartı render eder. faceDown=true ise arka yüz. */
export default function Card({ card, onClick, disabled, faceDown, small, className = '' }) {
  if (faceDown) {
    return <div className={`card back ${small ? 'small' : ''} ${className}`}>🃏</div>;
  }
  const label = card.type === CARD_TYPE.NUMBER ? card.value : (SYMBOL[card.type] || '?');
  const colorClass = card.color === 'wild' ? 'wild' : card.color;
  const specialClass = SPECIAL_CLASS[card.type] || '';

  return (
    <button
      type="button"
      className={`card ${colorClass} ${specialClass} ${small ? 'small' : ''} ${disabled ? 'disabled' : 'playable'} ${className}`}
      onClick={onClick}
      disabled={disabled}
    >
      <span className="card-label corner top-left">{label}</span>
      <span className="card-label center">{label}</span>
    </button>
  );
}
