// render.js — all DOM rendering: title screen, the open table (both hands
// face-up), bid panel, hand settlement, win/loss screens, how-to and badges.
// Pure string building from state; main.js owns the state and the events.

import { SUITS, RANK_NAMES, suitArt, makeCard } from './cards.js';
import { RIVALS } from './rivals.js';
import { BADGES } from './achievements.js';
import { legalCards } from './engine.js';

export function emberField(count = 26) {
  let sparks = '';
  for (let i = 0; i < count; i += 1) {
    const left = (i * 37.7) % 100;
    const size = 3 + ((i * 13) % 6);
    const duration = 7 + ((i * 7) % 9);
    const delay = -((i * 1.37) % 12);
    sparks += `<i style="left:${left}%;width:${size}px;height:${size}px;animation-duration:${duration}s;animation-delay:${delay}s"></i>`;
  }
  return `<div class="embers" aria-hidden="true">${sparks}</div>`;
}

export function cardHtml(card, options = {}) {
  const suit = SUITS[card.suit];
  const classes = ['card', `suit-${card.suit}`, options.size ?? 'hand'];
  if (options.trump) classes.push('trump');
  if (options.dealt) classes.push('dealt');
  if (options.winner) classes.push('winner-glow');
  if (options.playable) classes.push('playable');
  if (options.illegal) classes.push('illegal');
  if (options.selected) classes.push('selected');
  const corner = `<span class="corner tl"><b>${card.rank}</b>${suit.glyph}</span>`
    + `<span class="corner br"><b>${card.rank}</b>${suit.glyph}</span>`;
  const inner = `${corner}${options.trump ? '<span class="trump-tag">★ TRUMP</span>' : ''}`
    + `${suitArt(card.suit)}<span class="card-name">${RANK_NAMES[card.rank]} of ${suit.name}s</span>`
    + `<span class="card-power">${suit.power} · ${card.rank} pts</span>`
    + `${options.stoked ? '<span class="stoked-tag">🔥 STOKED +4</span>' : ''}`;
  const style = options.delay ? ` style="animation-delay:${options.delay}ms"` : '';
  const label = `${card.name}, value ${card.rank}${options.trump ? ', trump' : ''}`;
  if (options.action) {
    return `<button type="button" class="${classes.join(' ')}" data-action="${options.action}" data-index="${options.index}" aria-label="${label}"${style}>${inner}</button>`;
  }
  return `<div class="${classes.join(' ')}" role="img" aria-label="${label}"${style}>${inner}</div>`;
}

function duellistStats(who, state) {
  const side = who === 'player' ? state.player : state.foe;
  const bid = state.bids[who];
  const tricks = state.tricks[who];
  const lifePct = Math.max(0, Math.min(100, (side.life / side.maxLife) * 100));
  return `<div class="stats">
    <span class="life-bar ${who === 'foe' ? 'foe' : ''}"><i style="width:${lifePct}%"></i></span>
    <span class="chip">❤ ${Math.max(0, side.life)}/${side.maxLife}</span>
    ${side.ward > 0 ? `<span class="chip">🛡 ward ${side.ward}</span>` : ''}
    <span class="chip">🔥 ${side.embers} embers</span>
    <span class="chip">bid ${bid ?? '—'} · tricks ${tricks}</span>
  </div>`;
}

export function renderTitle(state) {
  const fan = [makeCard('ember', 9), makeCard('tide', 8), makeCard('thorn', 7), makeCard('star', 9)]
    .map((card, i) => cardHtml(card, { size: 'hand', trump: i === 0 })).join('');
  const ladder = RIVALS.map((rival, i) => {
    const beaten = i < state.progress.unlockedRival;
    const locked = i > state.progress.unlockedRival;
    return `<div class="rung ${beaten ? 'beaten' : ''} ${locked ? 'locked' : ''}">
      <span class="sigil">${suitArt(rival.sigil)}</span>
      <span class="who">${i + 1}. ${rival.name}<small>${rival.title} · ❤ ${rival.life}</small></span>
      <span>${beaten ? '✓ beaten' : locked ? '🔒' : '⚔ next'}</span></div>`;
  }).join('');
  const powers = Object.values(SUITS)
    .map((s) => `<span class="chip" style="color:${s.colour}">${s.glyph} ${s.name} — ${s.power}</span>`).join('');
  const nextRival = RIVALS[Math.min(state.progress.unlockedRival, RIVALS.length - 1)];
  return `${emberField()}
  <div class="screen">
    <div class="title-layout">
      <section>
        <p class="kicker">AN OPEN-TABLE CARD DUEL</p>
        <h1 class="game-title">EMBERFALL<br>DUEL</h1>
        <p class="tagline">Both hands lie face-up. Bid exactly how many of the seven
        tricks you will take, then outplay a rival who can see every card you hold.</p>
        <div class="title-fan">${fan}</div>
        <div class="suit-powers">${powers}</div>
      </section>
      <section>
        <div class="ladder"><h2>⚔ THE EMBER COURT LADDER</h2>${ladder}</div>
        <nav class="menu">
          <button class="btn primary" data-action="campaign">⚔ Campaign — face ${nextRival.name.split(' ')[0]}</button>
          <button class="btn" data-action="quick">Quick duel</button>
          <button class="btn" data-action="daily">☀ Daily Ember</button>
          <button class="btn" data-action="howto">How to play</button>
          <button class="btn" data-action="badges">🏅 Badges ${state.progress.badges.length}/${BADGES.length}</button>
        </nav>
      </section>
    </div>
    <p class="footer-note">Mouse or <kbd>1</kbd>–<kbd>7</kbd> play a card · <kbd>←</kbd><kbd>→</kbd> + <kbd>Enter</kbd> choose ·
    <kbd>S</kbd> stoke · <kbd>M</kbd> mulligan · <kbd>H</kbd> help · score, life and bids always on the table</p>
  </div>${state.overlay ? renderOverlay(state) : ''}`;
}

function trickSlot(state, who) {
  const played = state.table[who];
  const name = who === 'player' ? 'YOU' : state.rival.name.toUpperCase();
  if (!played) {
    const waiting = state.phase === 'play' && state.turn === who;
    return `<div class="trick-slot"><p class="slot-label">${name}</p>
      <div class="trick-empty">${waiting ? 'to play…' : '—'}</div></div>`;
  }
  return `<div class="trick-slot"><p class="slot-label">${name}${played.led ? ' · LED' : ''}</p>
    ${cardHtml(played.card, { size: 'large', trump: played.card.suit === state.trumpSuit, stoked: played.stoked, winner: state.trickWinner === who })}</div>`;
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
  const log = state.log.slice(0, 4).map((line) => `<li>${line}</li>`).join('');
  const modeLabel = state.mode === 'daily' ? `Daily Ember · hand ${state.handNo}/3`
    : state.mode === 'quick' ? 'Quick duel' : `Campaign · rival ${state.rivalIndex + 1}/6`;
  return `${emberField(18)}
  <div class="screen">
    <header class="topbar">
      <span class="brand">🔥 EMBERFALL DUEL</span>
      <span class="chip">${modeLabel}</span>
      <span class="chip">hand ${state.handNo} · trick ${Math.min(state.trickNo, 7)}/7</span>
      <span class="chip" style="color:${trump.colour}">★ trump: ${trump.name} ${trump.glyph}</span>
      <span class="spacer"></span>
      <span class="chip">⭐ score ${state.player.score}</span>
      <button class="btn small" data-action="sound">${state.muted ? '🔇 sound off' : '🔊 sound on'}</button>
      <button class="btn small" data-action="howto">? help</button>
      <button class="btn small" data-action="quit">✕ table</button>
    </header>

    <section class="duellist-row">
      <div class="portrait" style="--ring:${state.rival.colour}">${suitArt(state.rival.sigil)}</div>
      <div class="duellist-id">
        <p class="name">${state.rival.name}</p>
        <p class="title">${state.rival.title}</p>
        ${duellistStats('foe', state)}
      </div>
      <div class="hand-row" aria-label="Opponent hand, face up">${foeCards}</div>
    </section>

    <section class="centre">
      <div class="trump-pile">
        <div class="pile-cards">
          ${cardHtml(state.trumpCard, { size: 'foe-hand', trump: true })}
          <div class="card foe-hand card-back">✦</div>
        </div>
        <p>Trump is <b style="color:${trump.colour}">${trump.name}</b> — ${trump.powerText}.<br>Deck: ${state.deckCount} cards</p>
      </div>
      <div class="trick-zone">${trickSlot(state, 'foe')}${trickSlot(state, 'player')}</div>
      <div class="log-box"><h3>TABLE TALK</h3><ul>${log}</ul></div>
    </section>

    <section class="duellist-row">
      <div class="portrait" style="--ring:#ffb35c">${suitArt('ember')}</div>
      <div class="duellist-id">
        <p class="name">You, the Challenger</p>
        <p class="title">${state.phase === 'bid' ? 'Name your tricks…' : state.phase === 'resolve' ? 'The trick is decided…' : state.turn === 'player' ? 'Your play — follow suit if you can' : `${state.rival.name.split(' ')[0]} is thinking…`}</p>
        ${duellistStats('player', state)}
      </div>
      <div class="hand-row player" aria-label="Your hand">${playerCards}</div>
      <div class="actions">
        <button class="btn small ${state.stokeArmed ? 'armed' : ''}" data-action="stoke" ${state.player.embers < 3 || state.phase !== 'play' ? 'disabled' : ''}>🔥 Stoke +4 (3 embers) [S]</button>
        <button class="btn small ${state.mulliganArmed ? 'armed' : ''}" data-action="mulligan" ${state.player.embers < 2 || state.mulliganUsed || state.phase !== 'play' ? 'disabled' : ''}>↻ Mulligan (2 embers) [M]</button>
        <span class="chip">keys 1–${state.playerHand.length} play</span>
      </div>
    </section>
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
  return `<div class="overlay"><div class="panel">
    <h2>Bid your tricks</h2>
    <p>Trump is <b style="color:${SUITS[state.trumpSuit].colour}">${SUITS[state.trumpSuit].name}</b>.
    Both hands are face-up — count your winners, mind the rival's Crowns.
    An exact bid wounds ${state.rival.name.split(' ')[0]} for <b>3 + your bid</b>;
    miss, and the wound is yours. The ★ is your honest read of the hand.</p>
    <div class="bid-row">${buttons}</div>
    <p>Press <kbd>0</kbd>–<kbd>7</kbd> or click. ${state.rival.name} bids in secret and reveals with you.</p>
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

export function renderEnd(state) {
  const won = state.result === 'win';
  const ladder = RIVALS.map((rival, i) => {
    const beaten = i < state.progress.unlockedRival || (won && i === state.rivalIndex && state.mode === 'campaign');
    return `<div class="rung ${beaten ? 'beaten' : ''} ${i > state.progress.unlockedRival ? 'locked' : ''}">
      <span class="sigil">${suitArt(rival.sigil)}</span>
      <span class="who">${i + 1}. ${rival.name}<small>${rival.title}</small></span>
      <span>${beaten ? '✓' : i === state.rivalIndex ? (won ? '✓' : '✗') : ''}</span></div>`;
  }).join('');
  const confetti = won ? `<div class="confetti" aria-hidden="true">${Array.from({ length: 42 }, (_, i) =>
    `<i style="left:${(i * 23.7) % 100}%;background:${['#ffd23f', '#ff7a2f', '#2fb7ff', '#58d977'][i % 4]};animation-duration:${2.6 + (i % 7) * 0.5}s;animation-delay:-${(i % 11) * 0.4}s"></i>`).join('')}</div>` : '';
  return `${emberField(won ? 34 : 10)}${confetti}
  <div class="screen">
    <header class="topbar"><span class="brand">🔥 EMBERFALL DUEL</span>
      <span class="chip">${state.mode === 'daily' ? 'Daily Ember' : state.mode === 'quick' ? 'Quick duel' : 'Campaign'}</span>
      <span class="spacer"></span><span class="chip">⭐ score ${state.player.score}</span></header>
    <div class="end-layout">
      <section>
        <p class="kicker">${won ? 'THE TABLE IS YOURS' : 'THE EMBERS GO COLD'}</p>
        <p class="end-word ${won ? 'win' : 'loss'}">${won ? 'VICTORY!' : 'DEFEAT'}</p>
        <p class="end-sub">${won
          ? `${state.rival.name} bows over the ash-wood table. “${state.rival.taunt}” — not tonight.`
          : `${state.rival.name} gathers the cards in silence. “${state.rival.taunt}” Bid truer, and return.`}</p>
        <div class="end-stats">
          <div class="stat"><b>${state.player.score}</b><span>SCORE</span></div>
          <div class="stat"><b>${Math.max(0, state.player.life)} ❤</b><span>YOUR LIFE</span></div>
          <div class="stat"><b>${Math.max(0, state.foe.life)} ❤</b><span>RIVAL LIFE</span></div>
          <div class="stat"><b>${state.handNo}</b><span>HANDS</span></div>
        </div>
        <nav class="menu">
          ${won && state.mode === 'campaign' && state.rivalIndex < RIVALS.length - 1
            ? '<button class="btn primary" data-action="next-rival">⚔ Face the next rival →</button>' : ''}
          <button class="btn ${won && state.mode === 'campaign' ? '' : 'primary'}" data-action="rematch">↻ Rematch</button>
          <button class="btn" data-action="quit">Title screen</button>
        </nav>
      </section>
      <section><div class="ladder"><h2>⚔ THE EMBER COURT LADDER</h2>${ladder}</div>
      <p class="footer-note">Badges ${state.progress.badges.length}/${BADGES.length} · duels ${state.progress.stats.duels} · wins ${state.progress.stats.wins} · exact bids ${state.progress.stats.exactBids}</p></section>
    </div>
  </div>${state.toast ? `<div class="toast">🏅 Badge unlocked — <b>${state.toast.name}</b><br>${state.toast.text}</div>` : ''}`;
}

export function renderOverlay(state) {
  if (state.overlay === 'howto') {
    return `<div class="overlay"><div class="panel">
      <h2>How Emberfall Duel works</h2>
      <ul class="howto">
        <li><b>Open table.</b> Seven cards each, both hands face-up, one card turned up for trump. Nothing is hidden — only outplayed.</li>
        <li><b>Bid first.</b> Name exactly how many of the 7 tricks you will take. Exact: the rival takes 3 + your bid damage. Miss: you take the miss + 2. The rival bids too.</li>
        <li><b>Tricks.</b> The leader plays, the other must follow suit if able. Highest of the led suit wins — unless trump is played, which beats everything but higher trump. Trick winner leads next.</li>
        <li><b>Suit powers.</b> Winning with <b>Ember</b> burns 1 life, <b>Tide</b> mends 1, <b>Thorn</b> wards +2 (soaks damage), <b>Star</b> gathers 2 embers + 15 score.</li>
        <li><b>Embers.</b> Stoke (3) gives your card +4 this trick — steal a trick you would lose. Mulligan (2, once a hand) swaps a card with the deck.</li>
        <li><b>Win the duel</b> by reducing the rival's life to zero across hands. Climb all six rivals of the Ember Court, or chase the seeded Daily Ember.</li>
        <li><b>Keys:</b> <kbd>0</kbd>–<kbd>7</kbd> bid/play, <kbd>←</kbd><kbd>→</kbd> + <kbd>Enter</kbd>, <kbd>S</kbd> stoke, <kbd>M</kbd> mulligan, <kbd>H</kbd> help, <kbd>Esc</kbd> close.</li>
      </ul>
      <p style="margin-top:14px"><button class="btn primary" data-action="close-overlay">Back to the table</button></p>
    </div></div>`;
  }
  const cells = BADGES.map((badge) => {
    const has = state.progress.badges.includes(badge.id);
    return `<div class="badge-cell ${has ? '' : 'locked'}"><b>${has ? '🏅' : '🔒'} ${badge.name}</b>${badge.text}</div>`;
  }).join('');
  return `<div class="overlay"><div class="panel">
    <h2>🏅 Badge cabinet</h2>
    <p>${state.progress.badges.length} of ${BADGES.length} earned · duels ${state.progress.stats.duels} · wins ${state.progress.stats.wins} · best score ${state.progress.stats.bestScore}</p>
    <div class="badge-grid">${cells}</div>
    <p><button class="btn primary" data-action="close-overlay">Back</button></p>
  </div></div>`;
}
