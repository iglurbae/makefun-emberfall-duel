// main.js — Emberfall Duel state machine: title + campaign map, quick and
// daily duels, bidding, trick play against the rival brain, keyword and
// relic resolution, the relic draft between rivals, settlement, badges,
// keyboard + mouse input, and deterministic screenshot scenes.

import { makeCard, seededRandom, sortHand, SUITS } from './cards.js';
import { RIVALS, rivalById } from './rivals.js';
import {
  dealHand, trickWinner, legalCards, applySuitPower, dealDamage,
  settleBid, trickScore, PLAYER_LIFE, STOKE_COST, MULLIGAN_COST,
  SURGE_EMBERS, SHIELD_WARD, CROWN_TAX,
} from './engine.js';
import { RELICS, relicById, draftChoices } from './relics.js';
import { chooseBid, chooseCard, estimateTricks } from './ai.js';
import { sounds, setMuted } from './audio.js';
import { loadProgress, saveProgress, unlockBadge } from './achievements.js';
import { renderTitle, renderTable, renderDraft, renderEnd } from './render.js';

const stage = document.getElementById('stage');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

const state = {
  screen: 'title', overlay: null, mode: 'campaign', rival: RIVALS[0], rivalIndex: 0,
  progress: loadProgress(), muted: false, banner: null, toast: null, log: [],
  player: freshDuellist(PLAYER_LIFE), foe: freshDuellist(20),
  playerHand: [], rivalHand: [], trumpCard: makeCard('ember', 9), trumpSuit: 'ember',
  deck: [], deckCount: 0, bids: { player: null, foe: null }, tricks: { player: 0, foe: 0 },
  handNo: 1, trickNo: 1, phase: 'bid', turn: 'player', table: { player: null, foe: null },
  trickWinner: null, selected: 0, stokeArmed: false, mulliganArmed: false, mulliganUsed: false,
  justDealt: false, suggestedBid: 3, settlement: null, result: null, counted: false,
  relics: [], draftChoices: [], claimedRelic: null, canClaim: false, floatLabel: null,
  bidStreak: 0,
  stokeCost: STOKE_COST, foeStokeCost: STOKE_COST, mulliganCost: MULLIGAN_COST,
  random: Math.random,
};
let timers = [];

function freshDuellist(life) {
  return { life, maxLife: life, ward: 0, embers: 3, score: 0 };
}

function later(fn, ms) {
  if (SHOT) return;
  timers.push(setTimeout(fn, ms));
}
function clearTimers() { timers.forEach(clearTimeout); timers = []; }

// Does this side hold a relic? The player carries drafted (campaign) or
// lent (quick/daily) relics; each rival carries their signature relic.
function hasRelic(who, id) {
  return who === 'player' ? state.relics.includes(id) : state.rival.relic === id;
}

function render() {
  stage.innerHTML = state.screen === 'title' ? renderTitle(state)
    : state.screen === 'end' ? renderEnd(state)
      : state.screen === 'draft' ? renderDraft(state) : renderTable(state);
}

function log(line) {
  state.log = [line, ...state.log].slice(0, 6);
}

function showBanner(title, sub, ms = 1500) {
  state.banner = { title, sub };
  state.floatLabel = null; // the banner carries the same news, bigger
  render();
  later(() => { state.banner = null; render(); }, ms);
}

function awardBadge(id) {
  const badge = unlockBadge(state.progress, id);
  if (badge) {
    state.toast = badge;
    sounds.exactBid();
    later(() => { state.toast = null; render(); }, 3400);
  }
}

// ---------- match flow ----------

function startMatch(mode, rivalIndex, seed = null) {
  clearTimers();
  state.mode = mode;
  state.rivalIndex = rivalIndex;
  state.rival = RIVALS[rivalIndex];
  state.random = seed === null ? Math.random : seededRandom(seed);
  // Campaign duels use your drafted relics; quick/daily lend one at random.
  state.relics = mode === 'campaign'
    ? [...(state.progress.relics ?? [])]
    : [RELICS[Math.floor(state.random() * RELICS.length)].id];
  state.stokeCost = hasRelic('player', 'stoke-forge') ? 2 : STOKE_COST;
  state.foeStokeCost = hasRelic('foe', 'stoke-forge') ? 2 : STOKE_COST;
  state.mulliganCost = hasRelic('player', 'second-wind') ? 0 : MULLIGAN_COST;
  state.player = freshDuellist(PLAYER_LIFE + (hasRelic('player', 'ember-heart') ? 4 : 0));
  state.foe = freshDuellist(state.rival.life);
  if (hasRelic('player', 'thorn-sigil')) state.player.ward = 4;
  if (hasRelic('foe', 'thorn-sigil')) state.foe.ward = 4;
  state.handNo = 0;
  state.bidStreak = 0;
  state.counted = false;
  state.result = null;
  state.claimedRelic = null;
  state.canClaim = false;
  state.floatLabel = null;
  state.screen = 'table';
  state.overlay = null;
  log(`⚔ ${state.rival.name}: “${state.rival.taunt}”`);
  log(`Tell: ${state.rival.tell}`);
  const foeRelic = relicById(state.rival.relic);
  if (foeRelic) log(`✦ Rival relic — ${foeRelic.name}: ${foeRelic.text}`);
  if (state.relics.length > 0) {
    log(`✦ Your relics: ${state.relics.map((id) => relicById(id).name).join(', ')}.`);
  }
  startHand();
}

function startHand() {
  state.handNo += 1;
  const dealt = dealHand(state.random);
  state.playerHand = dealt.playerHand;
  state.rivalHand = dealt.rivalHand;
  state.trumpCard = dealt.trumpCard;
  state.trumpSuit = dealt.trumpSuit;
  state.deck = dealt.deck;
  state.deckCount = dealt.deck.length;
  state.bids = { player: null, foe: null };
  state.tricks = { player: 0, foe: 0 };
  state.trickNo = 1;
  state.table = { player: null, foe: null };
  state.trickWinner = null;
  state.floatLabel = null;
  state.phase = 'bid';
  state.stokeArmed = false;
  state.mulliganArmed = false;
  state.mulliganUsed = false;
  state.selected = 0;
  state.justDealt = true;
  state.player.embers = Math.max(state.player.embers, hasRelic('player', 'gilded-purse') ? 5 : 3);
  state.foe.embers = Math.max(state.foe.embers, hasRelic('foe', 'gilded-purse') ? 5 : 3);
  state.suggestedBid = Math.max(0, Math.min(7,
    Math.round(estimateTricks(state.playerHand, state.rivalHand, state.trumpSuit))));
  state.secretFoeBid = chooseBid(state.rivalHand, state.playerHand, state.trumpSuit, state.rival, state.random);
  sounds.deal();
  log(`Hand ${state.handNo}: trump is ${SUITS[state.trumpSuit].name}. Bid your tricks.`);
  render();
  later(() => { state.justDealt = false; }, 900);
}

function placeBid(bid) {
  if (state.phase !== 'bid') return;
  state.bids.player = bid;
  state.bids.foe = state.secretFoeBid;
  state.phase = 'play';
  state.turn = state.handNo % 2 === 1 ? 'player' : 'foe';
  sounds.bid();
  log(`Bids revealed — you ${bid}, ${state.rival.name.split(' ')[0]} ${state.bids.foe}. ${state.turn === 'player' ? 'You lead.' : 'Rival leads.'}`);
  render();
  if (state.turn === 'foe') scheduleRival();
}

function scheduleRival() {
  later(() => {
    if (state.screen !== 'table' || state.phase !== 'play' || state.turn !== 'foe') return;
    const choice = chooseCard({
      rivalHand: state.rivalHand, playerHand: state.playerHand, trumpSuit: state.trumpSuit,
      led: state.table.player, rival: state.rival,
      tricks: { rival: state.tricks.foe }, bids: { rival: state.bids.foe },
      embers: { rival: state.foe.embers }, stokeCost: state.foeStokeCost,
    }, state.random);
    const index = state.rivalHand.findIndex((c) => c.id === choice.card.id);
    state.rivalReason = choice.reason;
    playCard('foe', index, choice.stoke);
  }, 780);
}

function playCard(who, index, stoked = false) {
  if (state.phase !== 'play' || state.turn !== who) return;
  const hand = who === 'player' ? state.playerHand : state.rivalHand;
  const card = hand[index];
  if (!card) return;
  const ledSuit = who === 'player' ? state.table.foe?.card.suit : state.table.player?.card.suit;
  if (!legalCards(hand, ledSuit ?? null).some((c) => c.id === card.id)) {
    if (who === 'player') log(`You must follow ${SUITS[ledSuit].name} — you hold it.`);
    render();
    return;
  }
  hand.splice(index, 1);
  const side = who === 'player' ? state.player : state.foe;
  if (stoked) {
    side.embers -= who === 'player' ? state.stokeCost : state.foeStokeCost;
    sounds.stoke();
  } else sounds.slide();
  state.table[who] = { card, stoked, led: !state.table[who === 'player' ? 'foe' : 'player'] };
  state.selected = Math.max(0, Math.min(state.selected, state.playerHand.length - 1));
  state.floatLabel = null;
  log(`${who === 'player' ? 'You play' : `${state.rival.name.split(' ')[0]} plays`} ${card.name} (${card.rank})${stoked ? ' 🔥 STOKED +4' : ''}${who === 'foe' && state.rivalReason ? ` — ${state.rivalReason}` : ''}.`);
  // ⚡ SURGE: a Spark refuels its player the moment it lands.
  if (card.keyword === 'surge') {
    side.embers += SURGE_EMBERS;
    sounds.surge();
    state.floatLabel = { who, text: `⚡ SURGE +${SURGE_EMBERS} embers` };
    log(`⚡ SURGE — ${who === 'player' ? 'you gain' : `${state.rival.name.split(' ')[0]} gains`} ${SURGE_EMBERS} embers.`);
    if (who === 'player') awardBadge('spark-surge');
  }
  render();

  if (state.table.player && state.table.foe) {
    state.phase = 'resolve';
    later(resolveTrick, 720);
  } else {
    state.turn = who === 'player' ? 'foe' : 'player';
    render();
    if (state.turn === 'foe') scheduleRival();
  }
}

function resolveTrick() {
  const lead = state.table.player.led
    ? { who: 'player', ...state.table.player } : { who: 'foe', ...state.table.foe };
  const follow = lead.who === 'player'
    ? { who: 'foe', ...state.table.foe } : { who: 'player', ...state.table.player };
  const winner = trickWinner(lead, follow, state.trumpSuit);
  const loser = winner.who === lead.who ? follow : lead;
  const winnerSide = winner.who === 'player' ? state.player : state.foe;
  const loserSide = winner.who === 'player' ? state.foe : state.player;
  state.trickWinner = winner.who;
  state.tricks[winner.who] += 1;
  if (winner.who === 'player') state.player.score += trickScore(winner.card);

  const crownClash = lead.card.rank === 9 && follow.card.rank === 9;
  const powerOpts = {
    mendBonus: hasRelic(winner.who, 'tide-charm') ? 1 : 0,
    gatherBonus: hasRelic(winner.who, 'star-lens') ? 1 : 0,
  };
  const power = applySuitPower(winnerSide, loserSide, winner.card.suit, winnerSide.maxLife, powerOpts);
  const labels = [power.label];

  // ◉ ECHO: the Mirror repeats its suit power a second time.
  if (winner.card.keyword === 'echo') {
    const echoPower = applySuitPower(winnerSide, loserSide, winner.card.suit, winnerSide.maxLife, powerOpts);
    labels.push(`◉ ECHO ${echoPower.label}`);
    sounds.echo();
    log(`◉ ECHO — the Mirror repeats ${echoPower.label}.`);
    if (winner.who === 'player') awardBadge('echo-double');
  }
  // ♛ CROWN tax: a winning Crown wounds the loser (Crownbrand doubles it).
  if (winner.card.keyword === 'crown') {
    const tax = CROWN_TAX + (hasRelic(winner.who, 'crownbrand') ? 1 : 0);
    dealDamage(loserSide, tax);
    labels.push(`♛ CROWN TAX −${tax}`);
    sounds.crown();
    log(`♛ CROWN TAX — ${loser.who === 'player' ? 'you take' : `${state.rival.name.split(' ')[0]} takes`} ${tax} bonus damage.`);
  }
  // ⛨ SHIELD: a losing Tempest still raises its ward.
  if (loser.card.keyword === 'shield') {
    loserSide.ward += SHIELD_WARD;
    sounds.shield();
    log(`⛨ SHIELD — ${loser.who === 'player' ? 'your' : `${state.rival.name.split(' ')[0]}'s`} Tempest raises +${SHIELD_WARD} ward in defeat.`);
    if (loser.who === 'player') awardBadge('shield-reply');
    state.floatLabel = { who: loser.who, text: `⛨ SHIELD +${SHIELD_WARD} ward` };
  } else {
    state.floatLabel = { who: winner.who, text: labels.join(' · ') };
  }

  sounds.power(winner.card.suit);
  if (winner.who === 'player') sounds.trickWin(); else sounds.trickLose();
  if (crownClash && winner.who === 'player') awardBadge('crown-clash');
  if (state.player.ward >= 6) awardBadge('ward-wall');
  if (winner.who === 'player' && winner.stoked && follow.who === 'player') awardBadge('stoke-steal');

  log(`${winner.who === 'player' ? 'You take' : `${state.rival.name.split(' ')[0]} takes`} trick ${state.trickNo} with ${winner.card.name} — ${labels.join(' · ')}.`);
  if (crownClash) {
    showBanner('👑 CROWN CLASH!', `${winner.card.name} rules the trick · ${labels.join(' · ')}`, 1600);
  } else if (winner.card.rank === 9 && winner.card.suit === state.trumpSuit) {
    showBanner('★ TRUMP CROWN!', `${labels.join(' · ')} · tricks ${state.tricks.player}–${state.tricks.foe}`, 1300);
  }
  render();

  later(() => {
    state.table = { player: null, foe: null };
    state.trickWinner = null;
    state.floatLabel = null;
    state.trickNo += 1;
    if (state.foe.life <= 0 || state.player.life <= 0) {
      if (state.foe.life <= 0 && winner.card.suit === 'ember') awardBadge('burn-ko');
      endMatch(state.foe.life <= 0 ? 'win' : 'loss');
      return;
    }
    if (state.playerHand.length === 0) { settleHand(); return; }
    state.phase = 'play';
    state.turn = winner.who;
    render();
    if (state.turn === 'foe') scheduleRival();
  }, 1250);
}

function settleHand() {
  const playerResult = settleBid(state.bids.player, state.tricks.player, {
    scoreBonus: hasRelic('player', 'star-lens') ? 40 : 0,
  });
  const foeResult = settleBid(state.bids.foe, state.tricks.foe);
  state.settlement = { player: playerResult, foe: foeResult };
  state.player.score += playerResult.score;
  dealDamage(state.foe, playerResult.damageToOther);
  dealDamage(state.player, playerResult.damageToSelf);
  dealDamage(state.player, foeResult.damageToOther);
  dealDamage(state.foe, foeResult.damageToSelf);
  if (playerResult.exact) {
    sounds.exactBid();
    state.progress.stats.exactBids += 1;
    state.bidStreak += 1;
    if (state.bidStreak >= 2) {
      const bonus = 25 * (state.bidStreak - 1);
      state.player.score += bonus;
      log(`🔥 Exact-bid streak ×${state.bidStreak} — +${bonus} score. The court applauds.`);
    }
    if (state.bids.player >= 5) awardBadge('exact-5');
    if (state.bids.player === 0) awardBadge('nil-bid');
  } else {
    sounds.hurt();
    state.bidStreak = 0;
  }
  if (state.tricks.player === 7) awardBadge('sweep');
  log(`Hand ${state.handNo} settled: you bid ${state.bids.player}, took ${state.tricks.player}; rival bid ${state.bids.foe}, took ${state.tricks.foe}.`);
  saveProgress(state.progress);

  if (state.mode === 'daily' && state.handNo >= 3) {
    endMatch(state.player.life >= state.foe.life || state.player.score >= 600 ? 'win' : 'loss');
    return;
  }
  if (state.foe.life <= 0 || state.player.life <= 0) {
    endMatch(state.foe.life <= 0 ? 'win' : 'loss');
    return;
  }
  state.phase = 'handEnd';
  render();
}

function endMatch(result) {
  state.result = result;
  state.screen = 'end';
  state.phase = 'matchEnd';
  state.banner = null;
  state.floatLabel = null;
  if (!state.counted) {
    state.counted = true;
    const stats = state.progress.stats;
    stats.duels += 1;
    if (result === 'win') {
      stats.wins += 1;
      state.player.score += 200;
      if (state.mode === 'campaign') {
        state.progress.unlockedRival = Math.max(state.progress.unlockedRival, state.rivalIndex + 1);
        state.canClaim = true; // the relic draft awaits on the end screen
        if (state.rivalIndex >= 2) awardBadge('ladder-3');
        if (state.rival.id === 'cinder') awardBadge('champion');
        if (state.rival.id === 'oracle') awardBadge('oracle');
      }
    }
    if (state.mode === 'daily') awardBadge('daily');
    awardBadge('first-duel');
    stats.bestScore = Math.max(stats.bestScore, state.player.score);
    saveProgress(state.progress);
  }
  if (result === 'win') sounds.win(); else sounds.loss();
  render();
}

// ---------- relic draft ----------

function openDraft() {
  state.draftChoices = draftChoices(state.progress.relics ?? [], Math.random);
  state.screen = 'draft';
  sounds.draft();
  render();
}

function pickRelic(index) {
  const id = state.draftChoices[index];
  if (!id) return;
  if (id === 'ember-feast') {
    state.player.score += 150;
  } else if (!state.progress.relics.includes(id)) {
    state.progress.relics.push(id);
  }
  state.claimedRelic = id;
  state.canClaim = false;
  saveProgress(state.progress);
  awardBadge('relic-bearer');
  sounds.relic();
  state.screen = 'end';
  render();
}

// ---------- player actions ----------

function playerPlay(index) {
  if (state.phase !== 'play' || state.turn !== 'player') return;
  if (state.mulliganArmed) {
    const card = state.playerHand[index];
    if (!card || state.deck.length === 0) return;
    state.player.embers -= state.mulliganCost;
    state.mulliganUsed = true;
    state.mulliganArmed = false;
    const drawn = state.deck.pop();
    state.deckCount = state.deck.length;
    state.playerHand[index] = drawn;
    state.playerHand = sortHand(state.playerHand, state.trumpSuit);
    sounds.flip();
    log(`Mulligan: ${card.name} swapped for ${drawn.name} (${drawn.rank}).`);
    render();
    return;
  }
  const stoked = state.stokeArmed && state.player.embers >= state.stokeCost;
  state.stokeArmed = false;
  playCard('player', index, stoked);
}

const actions = {
  campaign: () => startMatch('campaign', Math.min(state.progress.unlockedRival, RIVALS.length - 1)),
  fight: (index) => {
    if (index <= state.progress.unlockedRival) startMatch('campaign', index);
  },
  quick: () => startMatch('quick', Math.floor(Math.random() * RIVALS.length)),
  daily: () => {
    const today = new Date();
    const seed = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();
    startMatch('daily', 5, seed);
    log('★ Daily Ember: three seeded hands against the Ash Oracle. Same deal for everyone today.');
    render();
  },
  howto: () => { state.overlay = 'howto'; render(); },
  badges: () => { state.overlay = 'badges'; render(); },
  deck: () => { state.overlay = 'deck'; render(); },
  'close-overlay': () => { state.overlay = null; render(); },
  sound: () => { state.muted = !state.muted; setMuted(state.muted); render(); },
  quit: () => { clearTimers(); state.screen = 'title'; state.overlay = null; state.banner = null; render(); },
  bid: (index) => placeBid(index),
  'play-card': (index) => playerPlay(index),
  stoke: () => {
    if (state.player.embers >= state.stokeCost) {
      state.stokeArmed = !state.stokeArmed;
      state.mulliganArmed = false;
      log(state.stokeArmed ? '🔥 Stoke armed: your next card gains +4.' : 'Stoke lowered.');
      render();
    }
  },
  mulligan: () => {
    if (state.player.embers >= state.mulliganCost && !state.mulliganUsed) {
      state.mulliganArmed = !state.mulliganArmed;
      state.stokeArmed = false;
      log(state.mulliganArmed ? '↻ Choose a card to swap with the deck.' : 'Mulligan lowered.');
      render();
    }
  },
  'next-hand': () => startHand(),
  'claim-relic': () => openDraft(),
  'draft-pick': (index) => pickRelic(index),
  'skip-draft': () => { state.canClaim = false; state.screen = 'end'; render(); },
  rematch: () => startMatch(state.mode, state.rivalIndex,
    state.mode === 'daily' ? Number(params.get('seed') ?? 20261218) : null),
  'next-rival': () => startMatch('campaign', Math.min(state.rivalIndex + 1, RIVALS.length - 1)),
};

stage.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (!button || button.disabled) return;
  const action = actions[button.dataset.action];
  if (action) action(Number(button.dataset.index ?? 0));
});

document.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'escape') { state.overlay = null; render(); return; }
  if (key === 'h') { state.overlay = state.overlay === 'howto' ? null : 'howto'; render(); return; }
  if (key === 'd') { state.overlay = state.overlay === 'deck' ? null : 'deck'; render(); return; }
  if (state.overlay) return;
  if (state.screen === 'draft' && /^[1-3]$/.test(key)) { pickRelic(Number(key) - 1); return; }
  if (state.screen === 'table' && state.phase === 'bid' && /^[0-7]$/.test(key)) {
    placeBid(Number(key));
    return;
  }
  if (state.screen === 'table' && state.phase === 'play' && state.turn === 'player') {
    if (/^[1-9]$/.test(key)) playerPlay(Number(key) - 1);
    else if (key === 'arrowleft') { state.selected = Math.max(0, state.selected - 1); sounds.select(); render(); }
    else if (key === 'arrowright') { state.selected = Math.min(state.playerHand.length - 1, state.selected + 1); sounds.select(); render(); }
    else if (key === 'enter' || key === ' ') { event.preventDefault(); playerPlay(state.selected); }
    else if (key === 's') actions.stoke();
    else if (key === 'm') actions.mulligan();
    return;
  }
  if (state.phase === 'handEnd' && (key === 'enter' || key === ' ')) startHand();
  if (state.screen === 'title' && key === 'enter') actions.campaign();
});

// ---------- deterministic screenshot scenes (real game state, real render) ----------

function shotProgress(relics, unlockedRival) {
  state.progress = {
    unlockedRival, relics,
    badges: ['first-duel', 'exact-5', 'crown-clash', 'stoke-steal', 'echo-double', 'relic-bearer', 'ladder-3'],
    stats: { duels: 9, wins: 6, exactBids: 11, bestScore: 1240 },
  };
}

function shotTitle() {
  shotProgress(['ember-heart', 'stoke-forge'], 3);
}

function shotCover() {
  shotProgress(['ember-heart', 'stoke-forge', 'crownbrand'], 4);
  state.screen = 'table';
  state.mode = 'campaign';
  state.rivalIndex = 4;
  state.rival = rivalById('cinder');
  state.relics = ['ember-heart', 'stoke-forge', 'crownbrand'];
  state.stokeCost = 2;
  state.handNo = 3;
  state.trickNo = 3;
  state.phase = 'resolve';
  state.turn = 'foe';
  state.trumpSuit = 'ember';
  state.trumpCard = makeCard('ember', 6);
  state.deckCount = 21;
  state.player = { life: 17, maxLife: 28, ward: 4, embers: 5, score: 486 };
  state.foe = { life: 11, maxLife: 30, ward: 2, embers: 2, score: 0 };
  state.bids = { player: 4, foe: 3 };
  state.tricks = { player: 2, foe: 0 };
  state.playerHand = [makeCard('ember', 8), makeCard('star', 7), makeCard('tide', 1), makeCard('thorn', 6)];
  state.rivalHand = [makeCard('ember', 7), makeCard('thorn', 9), makeCard('tide', 3), makeCard('star', 8)];
  state.table = {
    foe: { card: makeCard('tide', 9), stoked: false, led: true },
    player: { card: makeCard('ember', 9), stoked: true, led: false },
  };
  state.trickWinner = 'player';
  state.bidStreak = 2;
  state.floatLabel = null; // banner carries it, as in real play
  // The trick-resolution banner, frozen mid-pop: the loudest beat of the
  // duel, sitting above the trick cards so both hands stay readable.
  state.banner = { title: '👑 CROWN CLASH!', sub: 'TRUMP CROWN TAKES IT · BURN −1 · TAX −2' };
  state.log = [
    'You take trick 3 with Crown of Embers — BURN −1 · ♛ CROWN TAX −2.',
    'Captain Cindervane leads Crown of Tides (9) — cashes a sure winner.',
    '⚡ SURGE — you gain 2 embers.',
    'Bids revealed — you 4, Captain 3. Rival leads.',
    'Hand 3: trump is Ember. Bid your tricks.',
  ];
}

// Full seven-card hands mid-play: layout proof that nothing clips.
function shotFull() {
  shotCover();
  state.phase = 'play';
  state.turn = 'player';
  state.banner = null;
  state.floatLabel = null;
  state.trickWinner = null;
  state.table = { foe: { card: makeCard('star', 5), stoked: false, led: true }, player: null };
  state.playerHand = [makeCard('ember', 9), makeCard('ember', 4), makeCard('star', 8),
    makeCard('star', 3), makeCard('tide', 7), makeCard('thorn', 2), makeCard('thorn', 1)];
  state.rivalHand = [makeCard('ember', 7), makeCard('ember', 2), makeCard('star', 9),
    makeCard('tide', 8), makeCard('tide', 5), makeCard('thorn', 9), makeCard('thorn', 3)];
  state.selected = 2;
}

function shotDraft() {
  shotProgress(['ember-heart', 'stoke-forge'], 5);
  state.screen = 'draft';
  state.mode = 'campaign';
  state.rivalIndex = 4;
  state.rival = rivalById('cinder');
  state.draftChoices = ['tide-charm', 'crownbrand', 'second-wind'];
}

function shotEnd(result) {
  shotProgress(['ember-heart', 'stoke-forge', 'crownbrand'], 5);
  state.screen = 'end';
  state.mode = 'campaign';
  state.result = result;
  state.handNo = 6;
  state.rivalIndex = result === 'win' ? 4 : 5;
  state.rival = RIVALS[state.rivalIndex];
  state.player = { life: result === 'win' ? 9 : 0, maxLife: 28, ward: 2, embers: 4, score: result === 'win' ? 1240 : 640 };
  state.foe = { life: result === 'win' ? 0 : 14, maxLife: state.rival.life, ward: 0, embers: 1, score: 0 };
  state.claimedRelic = result === 'win' ? 'crownbrand' : null;
  state.canClaim = false;
}

if (SHOT === 'title') shotTitle();
else if (SHOT === 'deck') { shotTitle(); state.overlay = 'deck'; }
else if (SHOT === 'cover') shotCover();
else if (SHOT === 'full') shotFull();
else if (SHOT === 'draft') shotDraft();
else if (SHOT === 'win') shotEnd('win');
else if (SHOT === 'loss') shotEnd('loss');
render();
