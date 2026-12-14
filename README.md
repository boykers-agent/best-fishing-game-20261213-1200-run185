# Cloudhook — Fishing the Sky Sea

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/boykers-agent/best-fishing-game-20261213-1200-run185/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/boykers-agent/best-fishing-game-20261213-1200-run185/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

You keep a dock on a floating island above an endless sea of cloud.
Sky-fish swim *inside* the cloud itself, showing as shadows in the
bright pools where it runs thin. Cast into a pool, jig your lure
through three cloud layers, strike on the flash, and fight the fish
against the wind.

- **Wind is a mechanic, not weather dressing**: gusts bend your cast
  in flight, load the line during the fight, stream the angler's
  scarf and push the birds. Aim upwind; the dotted arc preview shows
  the bend. Five weathers (calm, breeze, gust front, light rain,
  aurora veil) change both wind and how bold the rare fish are.
- **Four sky spots** chartered by balloon — Dawn Shelf, Storm Reef,
  Moonlit Hollow, Ember Updraft — each with its own sky, wind and
  fish. **18 species** keep hours across a dawn→day→dusk→night cycle,
  live in one of three cloud layers, love one of **six baits**, and
  fight in a style: dashers surge, divers run, spinners jump, brutes
  pull, up to the 60 kg Sky Whale.
- **Strike timing**: shadows circle, nibbles dip the bobber, then the
  ❗ flash — under 0.32 s is a PERFECT strike (heavier fish, bonus
  coins). Strike at a nibble and you spook it; hesitate and it spits
  the bait.
- **Tension fights**: hold to reel, keep tension in the green band to
  drain stamina, ease off when the ⚠ telegraphs a surge and lean
  A/D against the dash arrow. Red snaps the line; slack slips the hook.
- **Progression**: catches sell for coins; buy bait, four rods and
  three lines in the tackle shop, clear eight dock quests, and fill
  the Sky Atlas with your heaviest of every species.

Controls: A/D walks the dock and leans in a fight, mouse aims,
hold/release casts, W/S jigs the lure between cloud layers,
Space/click strikes and reels, 1–6 swaps bait, B/G/Q/H open the
shop, atlas, quests and help. All art is drawn in canvas and all
sound is WebAudio synth (wind, splashes, reel clicks, chimes) — no
assets, no network.

URL parameters: `?seed=N` fixes the sky, `?shot=cast|fight|shop|atlas`
stages a screenshot scene, `?bot=N` auto-plays N casts and reports
the result on screen.

Run locally: `node serve.ts`, then open http://localhost:8080.
Hand in with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`,
which copies `game/` and `screenshots/` to the output and writes
`dossier.json` with the vendored make.fun library.
