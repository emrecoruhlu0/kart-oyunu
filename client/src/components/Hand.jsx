import Card from './Card.jsx';

/** Oyuncunun kendi eli. canPlay(card) → o kart şu an oynanabilir mi. */
export default function Hand({ cards, canPlay, onPlay, myTurn }) {
  return (
    <div className="hand">
      {cards.map((card) => {
        const playable = myTurn && canPlay(card);
        return (
          <Card
            key={card.id}
            card={card}
            disabled={!playable}
            onClick={() => playable && onPlay(card)}
          />
        );
      })}
    </div>
  );
}
