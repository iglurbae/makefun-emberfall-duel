// cards.js — the four Verdant Vault suits, the 36-card deck, rank keywords
// and card art. Suits are told apart by colour AND shape: a sun, a raindrop,
// a fern frond and a bloom, each with its own power when it wins a trick.
// Four ranks carry a keyword ribbon printed on the card face, so the whole
// glasshouse table can read the danger before a card is ever played.

export const SUITS = {
  ember: {
    id: 'ember', name: 'Sun', glyph: '☀', colour: '#e8762d', deep: '#9a3d0e', tint: '#ffe8d2',
    power: 'Scorch', powerText: 'winning a Sun trick scorches the rival for 1 life',
  },
  tide: {
    id: 'tide', name: 'Rain', glyph: '●', colour: '#2e9fd8', deep: '#0d5a86', tint: '#d9f0fc',
    power: 'Water', powerText: 'winning a Rain trick waters you back 1 life',
  },
  thorn: {
    id: 'thorn', name: 'Fern', glyph: '❦', colour: '#3da35d', deep: '#14532d', tint: '#dcf2e2',
    power: 'Root', powerText: 'winning a Fern trick roots a 2-point ward',
  },
  star: {
    id: 'star', name: 'Bloom', glyph: '✿', colour: '#d94f7a', deep: '#8e2547', tint: '#fbe0ea',
    power: 'Pollinate', powerText: 'winning a Bloom trick gathers 2 pollen and 15 score',
  },
};

export const SUIT_IDS = Object.keys(SUITS);

// Rank names run Seed (1) to Crown (9); the Crown of trump is the loudest
// card on the table and the Sprout (2) is the classic cheap sacrifice.
export const RANK_NAMES = {
  1: 'Seed', 2: 'Sprout', 3: 'Sapling', 4: 'Trellis', 5: 'Weaver',
  6: 'Standard', 7: 'Mirror', 8: 'Tempest', 9: 'Crown',
};

// Keywords: printed ribbons with real rules, resolved by engine/main.
// SURGE refuels you for playing your smallest card, ECHO repeats a suit
// power, SHIELD pays a ward when it loses, CROWN taxes the loser.
export const KEYWORDS = {
  1: {
    id: 'surge', name: 'SURGE', icon: '⚡', colour: '#b45309', bg: '#fde68a',
    text: '+2 pollen the moment you play it',
  },
  7: {
    id: 'echo', name: 'ECHO', icon: '◉', colour: '#5b21b6', bg: '#ddd6fe',
    text: 'winning repeats the suit power twice',
  },
  8: {
    id: 'shield', name: 'SHIELD', icon: '⛨', colour: '#1e40af', bg: '#bfdbfe',
    text: 'losing with it raises a +3 ward',
  },
  9: {
    id: 'crown', name: 'CROWN', icon: '♛', colour: '#713f12', bg: '#fde047',
    text: 'winning deals 1 bonus damage',
  },
};

export function keywordOf(card) {
  return KEYWORDS[card.rank] ?? null;
}

export function makeCard(suit, rank) {
  return {
    id: `${suit}-${rank}`, suit, rank,
    name: `${RANK_NAMES[rank]} of ${SUITS[suit].name}s`,
    keyword: KEYWORDS[rank]?.id ?? null,
  };
}

export function buildDeck() {
  const deck = [];
  for (const suit of SUIT_IDS) {
    for (let rank = 1; rank <= 9; rank += 1) deck.push(makeCard(suit, rank));
  }
  return deck;
}

// Deterministic seeded shuffle (mulberry32) so the Daily Bloom and the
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

// Inline SVG suit art — no image files, no network, scales cleanly. Each
// emblem sits on a soft disc with a highlight so it reads at hand size.
export function suitArt(suitId, sizeClass = '') {
  const suit = SUITS[suitId];
  const shapes = {
    ember: '<g stroke="COLOUR" stroke-width="7" stroke-linecap="round"><path d="M50 4 V18 M50 82 V96 M4 50 H18 M82 50 H96 M17 17 L27 27 M73 73 L83 83 M83 17 L73 27 M27 73 L17 83"/></g><circle cx="50" cy="50" r="24" fill="COLOUR"/><circle cx="50" cy="50" r="16" fill="#ffd9a0"/><circle cx="44" cy="44" r="6" fill="#fff3d6"/>',
    tide: '<path d="M50 4 C64 34 86 50 86 68 A36 36 0 1 1 14 68 C14 50 36 34 50 4Z" fill="COLOUR"/><path d="M24 68 Q37 57 50 68 T76 68" stroke="#eaf7ff" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M30 80 Q42 71 54 80 T78 80" stroke="#bfe9ff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".8"/>',
    thorn: '<path d="M88 12 C44 16 16 44 12 88 C56 84 84 56 88 12Z" fill="COLOUR"/><path d="M20 80 C38 56 58 36 82 20" stroke="#eaffea" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M38 62 L30 48 M54 46 L46 32 M68 32 L62 20" stroke="#eaffea" stroke-width="4" stroke-linecap="round" opacity=".75"/>',
    star: '<g fill="COLOUR"><circle cx="50" cy="24" r="17"/><circle cx="75" cy="42" r="17"/><circle cx="65" cy="71" r="17"/><circle cx="35" cy="71" r="17"/><circle cx="25" cy="42" r="17"/></g><circle cx="50" cy="50" r="14" fill="#ffd23f"/><circle cx="50" cy="50" r="7" fill="#fff3c4"/>',
  };
  const body = shapes[suitId].split('COLOUR').join(suit.colour);
  return `<svg class="suit-art ${sizeClass}" viewBox="0 0 100 100" aria-hidden="true">`
    + `<circle cx="50" cy="52" r="47" fill="${suit.tint}"/>`
    + `<circle cx="50" cy="52" r="47" fill="none" stroke="${suit.colour}" stroke-width="2.5" opacity=".55"/>`
    + `${body}</svg>`;
}
