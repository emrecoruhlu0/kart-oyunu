import { CARD_TYPE } from '../../../shared/events.js';

const SYMBOL = {
  [CARD_TYPE.SKIP]: '⊘',
  [CARD_TYPE.REVERSE]: '⇄',
  [CARD_TYPE.DRAW2]: '+2',
  [CARD_TYPE.WILD]: '★',
  [CARD_TYPE.WILD4]: '+4',
};

/** Tek bir kartı render eder. faceDown=true ise arka yüz. */
export default function Card({ card, onClick, disabled, faceDown, small }) {
  if (faceDown) {
    return <div className={`card back ${small ? 'small' : ''}`}>🃏</div>;
  }
  const label = card.type === CARD_TYPE.NUMBER ? card.value : (SYMBOL[card.type] || '?');
  const colorClass = card.color === 'wild' ? 'wild' : card.color;

  return (
    <button
      type="button"
      className={`card ${colorClass} ${small ? 'small' : ''} ${disabled ? 'disabled' : 'playable'}`}
      onClick={onClick}
      disabled={disabled}
    >
      <span className="card-label">{label}</span>
    </button>
  );
}
