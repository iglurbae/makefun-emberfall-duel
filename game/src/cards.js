// cards.js — the four Emberfall suits, the 36-card deck, card names and art.
// Original suits told apart by colour AND shape: a flame, a droplet, a leaf
// and a star, each with its own power when it wins a trick.

export const SUITS = {
  ember: {
    id: 'ember', name: 'Ember', glyph: '▲', colour: '#ff7a2f', deep: '#8f2d0c',
    power: 'Burn', powerText: 'winning an Ember trick singes the rival for 1 life',
  },
  tide: {
    id: 'tide', name: 'Tide', glyph: '●', colour: '#2fb7ff', deep: '#0c4a7a',
    power: 'Mend', powerText: 'winning a Tide trick mends 1 life',
  },
  thorn: {
    id: 'thorn', name: 'Thorn', glyph: '❦', colour: '#58d977', deep: '#14532a',
    power: 'Ward', powerText: 'winning a Thorn trick raises a 2-point ward',
  },
  star: {
    id: 'star', name: 'Star', glyph: '★', colour: '#ffd23f', deep: '#7a5200',
    power: 'Gather', powerText: 'winning a Star trick gathers 2 embers and 15 score',
  },
};

export const SUIT_IDS = Object.keys(SUITS);

// Rank names run Spark (1) to Crown (9); the Crown of trump is the loudest
// card on the table and the Kindling (2) is the classic cheap sacrifice.
export const RANK_NAMES = {
  1: 'Spark', 2: 'Kindling', 3: 'Drifter', 4: 'Lantern', 5: 'Weaver',
  6: 'Banner', 7: 'Mirror', 8: 'Storm', 9: 'Crown',
};

export function makeCard(suit, rank) {
  return { id: `${suit}-${rank}`, suit, rank, name: `${RANK_NAMES[rank]} of ${SUITS[suit].name}s` };
}

export function buildDeck() {
  const deck = [];
  for (const suit of SUIT_IDS) {
    for (let rank = 1; rank <= 9; rank += 1) deck.push(makeCard(suit, rank));
  }
  return deck;
}

// Deterministic seeded shuffle (mulberry32) so the Daily Ember and the
// screenshot scenes deal the same hand every time they are opened.
export function seededRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(deck, random) {
  const cards = [...deck];
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

export function sortHand(hand, trumpSuit) {
  const order = [trumpSuit, ...SUIT_IDS.filter((s) => s !== trumpSuit)];
  return [...hand].sort((a, b) =>
    order.indexOf(a.suit) - order.indexOf(b.suit) || b.rank - a.rank);
}

// Inline SVG suit art — no image files, no network, scales cleanly.
export function suitArt(suitId, sizeClass = '') {
  const suit = SUITS[suitId];
  const shapes = {
    ember: '<path d="M50 4 C62 28 86 38 86 66 A36 36 0 1 1 14 66 C14 42 34 30 50 4Z" fill="COLOUR"/><path d="M50 38 C58 52 68 58 68 72 A18 18 0 1 1 32 72 C32 58 42 52 50 38Z" fill="#ffe9b0"/>',
    tide: '<path d="M50 4 C64 34 86 50 86 68 A36 36 0 1 1 14 68 C14 50 36 34 50 4Z" fill="COLOUR"/><path d="M26 70 Q38 60 50 70 T74 70" stroke="#eaf7ff" stroke-width="6" fill="none" stroke-linecap="round"/>',
    thorn: '<path d="M88 12 C44 16 16 44 12 88 C56 84 84 56 88 12Z" fill="COLOUR"/><path d="M20 80 C38 56 58 36 82 20" stroke="#eaffea" stroke-width="6" fill="none" stroke-linecap="round"/>',
    star: '<polygon points="50,4 61,38 97,38 68,59 79,94 50,72 21,94 32,59 3,38 39,38" fill="COLOUR" stroke="#fff3c4" stroke-width="3" stroke-linejoin="round"/>',
  };
  const body = shapes[suitId].split('COLOUR').join(suit.colour);
  return `<svg class="suit-art ${sizeClass}" viewBox="0 0 100 100" aria-hidden="true">${body}</svg>`;
}
