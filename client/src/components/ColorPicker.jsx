import { COLORS } from '../../../shared/events.js';

const TR = { red: 'Kırmızı', green: 'Yeşil', blue: 'Mavi', yellow: 'Sarı' };

/** Wild kart oynarken renk seçtiren modal. */
export default function ColorPicker({ onPick, onCancel }) {
  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>Renk Seç</h3>
        <div className="color-grid">
          {COLORS.map((c) => (
            <button key={c} className={`color-btn ${c}`} onClick={() => onPick(c)}>
              {TR[c]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
