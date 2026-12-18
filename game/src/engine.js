// engine.js — pure Verdant Vault rules: dealing, trick strength, suit powers,
// rank keywords, bid settlement and damage. No DOM here, so the rules can
// be unit-tested in Node exactly as the browser runs them.

import { buildDeck, shuffle, sortHand } from './cards.js';

export const HAND_SIZE = 7;
export const PLAYER_LIFE = 24;
export const STOKE_COST = 3;
export const STOKE_BONUS = 4;
export const MULLIGAN_COST = 2;
export const SURGE_EMBERS = 2; // ⚡ SURGE (rank 1): embers on play
export const SHIELD_WARD = 3; // ⛨ SHIELD (rank 8): ward when it loses
export const CROWN_TAX = 1; // ♛ CROWN (rank 9): bonus damage on a win

// Deal a hand: seven cards each, the next card turned face-up sets trump,
// and the rest of the deck stays for mulligans.
export function dealHand(random) {
  const deck = shuffle(buildDeck(), random);
  const playerHand = deck.slice(0, HAND_SIZE);
  const rivalHand = deck.slice(HAND_SIZE, HAND_SIZE * 2);
  const trumpCard = deck[HAND_SIZE * 2];
  const rest = deck.slice(HAND_SIZE * 2 + 1);
  return {
    playerHand: sortHand(playerHand, trumpCard.suit),
    rivalHand: sortHand(rivalHand, trumpCard.suit),
    trumpCard,
    trumpSuit: trumpCard.suit,
    deck: rest,
  };
}

// Trick strength: trump beats the led suit beats everything else; a stoked
// card adds its bonus on top. Off-suit non-trump can never take a trick.
export function cardStrength(card, ledSuit, trumpSuit, stoked = false) {
  let strength = card.rank;
  if (card.suit === trumpSuit) strength += 20;
  else if (card.suit !== ledSuit) strength -= 20;
  if (stoked) strength += STOKE_BONUS;
  return strength;
}

export function trickWinner(lead, follow, trumpSuit) {
  // lead/follow: { who, card, stoked }
  const leadStrength = cardStrength(lead.card, lead.card.suit, trumpSuit, lead.stoked);
  const followStrength = cardStrength(follow.card, lead.card.suit, trumpSuit, follow.stoked);
  return followStrength > leadStrength ? follow : lead;
}

// Follow-suit rule: if you hold the led suit you must play it.
export function legalCards(hand, ledSuit) {
  if (!ledSuit) return [...hand];
  const following = hand.filter((c) => c.suit === ledSuit);
  return following.length > 0 ? following : [...hand];
}

// What winning a trick with this suit does, described for the log and
// applied by applySuitPower to a { life, ward, embers, score } duellist.
// Relic bonuses ride in through opts: Rain Charm deepens Water, Bloom Lens
// sweetens Pollinate. ECHO simply calls this twice.
export function suitPower(suit, opts = {}) {
  const mend = 1 + (opts.mendBonus ?? 0);
  const gather = 2 + (opts.gatherBonus ?? 0);
  return {
    ember: { kind: 'burn', amount: 1, label: 'SCORCH −1 life' },
    tide: { kind: 'mend', amount: mend, label: `WATER +${mend} life` },
    thorn: { kind: 'ward', amount: 2, label: 'ROOT +2 ward' },
    star: { kind: 'gather', amount: gather, label: `POLLINATE +${gather} pollen` },
  }[suit];
}

export function applySuitPower(winner, loser, suit, maxLife, opts = {}) {
  const power = suitPower(suit, opts);
  if (power.kind === 'burn') dealDamage(loser, power.amount);
  if (power.kind === 'mend') winner.life = Math.min(maxLife, winner.life + power.amount);
  if (power.kind === 'ward') winner.ward += power.amount;
  if (power.kind === 'gather') {
    winner.embers += power.amount;
    winner.score += 15;
  }
  return power;
}

// Wards soak damage before life does.
export function dealDamage(duellist, amount) {
  const soaked = Math.min(duellist.ward, amount);
  duellist.ward -= soaked;
  duellist.life -= amount - soaked;
  return { soaked, through: amount - soaked };
}

// Bid settlement: an exact bid wounds the other duellist for 3 + bid and
// scores; a missed bid wounds the bidder for the miss plus 2. Both bids
// settle, so a hand can hurt both sides — bidding is the real duel.
export function settleBid(bid, tricks, opts = {}) {
  if (bid === tricks) {
    return {
      exact: true, damageToOther: 3 + bid, damageToSelf: 0,
      score: 50 + bid * 10 + (opts.scoreBonus ?? 0),
    };
  }
  const miss = Math.abs(bid - tricks);
  return { exact: false, damageToOther: 0, damageToSelf: miss + 2, score: 0 };
}

export function trickScore(card) {
  return 10 + card.rank + (card.rank === 9 ? 25 : 0);
}
