import { useEffect, useRef, useState } from 'react';
import { CARD_TYPE, WILD, S2C } from '../../../shared/events.js';
import { socket } from '../socket.js';
import Card from '../components/Card.jsx';
import Hand from '../components/Hand.jsx';
import CircleTable from '../components/CircleTable.jsx';
import ColorPicker from '../components/ColorPicker.jsx';
import TargetPicker from '../components/TargetPicker.jsx';

const TR_COLOR = { red: 'Kırmızı', green: 'Yeşil', blue: 'Mavi', yellow: 'Sarı', wild: '—' };
const EMOTES = ['👍', '😂', '😮', '😡', '🎉', '😢'];

/** İstemci tarafı oynanabilirlik ipucu (sunucu yine de otoriter doğrular). */
function canPlayHint(card, top, activeColor, pendingDraw, stacking) {
  if (!top) return false;
  if (pendingDraw > 0) {
    if (!stacking) return false;
    return card.type === CARD_TYPE.DRAW2 || card.type === CARD_TYPE.WILD4;
  }
  if (card.color === WILD) return true;
  if (card.color === activeColor) return true;
  if (card.type === CARD_TYPE.NUMBER && top.type === CARD_TYPE.NUMBER && card.value === top.value)
    return true;
  if (card.type !== CARD_TYPE.NUMBER && card.type === top.type) return true;
  return false;
}

export default function GameScreen({ state, actions }) {
  const { game, room, playerId } = state;
  const [pending, setPending] = useState(null); // renk seçimi bekleyen wild kart
  const [swapPending, setSwapPending] = useState(null); // P2: hedef seçimi bekleyen 7 kartı
  const [emotes, setEmotes] = useState({});      // playerId → emote (geçici balon)
  const emoteTimers = useRef({});

  // Gelen emote olaylarını dinle; her oyuncu için kısa süreli balon göster.
  useEffect(() => {
    const onEvent = (e) => {
      if (e.type !== 'emote') return;
      setEmotes((m) => ({ ...m, [e.playerId]: e.emote }));
      clearTimeout(emoteTimers.current[e.playerId]);
      emoteTimers.current[e.playerId] = setTimeout(() => {
        setEmotes((m) => { const n = { ...m }; delete n[e.playerId]; return n; });
      }, 2500);
    };
    socket.on(S2C.GAME_EVENT, onEvent);
    return () => socket.off(S2C.GAME_EVENT, onEvent);
  }, []);

  if (!game || !game.you) {
    return <div className="screen"><p>Oyun yükleniyor…</p></div>;
  }

  const myTurn = game.currentPlayerId === playerId;
  // pendingDraw>0 ise sunucuda stacking zaten açıktır; ipucu için stacking=true varsayabiliriz.
  const canPlay = (card) =>
    canPlayHint(card, game.topCard, game.activeColor, game.pendingDraw, true);

  const onPlay = (card) => {
    if (card.color === WILD) setPending(card);
    // P2: 7-0 açıkken 7 oynanırsa önce el-takası hedefi seçtir.
    else if (game.sevenZero && card.type === CARD_TYPE.NUMBER && card.value === 7) {
      setSwapPending(card);
    } else actions.playCard(card.id);
  };

  const onPickColor = (color) => {
    actions.playCard(pending.id, color);
    setPending(null);
  };

  const onPickTarget = (targetId) => {
    actions.playCard(swapPending.id, undefined, targetId);
    setSwapPending(null);
  };

  const me = game.players.find((p) => p.id === playerId);
  const canCallUno = me && me.handCount <= 2 && !me.saidUno;
  const currentName = game.players.find((p) => p.id === game.currentPlayerId)?.name || '...';

  return (
    <div className="screen game">
      <div className="game-bar">
        <span className={`turn-banner ${myTurn ? 'my-turn' : ''}`}>
          {myTurn ? '🟢 Sıra sende!' : `Sıra: ${currentName}`}
        </span>
        <button
          className="btn icon"
          onClick={() => actions.toggleSound()}
          title={state.soundOn ? 'Sesi kapat' : 'Sesi aç'}
        >
          {state.soundOn ? '🔊' : '🔇'}
        </button>
      </div>

      <CircleTable
        players={game.players}
        currentPlayerId={game.currentPlayerId}
        meId={playerId}
        ownerId={room.ownerId}
        turnDeadline={game.turnDeadline}
        turnTimerMs={game.turnTimerMs}
        emotes={emotes}
      >
        <div className="pile draw" onClick={() => myTurn && actions.drawCard()}>
          <Card faceDown />
          <span className="pile-count">{game.drawPileCount}</span>
          <span className="pile-label">Çek</span>
        </div>
        <div className="center-info">
          <div className="discard">
            {game.topCard && <Card card={game.topCard} disabled />}
          </div>
          <div className="active-color">
            <b className={`dot ${game.activeColor}`}>{TR_COLOR[game.activeColor]}</b>
          </div>
          <div className="dir">{game.direction === 1 ? '➡' : '⬅'}</div>
          {game.pendingDraw > 0 && (
            <div className="pending-draw">Birikmiş ceza: +{game.pendingDraw}</div>
          )}
        </div>
      </CircleTable>

      <div className="emote-bar">
        {EMOTES.map((em) => (
          <button key={em} className="emote-btn" onClick={() => actions.sendEmote(em)}>
            {em}
          </button>
        ))}
      </div>

      <div className="controls">
        <button className="btn" disabled={!myTurn} onClick={() => actions.drawCard()}>
          Kart Çek
        </button>
        <button className="btn" disabled={!myTurn} onClick={() => actions.passTurn()}>
          Pas
        </button>
        <button className="btn uno" disabled={!canCallUno} onClick={() => actions.callUno()}>
          UNO!
        </button>
      </div>

      <div className="my-hand-area">
        <div className="my-label">Senin elin ({game.you.hand.length})</div>
        <Hand
          cards={game.you.hand}
          canPlay={canPlay}
          onPlay={onPlay}
          myTurn={myTurn}
        />
      </div>

      {pending && (
        <ColorPicker onPick={onPickColor} onCancel={() => setPending(null)} />
      )}

      {swapPending && (
        <TargetPicker
          players={game.players}
          meId={playerId}
          onPick={onPickTarget}
          onCancel={() => setSwapPending(null)}
        />
      )}
    </div>
  );
}
