import { useEffect, useMemo, useRef, useState } from 'react';
import { CARD_TYPE, S2C } from '../../../shared/events.js';
import { isPlayable } from '../../../shared/playable.js';
import { socket } from '../socket.js';
import { sortHand } from '../sortHand.js';
import Card from '../components/Card.jsx';
import Hand from '../components/Hand.jsx';
import CircleTable from '../components/CircleTable.jsx';
import ColorPicker from '../components/ColorPicker.jsx';
import TargetPicker from '../components/TargetPicker.jsx';

const TR_COLOR = { red: 'Kırmızı', green: 'Yeşil', blue: 'Mavi', yellow: 'Sarı', wild: '—' };
const EMOTES = ['👍', '😂', '😮', '😡', '🎉', '😢'];
const SORT_KEY = 'kart-oyunu-sort';

export default function GameScreen({ state, actions }) {
  const { game, room, playerId } = state;
  const [pending, setPending] = useState(null);
  const [swapPending, setSwapPending] = useState(null);
  const [giftPending, setGiftPending] = useState(null);
  const [emotes, setEmotes] = useState({});
  const [sortMode, setSortMode] = useState(() => {
    try { return localStorage.getItem(SORT_KEY) || 'none'; } catch { return 'none'; }
  });
  const [flyKey, setFlyKey] = useState(0);
  const emoteTimers = useRef({});
  const prevTopId = useRef(null);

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

  useEffect(() => {
    const id = game?.topCard?.id;
    if (id && prevTopId.current && id !== prevTopId.current) {
      setFlyKey((k) => k + 1);
    }
    prevTopId.current = id ?? null;
  }, [game?.topCard?.id]);

  // Hook'lar koşulsuz çağrılmalı (Rules of Hooks) → erken return'den ÖNCE.
  // game henüz yokken güvenli boş el ile çalışır.
  const sortedHand = useMemo(
    () => sortHand(game?.you?.hand || [], sortMode),
    [game?.you?.hand, sortMode],
  );

  if (!game || !game.you) {
    return <div className="screen"><p>Oyun yükleniyor…</p></div>;
  }

  const rules = game.rules || {};
  const myTurn = game.currentPlayerId === playerId;
  const canPlay = (card) =>
    myTurn && isPlayable(card, game.topCard, game.activeColor, game.pendingDraw, rules);

  const setSort = (mode) => {
    setSortMode(mode);
    try { localStorage.setItem(SORT_KEY, mode); } catch { /* yoksay */ }
  };

  const onPlay = (card) => {
    if (card.type === CARD_TYPE.GIFT) {
      setGiftPending({ card, targetId: null });
    } else if (game.sevenZero && card.type === CARD_TYPE.NUMBER && card.value === 7) {
      setSwapPending(card);
    } else if (card.type === CARD_TYPE.WILD || card.type === CARD_TYPE.WILD4) {
      setPending(card);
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

  const onPickGiftTarget = (targetId) => {
    setGiftPending((g) => ({ ...g, targetId }));
  };

  const onPickGiftCard = (giftCard) => {
    actions.playCard(giftPending.card.id, undefined, giftPending.targetId, giftCard.id);
    setGiftPending(null);
  };

  const me = game.players.find((p) => p.id === playerId);
  const canCallUno = me && me.handCount === 2 && !me.saidUno;
  // Çekme gerekiyor: sıra sende ve elinde oynanabilir kart yok → deste/buton vurgulanır.
  const mustDraw = myTurn && !sortedHand.some(canPlay);
  const unoPenaltyOn = rules.unoPenalty !== false;
  const catchable = game.players.filter(
    (p) => p.id !== playerId && p.handCount === 1 && !p.saidUno,
  );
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
        <div
          className={`pile draw ${mustDraw ? 'must-draw' : ''}`}
          onClick={() => myTurn && actions.drawCard()}
        >
          <Card faceDown />
          <span className="pile-count">{game.drawPileCount}</span>
          <span className="pile-label">Çek</span>
        </div>
        <div className="center-info">
          <div className="discard">
            {game.topCard && (
              <Card
                key={flyKey}
                card={game.topCard}
                disabled
                className="card-fly-in"
              />
            )}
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

      {unoPenaltyOn && catchable.length > 0 && (
        <div className="catch-uno-bar">
          {catchable.map((p) => (
            <button
              key={p.id}
              className="btn small catch-uno"
              onClick={() => actions.catchUno(p.id)}
            >
              {p.name} UNO demedi!
            </button>
          ))}
        </div>
      )}

      <div className="emote-bar">
        {EMOTES.map((em) => (
          <button key={em} className="emote-btn" onClick={() => actions.sendEmote(em)}>
            {em}
          </button>
        ))}
      </div>

      {mustDraw && (
        <div className="draw-hint">Oynayacak kartın yok — desteden çek 👈</div>
      )}

      <div className="controls">
        <button
          className={`btn ${mustDraw ? 'draw-cta' : ''}`}
          disabled={!myTurn}
          onClick={() => actions.drawCard()}
        >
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
        <div className="hand-toolbar">
          <span className="my-label">Senin elin ({game.you.hand.length})</span>
          <div className="sort-btns">
            <button
              className={`btn tiny ${sortMode === 'color' ? 'primary' : ''}`}
              onClick={() => setSort(sortMode === 'color' ? 'none' : 'color')}
            >
              Renk
            </button>
            <button
              className={`btn tiny ${sortMode === 'type' ? 'primary' : ''}`}
              onClick={() => setSort(sortMode === 'type' ? 'none' : 'type')}
            >
              Tip
            </button>
          </div>
        </div>
        <Hand
          cards={sortedHand}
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

      {giftPending && !giftPending.targetId && (
        <TargetPicker
          title="Hediye: kime?"
          players={game.players}
          meId={playerId}
          onPick={onPickGiftTarget}
          onCancel={() => setGiftPending(null)}
        />
      )}

      {giftPending && giftPending.targetId && (
        <div className="modal-overlay" onClick={() => setGiftPending(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Hangi kartı vereceksin?</h3>
            <div className="gift-card-grid">
              {game.you.hand
                .filter((c) => c.id !== giftPending.card.id)
                .map((c) => (
                  <Card key={c.id} card={c} small onClick={() => onPickGiftCard(c)} />
                ))}
            </div>
            <button className="btn ghost" onClick={() => setGiftPending(null)}>Vazgeç</button>
          </div>
        </div>
      )}
    </div>
  );
}
