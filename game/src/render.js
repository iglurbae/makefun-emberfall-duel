// render.js — all DOM rendering: title + campaign map, the open table (both
// hands face-up, trick pips, relic chips, floating power labels), the relic
// draft, deck viewer, bid panel, settlement, win/loss, how-to and badges.
// Pure string building from state; main.js owns the state and the events.
// The table keeps one hero — the two trick cards — with everything else in
// a single tidy strip per side, so a screenshot reads in one glance.

import { SUITS, SUIT_IDS, RANK_NAMES, KEYWORDS, suitArt, makeCard, buildDeck } from './cards.js';
import { RIVALS } from './rivals.js';
import { BADGES } from './achievements.js';
import { relicById, draftOption, relicArt } from './relics.js';
import { legalCards } from './engine.js';

const KEYWORD_SHORT = {
  surge: '⚡ SURGE +2 embers',
  echo: '◉ ECHO ×2 power',
  shield: '⛨ SHIELD ward +3',
  crown: '♛ CROWN tax −1',
};

// Layered ember-court night: a low hearth glow, court arches, drifting
// sparks and a thin aurora. Pure CSS/SVG, deterministic for screenshots.
export function backdrop(emberCount = 22) {
  let stars = '';
  for (let i = 0; i < 46; i += 1) {
    const left = (i * 23.7 + 4) % 100;
    const top = (i * 11.3 + 2) % 52;
    const size = 1.5 + ((i * 7) % 3);
    stars += `<i style="left:${left}%;top:${top}%;width:${size}px;height:${size}px;animation-delay:-${(i % 9) * 0.7}s"></i>`;
  }
  let sparks = '';
  for (let i = 0; i < emberCount; i += 1) {
    const left = (i * 37.7) % 100;
    const size = 3 + ((i * 13) % 6);
    const duration = 7 + ((i * 7) % 9);
    const delay = -((i * 1.37) % 12);
    sparks += `<i style="left:${left}%;width:${size}px;height:${size}px;animation-duration:${duration}s;animation-delay:${delay}s"></i>`;
  }
  return `<div class="sky" aria-hidden="true">
    <div class="aurora a1"></div><div class="aurora a2"></div>
    <div class="stars">${stars}</div><div class="moon"></div>
    <svg class="arches" viewBox="0 0 1280 720" preserveAspectRatio="none">
      <g fill="none" stroke="rgba(255,170,90,.13)" stroke-width="5">
        <path d="M-40 720 V330 Q240 40 520 330 V720"/>
        <path d="M300 720 V300 Q640 -30 980 300 V720"/>
        <path d="M760 720 V330 Q1040 40 1320 330 V720"/>
        <path d="M-40 300 H1320" stroke-width="3"/>
      </g>
    </svg>
    <div class="embers">${sparks}</div>
  </div>`;
}

export function cardHtml(card, options = {}) {
  const suit = SUITS[card.suit];
  const keyword = KEYWORDS[card.rank] ?? null;
  const classes = ['card', `suit-${card.suit}`, options.size ?? 'hand'];
  if (options.trump) classes.push('trump');
  if (options.dealt) classes.push('dealt');
  if (options.winner) classes.push('winner-glow');
  if (options.loser) classes.push('loser-dim');
  if (options.playable) classes.push('playable');
  if (options.illegal) classes.push('illegal');
  if (options.selected) classes.push('selected');
  const foot = keyword
    ? `<span class="kw-ribbon" style="background:${keyword.bg};color:${keyword.colour}">${KEYWORD_SHORT[keyword.id]}</span>`
    : `<span class="card-power">${suit.power} · ${card.rank} pts</span>`;
  const inner = `<span class="band"><b>${card.rank}</b><i>${suit.glyph}</i><em>${suit.name.toUpperCase()}</em></span>`
    + `${options.trump ? '<span class="trump-tag">★ TRUMP</span>' : ''}`
    + `${suitArt(card.suit)}<span class="card-name">${RANK_NAMES[card.rank]} of ${suit.name}s</span>`
    + `${foot}<span class="corner br"><b>${card.rank}</b>${suit.glyph}</span>`
    + `${options.stoked ? '<span class="stoked-tag">🔥 STOKED +4</span>' : ''}`;
  const style = options.delay ? ` style="animation-delay:${options.delay}ms"` : '';
  const label = `${card.name}, value ${card.rank}${keyword ? `, ${keyword.name}: ${keyword.text}` : ''}${options.trump ? ', trump' : ''}`;
  if (options.action) {
    return `<button type="button" class="${classes.join(' ')}" data-action="${options.action}" data-index="${options.index}" aria-label="${label}"${style}>${inner}</button>`;
  }
  return `<div class="${classes.join(' ')}" role="img" aria-label="${label}"${style}>${inner}</div>`;
}

// Trick pips: seven dots, filled = tricks taken, gold ring = the bid you
// must land on exactly. Reads at a glance in a screenshot or mid-duel.
function pipsHtml(who, state) {
  const bid = state.bids[who];
  const tricks = state.tricks[who];
  let pips = '';
  for (let i = 0; i < 7; i += 1) {
    const cls = ['pip'];
    if (i < tricks) cls.push('filled');
    if (bid !== null && bid > 0 && i === bid - 1) cls.push('bidmark');
    if (bid !== null && tricks > bid && i >= bid && i < tricks) cls.push('over');
    pips += `<span class="${cls.join(' ')}"></span>`;
  }
  let status;
  if (bid === null) status = '<b class="pip-status">bid —</b>';
  else if (tricks < bid) status = `<b class="pip-status">bid ${bid} · needs ${bid - tricks} more</b>`;
  else if (tricks === bid) status = `<b class="pip-status on">bid ${bid} · ON BID ✓</b>`;
  else status = `<b class="pip-status over">bid ${bid} · OVER by ${tricks - bid} ⚠</b>`;
  return `<div class="pips" aria-label="tricks ${tricks} of bid ${bid ?? 'not yet'}">${pips}${status}</div>`;
}

function relicChip(id, extra = '') {
  const relic = draftOption(id);
  if (!relic) return '';
  return `<span class="relic-chip ${extra}" title="${relic.name} — ${relic.text}">${relicArt(id)}${relic.name}</span>`;
}

// One tidy identity block per duellist: portrait medallion (suit sigil +
// monogram badge, so every rival is distinct), name, title, life/ward/
// embers in one row, bid pips beneath. Nothing else competes with it.
function duellistBlock(who, state) {
  const side = who === 'player' ? state.player : state.foe;
  const lifePct = Math.max(0, Math.min(100, (side.life / side.maxLife) * 100));
  const isPlayer = who === 'player';
  const name = isPlayer ? 'You, the Challenger' : state.rival.name;
  const title = isPlayer
    ? (state.phase === 'bid' ? 'Name your tricks…'
      : state.phase === 'resolve' ? 'The trick is decided…'
        : state.phase === 'handEnd' ? 'The hand settles…'
          : state.turn === 'player' ? 'Your play — follow suit if you can'
            : `${state.rival.name.split(' ')[0]} is thinking…`)
    : state.rival.title;
  const ring = isPlayer ? '#ffb35c' : state.rival.colour;
  const sigil = isPlayer ? 'ember' : state.rival.sigil;
  const mark = isPlayer ? 'YOU' : state.rival.mark;
  const relic = isPlayer ? '' : relicChip(state.rival.relic, 'foe-relic');
  return `<div class="duellist-id">
    <div class="portrait" style="--ring:${ring}">${suitArt(sigil)}<span class="portrait-mark" style="background:${ring}">${mark}</span></div>
    <div class="id-text">
      <p class="name">${name} ${relic}</p>
      <p class="title">${title}</p>
      <div class="stats">
        <span class="life-bar ${isPlayer ? '' : 'foe'}"><i style="width:${lifePct}%"></i></span>
        <span class="chip">❤ ${Math.max(0, side.life)}/${side.maxLife}</span>
        ${side.ward > 0 ? `<span class="chip ward-chip">🛡 ward ${side.ward}</span>` : ''}
        <span class="chip">🔥 ${side.embers} embers</span>
      </div>
      ${pipsHtml(who, state)}
    </div>
  </div>`;
}

// The Ember Court campaign map: a winding path of six rival nodes with
// progress in the header. Beaten and next nodes are buttons (replay
// anyone beaten); locked nodes dim.
const NODE_POS = [
  { x: 9, y: 89 }, { x: 31, y: 75 }, { x: 12, y: 57 },
  { x: 36, y: 42 }, { x: 68, y: 23 }, { x: 90, y: 9 },
];

export function campaignMap(state, compact = false) {
  const unlocked = state.progress.unlockedRival;
  const beatenCount = Math.min(unlocked, RIVALS.length);
  const points = NODE_POS.map((p) => `${p.x},${p.y}`).join(' ');
  const nodes = RIVALS.map((rival, i) => {
    const pos = NODE_POS[i];
    const beaten = i < unlocked;
    const locked = i > unlocked;
    const next = i === unlocked;
    const relic = relicById(rival.relic);
    const labelSide = pos.x > 58 ? 'label-left' : 'label-right';
    const inner = `<span class="node-sigil" style="--ring:${rival.colour}">${suitArt(rival.sigil)}</span>
      <span class="node-badge">${beaten ? '✓' : locked ? '🔒' : '⚔'}</span>
      <span class="node-label ${labelSide}"><b>${i + 1}. ${rival.name}</b>
      <small>❤ ${rival.life}${relic ? ` · ✦ ${relic.name}` : ''}</small></span>`;
    const cls = `map-node ${beaten ? 'beaten' : ''} ${locked ? 'locked' : ''} ${next ? 'next' : ''}`;
    const style = `left:${pos.x}%;top:${pos.y}%`;
    return locked
      ? `<div class="${cls}" style="${style}">${inner}</div>`
      : `<button type="button" class="${cls}" style="${style}" data-action="fight" data-index="${i}" aria-label="Face ${rival.name}">${inner}</button>`;
  }).join('');
  return `<section class="campaign-map ${compact ? 'compact' : ''}">
    <h2>⚔ THE EMBER COURT <span>${beatenCount}/6 beaten · draft a relic per win</span></h2>
    <div class="map-field">
      <svg class="map-path" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polyline points="${points}" fill="none" stroke="rgba(255,170,90,.28)" stroke-width="2.6" stroke-linecap="round"/>
        <polyline points="${points}" fill="none" stroke="#ffb35c" stroke-width="0.9" stroke-dasharray="2.4 2" stroke-linecap="round"/>
      </svg>
      ${nodes}
    </div>
  </section>`;
}

// The three-step how-to strip: the whole game in one line of the title
// screen, so a first glance already teaches the bid.
function howtoStrip() {
  return `<ol class="howto-strip">
    <li><b>1 · BID</b><span>Both hands face-up. Name exactly how many of the 7 tricks you will take.</span></li>
    <li><b>2 · PLAY</b><span>Follow suit if you can — trump beats all. Winning suits burn, mend, ward, gather.</span></li>
    <li><b>3 · LAND IT</b><span>Exact bid wounds the rival for 3 + bid. Miss, and the wound is yours.</span></li>
  </ol>`;
}

export function renderTitle(state) {
  const fan = [makeCard('ember', 9), makeCard('tide', 7), makeCard('thorn', 8), makeCard('star', 1)]
    .map((card, i) => cardHtml(card, { size: 'large', trump: i === 0 })).join('');
  const powers = Object.values(SUITS)
    .map((s) => `<span class="chip" style="color:${s.colour}">${s.glyph} ${s.name} — ${s.power}</span>`).join('');
  const nextRival = RIVALS[Math.min(state.progress.unlockedRival, RIVALS.length - 1)];
  const owned = state.progress.relics ?? [];
  const relicRow = owned.length > 0
    ? `<div class="owned-relics"><span>✦ Your relics</span>${owned.map((id) => relicChip(id)).join('')}</div>`
    : '<p class="relic-hint">✦ Win a campaign duel to draft your first relic — eight to collect.</p>';
  return `${backdrop(26)}
  <div class="screen">
    <div class="title-layout">
      <section>
        <p class="kicker">AN OPEN-TABLE CARD DUEL · BOTH HANDS FACE-UP</p>
        <h1 class="game-title"><span class="t-cream">EMBERFALL</span><br><span class="t-flame">DUEL</span></h1>
        <p class="tagline">Bid exactly how many of the seven tricks you will take —
        then outplay six rivals who can see every card you hold.</p>
        ${howtoStrip()}
        <div class="title-fan">${fan}</div>
        <div class="suit-powers">${powers}</div>
      </section>
      <section>
        ${campaignMap(state)}
        <nav class="menu">
          <button class="btn primary wide" data-action="campaign">⚔ Campaign — face ${nextRival.name}</button>
          <button class="btn" data-action="quick">Quick duel</button>
          <button class="btn" data-action="daily">★ Daily Ember</button>
          <button class="btn" data-action="deck">🂡 Deck viewer</button>
          <button class="btn" data-action="howto">How to play</button>
          <button class="btn" data-action="badges">🏅 Badges ${state.progress.badges.length}/${BADGES.length}</button>
          <button class="btn" data-action="sound">${state.muted ? '🔇 Sound off' : '🔊 Sound on'}</button>
        </nav>
        ${relicRow}
      </section>
    </div>
    <p class="footer-note">Mouse or <kbd>1</kbd>–<kbd>7</kbd> play a card · <kbd>←</kbd><kbd>→</kbd> + <kbd>Enter</kbd> choose ·
    <kbd>S</kbd> stoke · <kbd>M</kbd> mulligan · <kbd>D</kbd> deck · <kbd>H</kbd> help · score, life, bids and relics always on the table</p>
  </div>${state.overlay ? renderOverlay(state) : ''}`;
}

function trickSlot(state, who) {
  const played = state.table[who];
  const name = who === 'player' ? 'YOU' : state.rival.name.toUpperCase();
  const float = state.floatLabel?.who === who
    ? `<span class="float-label">${state.floatLabel.text}</span>` : '';
  if (!played) {
    const waiting = state.phase === 'play' && state.turn === who;
    return `<div class="trick-slot"><p class="slot-label">${name}</p>
      <div class="trick-empty">${waiting ? 'to play…' : '—'}</div>${float}</div>`;
  }
  return `<div class="trick-slot"><p class="slot-label">${name}${played.led ? ' · LED' : ''}</p>
    ${cardHtml(played.card, {
      size: 'large', trump: played.card.suit === state.trumpSuit, stoked: played.stoked,
      winner: state.trickWinner === who,
      loser: state.trickWinner !== null && state.trickWinner !== who,
    })}${float}</div>`;
}

export function renderTable(state) {
  const legal = state.phase === 'play' && state.turn === 'player'
    ? legalCards(state.playerHand, state.table.foe?.card.suit ?? null).map((c) => c.id)
    : [];
  const foeCards = state.rivalHand.map((card, i) => cardHtml(card, {
    size: 'foe-hand', trump: card.suit === state.trumpSuit, dealt: state.justDealt, delay: i * 70,
  })).join('');
  const playerCards = state.playerHand.map((card, i) => cardHtml(card, {
    size: 'hand', trump: card.suit === state.trumpSuit, dealt: state.justDealt, delay: 200 + i * 70,
    action: 'play-card', index: i,
    playable: legal.includes(card.id) || state.mulliganArmed,
    illegal: state.phase === 'play' && state.turn === 'player' && !legal.includes(card.id) && !state.mulliganArmed,
    selected: state.selected === i,
  })).join('');
  const trump = SUITS[state.trumpSuit];
  // Table talk, trimmed to the last three beats at readable size — the
  // depth (rival reasoning, keyword fires) without the wall of text.
  const log = state.log.slice(0, 3).map((line) => `<li>${line}</li>`).join('');
  const modeLabel = state.mode === 'daily' ? `Daily Ember · hand ${state.handNo}/3`
    : state.mode === 'quick' ? 'Quick duel' : `Campaign ${state.rivalIndex + 1}/6`;
  const activeRelics = (state.relics ?? []).map((id) => relicChip(id)).join('')
    || '<span class="chip dim-chip">no relic this duel</span>';
  return `${backdrop(18)}
  <div class="screen table-screen">
    <header class="topbar">
      <span class="brand">🔥 EMBERFALL DUEL</span>
      <span class="chip">${modeLabel}</span>
      <span class="chip">hand ${state.handNo} · trick ${Math.min(state.trickNo, 7)}</span>
      ${state.bidStreak >= 2 ? `<span class="chip streak-chip">🔥 streak ×${state.bidStreak}</span>` : ''}
      <span class="chip" style="color:${trump.colour}">★ trump: ${trump.name} ${trump.glyph}</span>
      <span class="spacer"></span>
      <span class="chip score-chip">⭐ score ${state.player.score}</span>
      <button class="btn small" data-action="deck">🂡 deck</button>
      <button class="btn small" data-action="sound">${state.muted ? '🔇' : '🔊'}</button>
      <button class="btn small" data-action="howto">? help</button>
      <button class="btn small" data-action="quit">✕ table</button>
    </header>

    <section class="duellist-row">
      ${duellistBlock('foe', state)}
      <div class="hand-row" aria-label="Opponent hand, face up">${foeCards}</div>
    </section>

    <section class="centre">
      <div class="trump-pile">
        <div class="pile-cards">
          ${cardHtml(state.trumpCard, { size: 'foe-hand', trump: true })}
          <div class="card foe-hand card-back"><span>✦</span><small>${state.deckCount} left</small></div>
        </div>
        <p>Trump is <b style="color:${trump.colour}">${trump.name}</b> — ${trump.powerText}.</p>
      </div>
      <div class="trick-zone">${trickSlot(state, 'foe')}<div class="vs-medal">VS</div>${trickSlot(state, 'player')}</div>
      <div class="log-box"><h3>TABLE TALK</h3><ul>${log}</ul></div>
    </section>

    <section class="duellist-row">
      ${duellistBlock('player', state)}
      <div class="hand-row player" aria-label="Your hand">${playerCards}</div>
    </section>

    <footer class="action-bar">
      <button class="btn small ${state.stokeArmed ? 'armed' : ''}" data-action="stoke" ${state.player.embers < state.stokeCost || state.phase !== 'play' ? 'disabled' : ''}>🔥 Stoke +4 · ${state.stokeCost} embers [S]</button>
      <button class="btn small ${state.mulliganArmed ? 'armed' : ''}" data-action="mulligan" ${state.player.embers < state.mulliganCost || state.mulliganUsed || state.phase !== 'play' ? 'disabled' : ''}>↻ Mulligan · ${state.mulliganCost === 0 ? 'free' : `${state.mulliganCost} embers`} [M]</button>
      <span class="action-relics">✦ ${activeRelics}</span>
      <span class="spacer"></span>
      <span class="chip dim-chip">keys 1–${Math.max(1, state.playerHand.length)} play</span>
    </footer>
  </div>
  ${state.banner ? `<div class="banner">${state.banner.title}<small>${state.banner.sub}</small></div>` : ''}
  ${state.phase === 'bid' ? renderBidPanel(state) : ''}
  ${state.phase === 'handEnd' ? renderHandEnd(state) : ''}
  ${state.toast ? `<div class="toast">🏅 Badge unlocked — <b>${state.toast.name}</b><br>${state.toast.text}</div>` : ''}
  ${state.overlay ? renderOverlay(state) : ''}`;
}

function renderBidPanel(state) {
  const buttons = Array.from({ length: 8 }, (_, bid) => `
    <button class="bid-btn ${bid === state.suggestedBid ? 'suggested' : ''}" data-action="bid" data-index="${bid}">
      ${bid}<small>${bid === state.suggestedBid ? '★ READ' : bid === 0 ? 'NONE' : 'TRICKS'}</small>
    </button>`).join('');
  const foeRelic = relicById(state.rival.relic);
  return `<div class="overlay"><div class="panel">
    <h2>Bid your tricks</h2>
    <p>Trump is <b style="color:${SUITS[state.trumpSuit].colour}">${SUITS[state.trumpSuit].name}</b>.
    Both hands are face-up — count your winners, mind the rival's Crowns and keyword ribbons.
    An exact bid wounds ${state.rival.name.split(' ')[0]} for <b>3 + your bid</b>;
    miss, and the wound is yours.${foeRelic ? ` Their relic: <b>✦ ${foeRelic.name}</b> — ${foeRelic.text}` : ''}</p>
    <div class="bid-row">${buttons}</div>
    <p>Press <kbd>0</kbd>–<kbd>7</kbd> or click. The ★ is your honest read of the hand.
    ${state.rival.name} bids in secret and reveals with you.</p>
  </div></div>`;
}

function renderHandEnd(state) {
  const s = state.settlement;
  const side = (label, bid, tricks, result) => `<div class="side"><b>${label}</b><br>
    bid ${bid} · took ${tricks} — ${result.exact ? `✓ EXACT! ${result.damageToOther} damage dealt` : `✗ missed by ${Math.abs(bid - tricks)}, ${result.damageToSelf} damage taken`}</div>`;
  return `<div class="overlay"><div class="panel">
    <h2>${s.player.exact ? '✓ Bid landed!' : 'The hand settles…'}</h2>
    <div class="settle-grid">
      ${side('You', state.bids.player, state.tricks.player, s.player)}
      ${side(state.rival.name, state.bids.foe, state.tricks.foe, s.foe)}
    </div>
    <p>Life — you ❤ ${Math.max(0, state.player.life)} · ${state.rival.name.split(' ')[0]} ❤ ${Math.max(0, state.foe.life)} · ⭐ score ${state.player.score}</p>
    <p style="margin:16px 0 4px"><button class="btn primary" data-action="next-hand">Deal the next hand →</button></p>
  </div></div>`;
}

export function renderDraft(state) {
  const cards = state.draftChoices.map((id, i) => {
    const relic = draftOption(id);
    return `<button type="button" class="relic-card rarity-${relic.rarity}" data-action="draft-pick" data-index="${i}"
      aria-label="Claim ${relic.name}: ${relic.text}">
      <span class="rarity-tag">${relic.rarity.toUpperCase()}</span>
      ${relicArt(id, 'big')}
      <b>${relic.name}</b>
      <span class="relic-text">${relic.text}</span>
      <small>“${relic.flavour}”</small>
      <span class="claim-tag">CLAIM [${i + 1}]</span>
    </button>`;
  }).join('');
  const owned = state.progress.relics ?? [];
  const nextRival = RIVALS[Math.min(state.rivalIndex + 1, RIVALS.length - 1)];
  return `${backdrop(30)}
  <div class="screen draft-screen">
    <p class="kicker centre-kicker">THE SPOILS OF THE TABLE</p>
    <h2 class="draft-title">✦ Claim a relic ✦</h2>
    <p class="draft-sub">${state.rival.name} is beaten. Choose one relic to carry up the Ember Court —
    it bends every duel from here on. Next: <b>${nextRival.name}</b>, ${nextRival.title}.</p>
    <div class="relic-row">${cards}</div>
    <div class="draft-foot">
      <span>${owned.length > 0 ? `✦ Already yours: ${owned.map((id) => relicChip(id)).join('')}` : '✦ Your relic cabinet is empty — this is the first.'}</span>
      <button class="btn small" data-action="skip-draft">Skip the draft</button>
    </div>
  </div>
  ${state.toast ? `<div class="toast">🏅 Badge unlocked — <b>${state.toast.name}</b><br>${state.toast.text}</div>` : ''}`;
}

export function renderEnd(state) {
  const won = state.result === 'win';
  const confetti = won ? `<div class="confetti" aria-hidden="true">${Array.from({ length: 42 }, (_, i) =>
    `<i style="left:${(i * 23.7) % 100}%;background:${['#ffd23f', '#ff7a2f', '#2fb7ff', '#58d977'][i % 4]};animation-duration:${2.6 + (i % 7) * 0.5}s;animation-delay:-${(i % 11) * 0.4}s"></i>`).join('')}</div>` : '';
  const claimed = state.claimedRelic ? draftOption(state.claimedRelic) : null;
  const owned = state.progress.relics ?? [];
  return `${backdrop(won ? 34 : 10)}${confetti}
  <div class="screen">
    <header class="topbar"><span class="brand">🔥 EMBERFALL DUEL</span>
      <span class="chip">${state.mode === 'daily' ? 'Daily Ember' : state.mode === 'quick' ? 'Quick duel' : 'Campaign'}</span>
      <span class="spacer"></span><span class="chip score-chip">⭐ score ${state.player.score}</span></header>
    <div class="end-layout">
      <section>
        <p class="kicker">${won ? 'THE TABLE IS YOURS' : 'THE HEARTH GOES COLD'}</p>
        <p class="end-word ${won ? 'win' : 'loss'}">${won ? 'VICTORY!' : 'DEFEAT'}</p>
        <p class="end-sub">${won
          ? `${state.rival.name} bows over the ember table. “${state.rival.taunt}” — not today.`
          : `${state.rival.name} gathers the cards in silence. “${state.rival.taunt}” Bid truer, and return.`}</p>
        <div class="end-stats">
          <div class="stat"><b>${state.player.score}</b><span>SCORE</span></div>
          <div class="stat"><b>${Math.max(0, state.player.life)} ❤</b><span>YOUR LIFE</span></div>
          <div class="stat"><b>${Math.max(0, state.foe.life)} ❤</b><span>RIVAL LIFE</span></div>
          <div class="stat"><b>${state.handNo}</b><span>HANDS</span></div>
        </div>
        ${claimed ? `<p class="claimed-banner">${relicArt(claimed.id)}<span>Relic claimed — <b>${claimed.name}</b>: ${claimed.text}</span></p>` : ''}
        <nav class="menu">
          ${won && state.mode === 'campaign' && state.canClaim && !claimed
            ? '<button class="btn primary" data-action="claim-relic">✦ Claim a relic →</button>' : ''}
          ${won && state.mode === 'campaign' && state.rivalIndex < RIVALS.length - 1
            ? `<button class="btn ${claimed || !state.canClaim ? 'primary' : ''}" data-action="next-rival">⚔ Face ${RIVALS[state.rivalIndex + 1].name.replace(/^The /, 'the ')} →</button>` : ''}
          <button class="btn ${won && state.mode === 'campaign' ? '' : 'primary'}" data-action="rematch">↻ Rematch</button>
          <button class="btn" data-action="quit">Title &amp; map</button>
        </nav>
      </section>
      <section>${campaignMap(state, true)}
      <p class="footer-note">Badges ${state.progress.badges.length}/${BADGES.length} · duels ${state.progress.stats.duels} · wins ${state.progress.stats.wins} · exact bids ${state.progress.stats.exactBids}</p>
      ${owned.length > 0 ? `<div class="owned-relics"><span>✦ Your relics</span>${owned.map((id) => relicChip(id)).join('')}</div>` : ''}
      </section>
    </div>
  </div>${state.toast ? `<div class="toast">🏅 Badge unlocked — <b>${state.toast.name}</b><br>${state.toast.text}</div>` : ''}`;
}

export function renderOverlay(state) {
  if (state.overlay === 'howto') {
    return `<div class="overlay"><div class="panel wide-panel">
      <h2>How Emberfall Duel works</h2>
      <ul class="howto">
        <li><b>Open table.</b> Seven cards each, both hands face-up, one card turned up for trump. Nothing is hidden — only outplayed. Trick pips track both bids: land exactly on the gold ring.</li>
        <li><b>Bid first.</b> Name exactly how many of the 7 tricks you will take. Exact: the rival takes 3 + your bid damage. Miss: you take the miss + 2. The rival bids too.</li>
        <li><b>Tricks.</b> The leader plays, the other must follow suit if able. Highest of the led suit wins — unless trump is played, which beats everything but higher trump. Trick winner leads next.</li>
        <li><b>Suit powers.</b> Winning with <b>Ember</b> burns 1 life, <b>Tide</b> mends +1, <b>Thorn</b> raises a +2 ward (soaks damage), <b>Star</b> gathers 2 embers + 15 score.</li>
        <li><b>Keyword ribbons.</b> ⚡ <b>SURGE</b> Sparks (1) pay +2 embers when played. ◉ <b>ECHO</b> Mirrors (7) repeat their suit power twice on a win. ⛨ <b>SHIELD</b> Storms (8) raise +3 ward when they lose. ♛ <b>CROWN</b> (9) taxes the loser 1 extra life on a win.</li>
        <li><b>Embers.</b> Stoke (3) gives your card +4 this trick — steal a trick you would lose. Mulligan (2, once a hand) swaps a card with the deck. Star tricks and Surge Sparks refill your purse.</li>
        <li><b>Relic draft.</b> Win a campaign duel, claim 1 of 3 relics — more life, cheaper stokes, deeper mending, heavier Crown tax. Relics persist up the Ember Court; Quick and Daily duels lend you one. Every rival carries a signature relic, shown beside their name.</li>
        <li><b>Win the duel</b> by reducing the rival's life to zero across hands. Climb the campaign map past all six rivals (replay anyone beaten), or chase the seeded Daily Ember.</li>
        <li><b>Keys:</b> <kbd>0</kbd>–<kbd>7</kbd> bid/play, <kbd>←</kbd><kbd>→</kbd> + <kbd>Enter</kbd>, <kbd>S</kbd> stoke, <kbd>M</kbd> mulligan, <kbd>D</kbd> deck, <kbd>H</kbd> help, <kbd>Esc</kbd> close.</li>
      </ul>
      <p style="margin-top:14px"><button class="btn primary" data-action="close-overlay">Back to the table</button></p>
    </div></div>`;
  }
  if (state.overlay === 'deck') {
    const deck = buildDeck();
    const rows = SUIT_IDS.map((suitId) => {
      const suit = SUITS[suitId];
      const cards = deck.filter((c) => c.suit === suitId)
        .map((card) => cardHtml(card, { size: 'mini', trump: suitId === state.trumpSuit && state.screen === 'table' }))
        .join('');
      return `<div class="deck-row"><span class="deck-suit" style="color:${suit.colour}">${suit.glyph}<b>${suit.name}</b><small>${suit.power}</small></span><div class="deck-cards">${cards}</div></div>`;
    }).join('');
    const legend = Object.values(KEYWORDS)
      .map((k) => `<span class="chip kw-chip" style="background:${k.bg};color:${k.colour}">${KEYWORD_SHORT[k.id]} — ${k.text}</span>`).join('');
    return `<div class="overlay"><div class="panel deck-panel">
      <h2>🂡 The 36-card Emberfall deck</h2>
      <p>Four suits, ranks Spark 1 to Crown 9. Keyword ribbons ride on every 1, 7, 8 and 9.</p>
      ${rows}
      <div class="suit-powers deck-legend">${legend}</div>
      <p><button class="btn primary" data-action="close-overlay">Back</button></p>
    </div></div>`;
  }
  const cells = BADGES.map((badge) => {
    const has = state.progress.badges.includes(badge.id);
    return `<div class="badge-cell ${has ? '' : 'locked'}"><b>${has ? '🏅' : '🔒'} ${badge.name}</b>${badge.text}</div>`;
  }).join('');
  return `<div class="overlay"><div class="panel wide-panel">
    <h2>🏅 Badge cabinet</h2>
    <p>${state.progress.badges.length} of ${BADGES.length} earned · duels ${state.progress.stats.duels} · wins ${state.progress.stats.wins} · best score ${state.progress.stats.bestScore} · relics ${(state.progress.relics ?? []).length}/8</p>
    <div class="badge-grid">${cells}</div>
    <p><button class="btn primary" data-action="close-overlay">Back</button></p>
  </div></div>`;
}
