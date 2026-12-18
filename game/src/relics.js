// relics.js — the relic draft. Winning a campaign duel lets you claim one
// of three relics; owned relics bend every later duel (more life, cheaper
// stokes, deeper mending...). Quick and Daily duels lend you one random
// relic for that duel only, and every rival from Pip up carries a signature
// relic of their own, shown on the table so you can play around it.

export const RELICS = [
  {
    id: 'ember-heart', name: 'Ember Heart', rarity: 'common', colour: '#ff7a2f',
    text: '+4 max life in every duel (24 → 28).',
    flavour: 'It beats a little faster near a winning table.',
  },
  {
    id: 'gilded-purse', name: 'Gilded Purse', rarity: 'common', colour: '#e0a100',
    text: 'Start every hand with at least 5 embers.',
    flavour: 'Stoke early, stoke often, apologise never.',
  },
  {
    id: 'thorn-sigil', name: 'Thorn Sigil', rarity: 'common', colour: '#58d977',
    text: 'Begin every duel behind a +4 ward.',
    flavour: 'The first blow lands on green glass.',
  },
  {
    id: 'stoke-forge', name: 'Stoke Forge', rarity: 'common', colour: '#ff9a3d',
    text: 'Stoke costs 2 embers instead of 3.',
    flavour: 'Every flame leans toward it.',
  },
  {
    id: 'tide-charm', name: 'Tide Charm', rarity: 'rare', colour: '#2fb7ff',
    text: 'Tide Mend heals +1 extra — Echo doubles that too.',
    flavour: 'The ninth wave, bottled.',
  },
  {
    id: 'star-lens', name: 'Star Lens', rarity: 'rare', colour: '#ffd23f',
    text: 'Star Gather finds +1 ember; exact bids score +40.',
    flavour: 'For reading tonight in the embers.',
  },
  {
    id: 'crownbrand', name: 'Crownbrand', rarity: 'rare', colour: '#f5b921',
    text: 'Your Crown tax deals 2 bonus damage instead of 1.',
    flavour: 'Royalty, enforced.',
  },
  {
    id: 'second-wind', name: 'Second Wind', rarity: 'rare', colour: '#7dd3fc',
    text: 'Mulligan is free, once every hand.',
    flavour: 'Regret, refunded.',
  },
];

export function relicById(id) {
  return RELICS.find((r) => r.id === id) ?? null;
}

// Offer `count` relics the player does not own yet. When the cabinet is
// full the draft offers an Ember Feast instead, so a win always pays out.
export function draftChoices(ownedIds, random, count = 3) {
  const pool = RELICS.filter((r) => !ownedIds.includes(r.id)).map((r) => r.id);
  const picks = [];
  while (picks.length < count && pool.length > 0) {
    picks.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
  }
  while (picks.length < count) picks.push('ember-feast');
  return picks;
}

export const FEAST = {
  id: 'ember-feast', name: 'Ember Feast', rarity: 'feast', colour: '#ff7a2f',
  text: '+150 score, served immediately.',
  flavour: 'Your cabinet is full. Eat the evidence.',
};

export function draftOption(id) {
  return id === 'ember-feast' ? FEAST : relicById(id);
}

// Inline SVG relic art — geometric, original, no image files.
export function relicArt(id, sizeClass = '') {
  const relic = draftOption(id);
  const colour = relic?.colour ?? '#ffd9a0';
  const shapes = {
    'ember-heart': '<path d="M50 86 C18 60 12 40 24 26 C36 13 50 22 50 34 C50 22 64 13 76 26 C88 40 82 60 50 86Z" fill="C"/><path d="M50 74 C50 58 50 46 50 36 M50 52 C42 46 36 46 30 50 M50 58 C58 52 64 52 70 56" stroke="#ffe9b0" stroke-width="5" fill="none" stroke-linecap="round"/>',
    'gilded-purse': '<circle cx="50" cy="54" r="34" fill="C"/><circle cx="50" cy="54" r="25" fill="none" stroke="#fff3d6" stroke-width="4"/><polygon points="50,38 55,49 67,49 57,57 61,69 50,61 39,69 43,57 33,49 45,49" fill="#fff3d6"/><path d="M38 22 Q50 12 62 22" stroke="C" stroke-width="7" fill="none" stroke-linecap="round"/>',
    'thorn-sigil': '<path d="M88 12 C44 16 16 44 12 88 C56 84 84 56 88 12Z" fill="C"/><path d="M20 80 C38 56 58 36 82 20" stroke="#eaffea" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="50" cy="50" r="7" fill="#eaffea"/>',
    'stoke-forge': '<path d="M50 6 C60 24 76 32 76 54 A26 26 0 1 1 24 54 C24 36 40 28 50 6Z" fill="C"/><path d="M50 36 C55 46 62 50 62 60 A12 12 0 1 1 38 60 C38 50 45 46 50 36Z" fill="#ffe9b0"/><path d="M18 92 H82" stroke="C" stroke-width="7" stroke-linecap="round"/>',
    'tide-charm': '<path d="M50 6 C64 34 84 50 84 67 A34 34 0 1 1 16 67 C16 50 36 34 50 6Z" fill="C"/><path d="M26 68 Q38 58 50 68 T74 68" stroke="#eaf7ff" stroke-width="6" fill="none" stroke-linecap="round"/><circle cx="50" cy="30" r="6" fill="#eaf7ff"/>',
    'star-lens': '<circle cx="44" cy="44" r="30" fill="none" stroke="C" stroke-width="8"/><polygon points="44,24 49,38 64,38 52,47 56,62 44,53 32,62 36,47 24,38 39,38" fill="C"/><path d="M66 66 L88 88" stroke="C" stroke-width="10" stroke-linecap="round"/>',
    crownbrand: '<polygon points="14,78 10,34 34,52 50,22 66,52 90,34 86,78" fill="C"/><rect x="14" y="78" width="72" height="10" rx="4" fill="C"/><circle cx="50" cy="62" r="7" fill="#fff3d6"/><circle cx="28" cy="66" r="5" fill="#fff3d6"/><circle cx="72" cy="66" r="5" fill="#fff3d6"/>',
    'second-wind': '<path d="M18 38 Q52 22 72 38 Q86 50 74 60 Q64 68 56 58" stroke="C" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M14 62 Q44 50 62 62 Q74 71 64 80 Q55 87 48 79" stroke="C" stroke-width="8" fill="none" stroke-linecap="round" opacity=".75"/><path d="M22 84 Q40 78 54 84" stroke="C" stroke-width="7" fill="none" stroke-linecap="round" opacity=".5"/>',
    'ember-feast': '<circle cx="50" cy="58" r="30" fill="C"/><path d="M50 30 C50 20 56 12 66 10 C66 22 58 29 50 30Z" fill="#58d977"/><path d="M50 30 V22" stroke="#7a4a21" stroke-width="6" stroke-linecap="round"/><ellipse cx="38" cy="48" rx="8" ry="12" fill="#fff3d6" opacity=".55" transform="rotate(-18 38 48)"/>',
  };
  const body = (shapes[id] ?? shapes['ember-feast']).split('"C"').join(`"${colour}"`);
  return `<svg class="relic-art ${sizeClass}" viewBox="0 0 100 100" aria-hidden="true">`
    + `<circle cx="50" cy="50" r="48" fill="rgba(255,244,220,.92)"/>`
    + `<circle cx="50" cy="50" r="48" fill="none" stroke="${colour}" stroke-width="2.5" opacity=".65"/>`
    + `${body}</svg>`;
}
