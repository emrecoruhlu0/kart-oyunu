import { useState } from 'react';
import { AVATARS, DEFAULT_AVATAR } from '../../../shared/avatars.js';
import Avatar from '../components/Avatar.jsx';

const AVATAR_KEY = 'kart-oyunu-avatar';
const initialAvatar = (() => {
  try {
    const saved = localStorage.getItem(AVATAR_KEY);
    return AVATARS.includes(saved) ? saved : DEFAULT_AVATAR;
  } catch { return DEFAULT_AVATAR; }
})();

const initialJoinCode = (() => {
  try {
    const code = new URLSearchParams(window.location.search).get('join');
    return code ? code.toUpperCase().slice(0, 4) : '';
  } catch { return ''; }
})();

export default function HomeScreen({ actions }) {
  const [nickname, setNickname] = useState('');
  const [code, setCode] = useState(initialJoinCode);
  const [mode, setMode] = useState(initialJoinCode ? 'join' : 'menu'); // 'menu' | 'join'
  const [avatar, setAvatar] = useState(initialAvatar);

  const name = nickname.trim() || 'Oyuncu';

  const pickAvatar = (id) => {
    setAvatar(id);
    try { localStorage.setItem(AVATAR_KEY, id); } catch { /* yoksay */ }
  };

  return (
    <div className="screen home">
      <h1>🃏 Kart Oyunu</h1>
      <p className="subtitle">Arkadaşlarınla hızlı UNO</p>

      <label className="field">
        Takma ad
        <input
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          placeholder="Adın"
          maxLength={16}
        />
      </label>

      <div className="avatar-picker">
        <span className="field-label">Avatar seç</span>
        <div className="avatar-grid">
          {AVATARS.map((id) => (
            <button
              key={id}
              type="button"
              className={`avatar-choice ${avatar === id ? 'selected' : ''}`}
              onClick={() => pickAvatar(id)}
              aria-label={id}
            >
              <Avatar id={id} name={name} size={48} />
            </button>
          ))}
        </div>
      </div>

      {mode === 'menu' && (
        <div className="actions">
          <button className="btn primary" onClick={() => actions.createRoom(name, avatar)}>
            Oda Kur
          </button>
          <button className="btn" onClick={() => setMode('join')}>
            Odaya Katıl
          </button>
        </div>
      )}

      {mode === 'join' && (
        <div className="actions">
          <input
            className="code-input"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="ODA KODU"
            maxLength={4}
          />
          <button
            className="btn primary"
            disabled={code.length < 4}
            onClick={() => actions.joinRoom(code, name, avatar)}
          >
            Katıl
          </button>
          <button className="btn ghost" onClick={() => setMode('menu')}>Geri</button>
        </div>
      )}
    </div>
  );
}
