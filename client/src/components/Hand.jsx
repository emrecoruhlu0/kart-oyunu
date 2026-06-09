import Card from './Card.jsx';

/**
 * Oyuncunun kendi eli — gerçek el gibi yay/yelpaze düzeninde.
 * Her karta indeksine göre rotasyon + dikey kavis veren CSS değişkenleri geçilir
 * (--i: kartın sırası, --mid: ortanca indeks). Stil .hand.fan içinde.
 * canPlay(card) → o kart şu an oynanabilir mi.
 */
export default function Hand({ cards, canPlay, onPlay, myTurn }) {
  const n = cards.length;
  const mid = (n - 1) / 2; // ortanca indeks (tek/çift fark etmez)
  return (
    <div className="hand fan" style={{ '--n': n }}>
      {cards.map((card, i) => {
        const playable = myTurn && canPlay(card);
        return (
          <div
            key={card.id}
            className="fan-slot"
            style={{ '--i': i, '--off': i - mid }}
          >
            <Card
              card={card}
              disabled={!playable}
              onClick={() => playable && onPlay(card)}
            />
          </div>
        );
      })}
    </div>
  );
}
