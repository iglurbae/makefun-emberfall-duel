// ai.js — rival brains. Both hands lie face-up in the Ember Court, so a
// good rival is one whose choices you can read: it estimates its tricks
// honestly (keywords included), wins as cheaply as it can, saves trump
// Crowns, ducks behind its SHIELD, and only stokes to steal a trick it would
// otherwise lose by a little. Skill blurs each decision.

import { cardStrength, legalCards, STOKE_BONUS } from './engine.js';

// How many tricks a hand is honestly worth, given trump and the open
// opposing hand: sure winners count 1, contested high cards count a share,
// and keyword ribbons add their quiet value on top.
export function estimateTricks(hand, opposingHand, trumpSuit) {
  let estimate = 0;
  for (const card of hand) {
    const beaters = opposingHand.filter((other) =>
      cardStrength(other, card.suit, trumpSuit) >
      cardStrength(card, card.suit, trumpSuit)).length;
    if (card.suit === trumpSuit) estimate += card.rank >= 7 ? 0.95 : card.rank >= 4 ? 0.6 : 0.3;
    else if (beaters === 0) estimate += 0.9;
    else if (card.rank >= 8 && beaters <= 1) estimate += 0.55;
    else if (card.rank >= 6 && beaters <= 2) estimate += 0.3;
    else estimate += 0.08;
    if (card.keyword === 'echo') estimate += 0.12;
    if (card.keyword === 'crown') estimate += 0.1;
    if (card.keyword === 'shield') estimate += 0.06;
    if (card.keyword === 'surge') estimate += 0.05;
  }
  return estimate;
}

export function chooseBid(hand, opposingHand, trumpSuit, rival, random) {
  const honest = estimateTricks(hand, opposingHand, trumpSuit);
  const blur = (random() - 0.5) * 2 * (1 - rival.skill) * 1.6;
  const bold = random() < rival.nerve * 0.3 ? 1 : 0;
  const bid = Math.round(honest + blur) + bold;
  return Math.max(0, Math.min(hand.length, bid));
}

// Pick the rival's card. When following, prefer the cheapest card that wins
// a trick worth winning, duck cheaply when the bid is already made or the
// trick is poor, and trump in only when the prize justifies the trump.
export function chooseCard(state, random) {
  const { rivalHand, playerHand, trumpSuit, led, rival, tricks, bids, embers } = state;
  const stokeCost = state.stokeCost ?? 3;
  const legal = legalCards(rivalHand, led?.card.suit ?? null);
  const needsTricks = tricks.rival < bids.rival;
  const sorted = [...legal].sort((a, b) => a.rank - b.rank);

  const blunder = () => sorted[Math.floor(random() * sorted.length)];
  if (random() > rival.skill && random() < 0.45) {
    return { card: blunder(), stoke: false, reason: 'a careless play' };
  }

  if (!led) {
    // Leading: cash sure winners first, probe with a mid card otherwise,
    // and keep the Crown of trump back while the player still holds theirs.
    // A SURGE Spark leads happily when the purse is thin — it refuels.
    const sure = sorted.filter((card) =>
      playerHand.every((other) =>
        cardStrength(other, card.suit, trumpSuit) <=
        cardStrength(card, card.suit, trumpSuit)));
    const playerHoldsTrumpCrown = playerHand.some((c) => c.suit === trumpSuit && c.rank === 9);
    const spark = sorted.find((c) => c.keyword === 'surge' && c.suit !== trumpSuit);
    if (spark && embers.rival < stokeCost && !needsTricks && random() < rival.skill) {
      return { card: spark, stoke: false, reason: 'surges to refuel' };
    }
    const pool = sure.length > 0 ? sure : sorted.filter((c) => c.rank >= 4 && c.rank <= 7);
    const choices = (pool.length > 0 ? pool : sorted)
      .filter((c) => !(playerHoldsTrumpCrown && c.suit === trumpSuit && c.rank === 9));
    const card = needsTricks
      ? choices[choices.length - 1] ?? sorted[sorted.length - 1]
      : choices[0] ?? sorted[0];
    return { card, stoke: false, reason: sure.includes(card) ? 'cashes a sure winner' : 'probes' };
  }

  const ledStrength = cardStrength(led.card, led.card.suit, trumpSuit, led.stoked);
  const winners = sorted.filter((card) =>
    cardStrength(card, led.card.suit, trumpSuit) > ledStrength);
  const trickWorth = led.card.rank + (led.card.rank === 9 ? 6 : 0);

  if (winners.length > 0 && (needsTricks || trickWorth >= 8)) {
    const card = winners[0]; // cheapest winner
    return { card, stoke: false, reason: 'wins as cheaply as possible' };
  }
  // Stoke to steal: only a skilled, nervy rival, only when close.
  const nearMiss = sorted.find((card) => {
    const plain = cardStrength(card, led.card.suit, trumpSuit);
    return plain <= ledStrength && plain + STOKE_BONUS > ledStrength && card.suit !== trumpSuit;
  });
  if (nearMiss && needsTricks && embers.rival >= stokeCost && random() < rival.skill * rival.nerve + 0.25) {
    return { card: nearMiss, stoke: true, reason: 'stokes to steal the trick' };
  }
  // Duck: a skilled rival ducks behind its SHIELD — losing raises a ward.
  // Otherwise shed the least useful card, keeping trump and Crowns.
  const shield = sorted.find((c) => c.keyword === 'shield' && c.suit !== trumpSuit);
  if (shield && rival.skill >= 0.55 && !winners.includes(shield)) {
    return { card: shield, stoke: false, reason: 'ducks behind the Shield' };
  }
  const duckPool = sorted.filter((c) => c.suit !== trumpSuit && c.rank < 9);
  const card = (duckPool.length > 0 ? duckPool : sorted)[0];
  return { card, stoke: false, reason: needsTricks ? 'cannot take this one' : 'ducks — bid already safe' };
}
