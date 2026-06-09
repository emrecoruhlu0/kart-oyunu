import Avatar from './Avatar.jsx';

/**
 * P2 (7-0 kuralı): 7 oynanırken el takası için hedef oyuncu seçtiren modal.
 * Kendisi hariç oyundaki diğer oyuncuları (kart sayılarıyla) listeler.
 * @param {{ players:Array, meId:string, onPick:(id:string)=>void, onCancel:()=>void }} props
 */
export default function TargetPicker({ players, meId, onPick, onCancel, title = 'El takası: kiminle?' }) {
  const others = players.filter((p) => p.id !== meId);
  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        <div className="target-grid">
          {others.map((p) => (
            <button key={p.id} className="target-btn" onClick={() => onPick(p.id)}>
              <Avatar id={p.avatar} name={p.name} size={36} />
              <span className="target-name">{p.name}</span>
              <span className="target-count">{p.handCount} kart</span>
            </button>
          ))}
        </div>
        <button className="btn ghost" onClick={onCancel}>Vazgeç</button>
      </div>
    </div>
  );
}
