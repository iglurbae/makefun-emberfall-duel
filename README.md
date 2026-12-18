# Emberfall Duel — an open-table card duel

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/iglurbae/makefun-emberfall-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/iglurbae/makefun-emberfall-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

Entered in the make.fun bounty [Make the best card game](https://make.fun/bounty/best-card-game-20261218-0000).

**Both hands lie face-up. Bid exactly how many of the seven tricks you will
take — then outplay a rival who can see every card you hold.**

Emberfall Duel is a complete, original card game for desktop browser,
keyboard and mouse, static files with no network requests. Title screen,
open table with both hands readable, life/score/bids always visible, and
win and loss screens are all in the screenshots.

## The duel

- **36 original cards**: four suits told apart by colour *and* shape —
  Ember ▲ (flame), Tide ● (droplet), Thorn ❦ (leaf), Star ★ — ranks
  Spark 1 through Crown 9.
- **Bid first**: seven cards each, one turned up for trump. Name exactly
  how many tricks you will take. Exact wounds the rival for 3 + your bid;
  miss and the wound is yours. The rival bids too, in secret.
- **Tricks**: follow suit if you can; highest of the led suit wins unless
  trump is played. The trick winner leads next — and their suit fires:
  Ember **burns** 1 life, Tide **mends** 1, Thorn **wards** +2, Star
  **gathers** 2 embers and 15 score.
- **Embers**: Stoke (3) gives your card +4 to steal a trick; Mulligan (2,
  once a hand) swaps a card with the deck. Star tricks refill your purse.
- **Life totals** decide the duel across hands: you 24, rivals 20–34.

## Six rivals, three modes, twelve badges

Climb the Ember Court ladder — Pip the Kindling, Mara Tidecaller, Brother
Thorn, Sella Star-Reader, Captain Cindervane and the Ash Oracle — each
with a readable tell, honest trick estimation, cheapest-winner play,
Crown-saving and stoke-steals that sharpen with skill. Or take a Quick
duel, or the seeded **Daily Ember** (three hands, same deal all day).
Twelve badges, lifetime stats and ladder progress persist in
`localStorage`.

## Feel

Cards deal in with weight, lift on hover, glow when trump, and slam into
Crown Clash and Trump Crown banners; embers drift up the lamplit table,
victory rains confetti, and every slide, flip, chime and flourish is
synthesised live with WebAudio — no audio or image files at all.

## Controls

Mouse, or keys `0`–`7` to bid/play, `←`/`→` + `Enter` to choose, `S`
stoke, `M` mulligan, `H` help, `Esc` close.

## Run it

```sh
node serve.ts            # serves game/ at http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # hand-in + dossier
```

## Source layout

| File | Job |
| --- | --- |
| `game/index.html` | page shell |
| `game/styles.css` | lamplit table, parchment cards, banners |
| `game/src/cards.js` | suits, deck, seeded shuffle, SVG suit art |
| `game/src/rivals.js` | the six-rival campaign ladder |
| `game/src/engine.js` | pure rules: deal, trick strength, powers, bids |
| `game/src/ai.js` | rival bidding and card play heuristics |
| `game/src/audio.js` | WebAudio synth sound effects |
| `game/src/achievements.js` | badges and saved progress |
| `game/src/render.js` | title, table, bid, settlement, win/loss screens |
| `game/src/main.js` | state machine, input, screenshot scenes |
| `main.ts` | hand-in program writing the dossier |
| `vendor/makefun-game.ts` | kit library, unchanged |

MIT licensed. Original names, art, sounds and mechanics.
