# Emberfall Duel — the open-table card duel

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/iglurbae/makefun-emberfall-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/iglurbae/makefun-emberfall-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

Entered in the make.fun bounty [Make the best card game](https://make.fun/bounty/best-card-game-20261218-0000).

**Both hands lie face-up. Bid exactly how many of the seven tricks you will
take — then outplay a rival who can see every card you hold.**

Emberfall Duel is a complete, original card game for desktop browser,
keyboard and mouse, static files with no network requests. The title screen
teaches the whole game in a three-step strip beside the campaign map; the
open table keeps both hands readable with life, score, bids and relics in
one tidy strip per duellist; a relic draft sits between rivals; and win and
loss screens close every duel. All of it is in the screenshots.

## The duel

- **36 original cards**: four suits told apart by colour *and* shape —
  Ember ▲ (flame), Tide ● (droplet), Thorn ❦ (leaf), Star ★ — ranks Spark 1
  through Crown 9, each face carrying a suit band, big rank numeral,
  emblem art and its power in plain text.
- **Bid first**: seven cards each, one turned up for trump. Name exactly
  how many tricks you will take. Exact wounds the rival for 3 + your bid;
  miss and the wound is yours. The rival bids too, in secret. Trick pips
  with a gold bid ring track both bids at a glance, and an
  **exact-bid streak** pays bonus score from the second landed bid on.
- **Tricks**: follow suit if you can; highest of the led suit wins unless
  trump is played. The trick winner leads next — and their suit fires:
  Ember **burns** 1 life, Tide **mends** +1, Thorn **wards** +2,
  Star **gathers** 2 embers and 15 score. A Crown Clash banner and
  floating labels announce every resolution over the winning card.
- **Keyword ribbons** printed on every 1, 7, 8 and 9: ⚡ **SURGE** Sparks
  pay +2 embers when played, ◉ **ECHO** Mirrors repeat their suit power
  twice on a win, ⛨ **SHIELD** Storms raise +3 ward when they lose,
  ♛ **CROWN** taxes the loser 1 extra life on a win.
- **Embers**: Stoke (3) gives your card +4 to steal a trick; Mulligan (2,
  once a hand) swaps a card with the deck. Star tricks and Surge Sparks
  refill your purse.
- **Life totals** decide the duel across hands: you 24, rivals 20–34.

## Campaign map, relic draft, six rivals

Climb **the Ember Court** — a winding campaign map of six open-table
duellists, each with a distinct portrait medallion: Pip the Kindling, Mara
Tidecaller, Brother Thorn, Sella Star-Reader, Captain Cindervane and the
Ash Oracle. Each has a readable tell, honest trick estimation (keywords
included), cheapest-winner play, Crown-saving, Shield-ducking and
stoke-steals that sharpen with skill — and a **signature relic** shown
beside their name. Table talk narrates the rival's reasoning as it plays.

Win a campaign duel and **draft 1 of 3 relics** — Ember Heart (+4 life),
Gilded Purse, Thorn Sigil, Stoke Forge, Tide Charm, Star Lens, Crownbrand,
Second Wind — which bend every later duel and persist in `localStorage`.
Quick duels and the seeded **Daily Ember** (three hands, same deal all
day) lend you one relic for the duel. Sixteen badges, lifetime stats,
ladder progress and your relic cabinet all persist. A **deck viewer**
shows all 36 cards with the keyword legend.

## Feel

The ember court at night: court arches, hearth glow, drifting sparks.
Cards deal in with weight, lift on hover, glow when trump, lunge when
they take a trick and dim when they lose one; Crown Clash banners,
floating power labels, a pulsing next-rival node, confetti on victory —
and every slide, flip, surge zap, echo chime, shield clang and relic
flourish is synthesised live with WebAudio. No audio or image files.

## Controls

Mouse, or keys `0`–`7` to bid/play, `←`/`→` + `Enter` to choose, `S`
stoke, `M` mulligan, `D` deck viewer, `H` help, `1`–`3` to claim a relic,
`Esc` close. Map nodes are clickable — replay anyone you have beaten.

## Run it

```sh
node serve.ts            # serves game/ at http://localhost:8080
node --test tests/engine.test.mjs   # rules tests (pure engine/AI/relics)
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # hand-in + dossier
```

Screenshot scenes are deterministic renders of the real game state:
`?shot=cover|title|draft|win|loss|full|deck`.

## Source layout

| File | Job |
| --- | --- |
| `game/index.html` | page shell |
| `game/styles.css` | ember-court night, arches, ribbon cards, map, draft |
| `game/src/cards.js` | suits, keywords, deck, seeded shuffle, SVG suit art |
| `game/src/relics.js` | eight relics, draft logic, SVG relic art |
| `game/src/rivals.js` | the six-rival ladder and their signature relics |
| `game/src/engine.js` | pure rules: deal, trick strength, powers, bids |
| `game/src/ai.js` | rival bidding and card play heuristics |
| `game/src/audio.js` | WebAudio synth sound effects |
| `game/src/achievements.js` | badges, relics and saved progress |
| `game/src/render.js` | title/map, table, draft, deck, win/loss screens |
| `game/src/main.js` | state machine, input, screenshot scenes |
| `tests/engine.test.mjs` | Node rules tests |
| `main.ts` | hand-in program writing the dossier |
| `vendor/makefun-game.ts` | kit library, unchanged |

MIT licensed. Original names, art, sounds and mechanics.
