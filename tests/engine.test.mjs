// Emberfall Duel rules tests — run with `node --test tests/`.
// The engine, cards, relics and AI are pure modules, so Node exercises
// exactly the code the browser runs.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildDeck, makeCard, keywordOf, seededRandom } from '../game/src/cards.js';
import {
  dealHand, trickWinner, legalCards, applySuitPower, dealDamage, settleBid,
} from '../game/src/engine.js';
import { RELICS, draftChoices } from '../game/src/relics.js';
import { estimateTricks, chooseBid, chooseCard } from '../game/src/ai.js';
import { RIVALS } from '../game/src/rivals.js';

test('deck is 36 unique cards, four suits of nine', () => {
  const deck = buildDeck();
  assert.equal(deck.length, 36);
  assert.equal(new Set(deck.map((c) => c.id)).size, 36);
});

test('keyword ribbons ride on ranks 1, 7, 8 and 9 only', () => {
  assert.equal(keywordOf(makeCard('ember', 1)).id, 'surge');
  assert.equal(keywordOf(makeCard('tide', 7)).id, 'echo');
  assert.equal(keywordOf(makeCard('thorn', 8)).id, 'shield');
  assert.equal(keywordOf(makeCard('star', 9)).id, 'crown');
  for (const rank of [2, 3, 4, 5, 6]) assert.equal(keywordOf(makeCard('star', rank)), null);
});

test('deal gives seven each, a trump card and a 21-card deck', () => {
  const dealt = dealHand(seededRandom(42));
  assert.equal(dealt.playerHand.length, 7);
  assert.equal(dealt.rivalHand.length, 7);
  assert.equal(dealt.deck.length, 21);
  const ids = [...dealt.playerHand, ...dealt.rivalHand, dealt.trumpCard, ...dealt.deck]
    .map((c) => c.id);
  assert.equal(new Set(ids).size, 36);
});

test('trump beats the led suit, off-suit never wins, stoke adds 4', () => {
  const lead = { who: 'foe', card: makeCard('tide', 9), stoked: false };
  const trumped = { who: 'player', card: makeCard('ember', 2), stoked: false };
  assert.equal(trickWinner(lead, trumped, 'ember').who, 'player');
  const offSuit = { who: 'player', card: makeCard('star', 9), stoked: false };
  assert.equal(trickWinner(lead, offSuit, 'ember').who, 'foe');
  const lowLead = { who: 'foe', card: makeCard('tide', 6), stoked: false };
  const stoked = { who: 'player', card: makeCard('tide', 3), stoked: true };
  assert.equal(trickWinner(lowLead, stoked, 'ember').who, 'player');
});

test('follow-suit is enforced when the led suit is held', () => {
  const hand = [makeCard('tide', 3), makeCard('ember', 9)];
  assert.deepEqual(legalCards(hand, 'tide').map((c) => c.id), ['tide-3']);
  assert.equal(legalCards(hand, 'star').length, 2);
  assert.equal(legalCards(hand, null).length, 2);
});

test('suit powers apply, relic bonuses deepen Mend and Gather', () => {
  const winner = { life: 10, maxLife: 24, ward: 0, embers: 1, score: 0 };
  const loser = { life: 10, maxLife: 24, ward: 1, embers: 0, score: 0 };
  applySuitPower(winner, loser, 'ember', 24); // burn, soaked by ward
  assert.equal(loser.life, 10);
  assert.equal(loser.ward, 0);
  applySuitPower(winner, loser, 'tide', 24, { mendBonus: 1 }); // Tide Charm
  assert.equal(winner.life, 12);
  applySuitPower(winner, loser, 'tide', 24, { mendBonus: 1 }); // ECHO second call
  assert.equal(winner.life, 14);
  applySuitPower(winner, loser, 'star', 24, { gatherBonus: 1 }); // Star Lens
  assert.equal(winner.embers, 4);
  assert.equal(winner.score, 15);
  applySuitPower(winner, loser, 'thorn', 24);
  assert.equal(winner.ward, 2);
});

test('wards soak damage before life', () => {
  const side = { life: 10, ward: 3 };
  assert.deepEqual(dealDamage(side, 5), { soaked: 3, through: 2 });
  assert.equal(side.life, 8);
  assert.equal(side.ward, 0);
});

test('bid settlement: exact wounds the rival, a miss wounds the bidder', () => {
  assert.deepEqual(settleBid(4, 4), { exact: true, damageToOther: 7, damageToSelf: 0, score: 90 });
  assert.equal(settleBid(4, 4, { scoreBonus: 40 }).score, 130); // Star Lens
  assert.deepEqual(settleBid(4, 2), { exact: false, damageToOther: 0, damageToSelf: 4, score: 0 });
  assert.equal(settleBid(0, 0).damageToOther, 3);
});

test('relic draft offers three unowned relics, feast when cabinet is full', () => {
  const random = seededRandom(7);
  const picks = draftChoices(['ember-heart', 'stoke-forge'], random);
  assert.equal(picks.length, 3);
  assert.equal(new Set(picks).size, 3);
  assert.ok(!picks.includes('ember-heart'));
  const all = RELICS.map((r) => r.id);
  assert.deepEqual(draftChoices(all, random), ['ember-feast', 'ember-feast', 'ember-feast']);
  const nearlyAll = all.slice(0, -1);
  const last = draftChoices(nearlyAll, random);
  assert.equal(last[0], all[all.length - 1]);
  assert.deepEqual(last.slice(1), ['ember-feast', 'ember-feast']);
});

test('every rival carries a real signature relic', () => {
  for (const rival of RIVALS) {
    assert.ok(RELICS.some((r) => r.id === rival.relic), `${rival.id} relic`);
  }
});

test('AI bids inside 0..7 and always plays a legal card', () => {
  const random = seededRandom(20261218);
  for (const rival of RIVALS) {
    for (let trial = 0; trial < 40; trial += 1) {
      const dealt = dealHand(random);
      const bid = chooseBid(dealt.rivalHand, dealt.playerHand, dealt.trumpSuit, rival, random);
      assert.ok(bid >= 0 && bid <= 7);
      const estimate = estimateTricks(dealt.rivalHand, dealt.playerHand, dealt.trumpSuit);
      assert.ok(estimate >= 0 && estimate <= 8);
      const led = { card: dealt.playerHand[0], stoked: false };
      const choice = chooseCard({
        rivalHand: dealt.rivalHand, playerHand: dealt.playerHand,
        trumpSuit: dealt.trumpSuit, led, rival,
        tricks: { rival: 1 }, bids: { rival: bid },
        embers: { rival: 5 }, stokeCost: 2,
      }, random);
      const legal = legalCards(dealt.rivalHand, led.card.suit).map((c) => c.id);
      assert.ok(legal.includes(choice.card.id), `${rival.id} played illegal ${choice.card.id}`);
    }
  }
});
