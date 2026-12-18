// main.js — Emberfall Duel state machine: title, campaign ladder, quick and
// daily duels, bidding, trick play against the rival brain, settlement,
// badges, keyboard + mouse input, and deterministic screenshot scenes.

import { makeCard, seededRandom, sortHand, SUITS } from './cards.js';
import { RIVALS, rivalById } from './rivals.js';
import {
  dealHand, trickWinner, legalCards, applySuitPower, dealDamage,
  settleBid, trickScore, PLAYER_LIFE, STOKE_COST, MULLIGAN_COST,
} from './engine.js';
import { chooseBid, chooseCard, estimateTricks } from './ai.js';
import { sounds, setMuted, isMuted } from './audio.js';
import { loadProgress, saveProgress, unlockBadge } from './achievements.js';
import { renderTitle, renderTable, renderEnd } from './render.js';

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

function render() {
  stage.innerHTML = state.screen === 'title' ? renderTitle(state)
    : state.screen === 'end' ? renderEnd(state) : renderTable(state);
}

function log(line) {
  state.log = [line, ...state.log].slice(0, 6);
}

function showBanner(title, sub, ms = 1500) {
  state.banner = { title, sub };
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
  state.player = freshDuellist(PLAYER_LIFE);
  state.foe = freshDuellist(state.rival.life);
  state.handNo = 0;
  state.counted = false;
  state.result = null;
  state.screen = 'table';
  state.overlay = null;
  log(`⚔ ${state.rival.name}: “${state.rival.taunt}”`);
  log(`Tell: ${state.rival.tell}`);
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
  state.phase = 'bid';
  state.stokeArmed = false;
  state.mulliganArmed = false;
  state.mulliganUsed = false;
  state.selected = 0;
  state.justDealt = true;
  state.player.embers = Math.max(state.player.embers, 3);
  state.foe.embers = Math.max(state.foe.embers, 3);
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
      led: state.table.player, rival: state.rival, tricks: state.tricks,
      bids: state.bids, embers: { rival: state.foe.embers },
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
  if (stoked) { side.embers -= STOKE_COST; sounds.stoke(); } else sounds.slide();
  state.table[who] = { card, stoked, led: !state.table[who === 'player' ? 'foe' : 'player'] };
  state.selected = Math.max(0, Math.min(state.selected, state.playerHand.length - 1));
  log(`${who === 'player' ? 'You play' : `${state.rival.name.split(' ')[0]} plays`} ${card.name} (${card.rank})${stoked ? ' 🔥 STOKED +4' : ''}${who === 'foe' && state.rivalReason ? ` — ${state.rivalReason}` : ''}.`);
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
  const winnerSide = winner.who === 'player' ? state.player : state.foe;
  const loserSide = winner.who === 'player' ? state.foe : state.player;
  state.trickWinner = winner.who;
  state.tricks[winner.who] += 1;
  if (winner.who === 'player') state.player.score += trickScore(winner.card);

  const crownClash = lead.card.rank === 9 && follow.card.rank === 9;
  const power = applySuitPower(winnerSide, loserSide, winner.card.suit, winnerSide.maxLife);
  sounds.power(winner.card.suit);
  if (winner.who === 'player') sounds.trickWin(); else sounds.trickLose();
  if (crownClash && winner.who === 'player') awardBadge('crown-clash');
  if (state.player.ward >= 6) awardBadge('ward-wall');
  if (winner.who === 'player' && winner.stoked && follow.who === 'player') awardBadge('stoke-steal');

  log(`${winner.who === 'player' ? 'You take' : `${state.rival.name.split(' ')[0]} takes`} trick ${state.trickNo} with ${winner.card.name} — ${power.label}.`);
  if (crownClash) {
    showBanner('👑 CROWN CLASH!', `${winner.card.name} rules the trick · ${power.label}`, 1600);
  } else if (winner.card.rank === 9 && winner.card.suit === state.trumpSuit) {
    showBanner('★ TRUMP CROWN!', `${power.label} · tricks ${state.tricks.player}–${state.tricks.foe}`, 1300);
  }
  render();

  later(() => {
    state.table = { player: null, foe: null };
    state.trickWinner = null;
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
  const playerResult = settleBid(state.bids.player, state.tricks.player);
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
    if (state.bids.player >= 5) awardBadge('exact-5');
    if (state.bids.player === 0) awardBadge('nil-bid');
  } else sounds.hurt();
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
  if (!state.counted) {
    state.counted = true;
    const stats = state.progress.stats;
    stats.duels += 1;
    if (result === 'win') {
      stats.wins += 1;
      state.player.score += 200;
      if (state.mode === 'campaign') {
        state.progress.unlockedRival = Math.max(state.progress.unlockedRival, state.rivalIndex + 1);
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

// ---------- player actions ----------

function playerPlay(index) {
  if (state.phase !== 'play' || state.turn !== 'player') return;
  if (state.mulliganArmed) {
    const card = state.playerHand[index];
    if (!card || state.deck.length === 0) return;
    state.player.embers -= MULLIGAN_COST;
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
  const stoked = state.stokeArmed && state.player.embers >= STOKE_COST;
  state.stokeArmed = false;
  playCard('player', index, stoked);
}

const actions = {
  campaign: () => startMatch('campaign', Math.min(state.progress.unlockedRival, RIVALS.length - 1)),
  quick: () => startMatch('quick', Math.floor(Math.random() * RIVALS.length)),
  daily: () => {
    const today = new Date();
    const seed = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();
    startMatch('daily', 5, seed);
    log('☀ Daily Ember: three seeded hands against the Ash Oracle. Same deal for everyone today.');
    render();
  },
  howto: () => { state.overlay = 'howto'; render(); },
  badges: () => { state.overlay = 'badges'; render(); },
  'close-overlay': () => { state.overlay = null; render(); },
  sound: () => { state.muted = !state.muted; setMuted(state.muted); render(); },
  quit: () => { clearTimers(); state.screen = 'title'; state.overlay = null; state.banner = null; render(); },
  bid: (index) => placeBid(index),
  'play-card': (index) => playerPlay(index),
  stoke: () => {
    if (state.player.embers >= STOKE_COST) {
      state.stokeArmed = !state.stokeArmed;
      state.mulliganArmed = false;
      log(state.stokeArmed ? '🔥 Stoke armed: your next card gains +4.' : 'Stoke lowered.');
      render();
    }
  },
  mulligan: () => {
    if (state.player.embers >= MULLIGAN_COST && !state.mulliganUsed) {
      state.mulliganArmed = !state.mulliganArmed;
      state.stokeArmed = false;
      log(state.mulliganArmed ? '↻ Choose a card to swap with the deck.' : 'Mulligan lowered.');
      render();
    }
  },
  'next-hand': () => startHand(),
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
  if (state.overlay) return;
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

function shotCover() {
  state.screen = 'table';
  state.mode = 'campaign';
  state.rivalIndex = 4;
  state.rival = rivalById('cinder');
  state.handNo = 3;
  state.trickNo = 3;
  state.phase = 'resolve';
  state.turn = 'foe';
  state.trumpSuit = 'ember';
  state.trumpCard = makeCard('ember', 6);
  state.deckCount = 21;
  state.player = { life: 17, maxLife: 24, ward: 4, embers: 5, score: 486 };
  state.foe = { life: 11, maxLife: 30, ward: 2, embers: 2, score: 0 };
  state.bids = { player: 4, foe: 3 };
  state.tricks = { player: 2, foe: 0 };
  state.playerHand = [makeCard('ember', 8), makeCard('star', 9), makeCard('tide', 5), makeCard('thorn', 6)];
  state.rivalHand = [makeCard('ember', 7), makeCard('thorn', 9), makeCard('tide', 3), makeCard('star', 4)];
  state.table = {
    foe: { card: makeCard('tide', 9), stoked: false, led: true },
    player: { card: makeCard('ember', 9), stoked: true, led: false },
  };
  state.trickWinner = 'player';
  state.banner = { title: '👑 CROWN CLASH!', sub: 'TRUMP CROWN TAKES IT · BURN −1 LIFE' };
  state.log = [
    'You take trick 3 with Crown of Embers — BURN −1 life.',
    'Captain Cindervane leads Crown of Tides (9) — cashes a sure winner.',
    'Bids revealed — you 4, Captain 3. Rival leads.',
    'Hand 3: trump is Ember. Bid your tricks.',
  ];
}

function shotEnd(result) {
  state.screen = 'end';
  state.mode = 'campaign';
  state.result = result;
  state.handNo = 6;
  state.rivalIndex = result === 'win' ? 4 : 5;
  state.rival = RIVALS[state.rivalIndex];
  state.player = { life: result === 'win' ? 9 : 0, maxLife: 24, ward: 2, embers: 4, score: result === 'win' ? 1240 : 640 };
  state.foe = { life: result === 'win' ? 0 : 14, maxLife: state.rival.life, ward: 0, embers: 1, score: 0 };
  state.progress = {
    unlockedRival: result === 'win' ? 5 : 5,
    badges: ['first-duel', 'exact-5', 'crown-clash', 'stoke-steal', 'ladder-3', 'champion'],
    stats: { duels: 9, wins: 6, exactBids: 11, bestScore: 1240 },
  };
}

if (SHOT === 'cover') shotCover();
else if (SHOT === 'win') shotEnd('win');
else if (SHOT === 'loss') shotEnd('loss');
render();
