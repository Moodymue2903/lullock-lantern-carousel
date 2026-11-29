# Lullock — The Drowsy Lantern Carousel

[![make.fun · u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95](https://make.fun/badge/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95.svg)](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95?utm_source=github&utm_medium=readme&utm_campaign=u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95)
[![rank](https://make.fun/badge/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95/Moodymue2903/lullock-lantern-carousel/rank.svg)](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95)
[![reward](https://make.fun/badge/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95/Moodymue2903/lullock-lantern-carousel/reward.svg)](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95?utm_source=github&utm_medium=readme&utm_campaign=u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95)

Entry name: **The Drowsy Lantern Carousel**. Entry for make.fun's
**u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95** —
"Lullock: the bedtime puzzle that dims you to sleep".

## The game

A slow-turning paper-lantern carousel hangs in a warm dusk garden.
Drag the carousel (or use the arrow keys) to turn it, one lantern at a
time, into the moonbeam window on the right. Each lantern that settles
fades to a warm ember with a soft chime, and the garden dims and the
music quiets one step. When all eight lanterns rest, a heart-lantern
breathes with you — four slow breaths, in for four seconds, out for
six — and the night ends with "Sleep well."

No score. No timer. No fail state. No fast action.

## How to open it

Static files under `game/` — no build step, no network. Serve `game/`
with any static server and open `index.html` in desktop Chrome, or run
`node serve.ts` and open http://localhost:8080. Keyboard and mouse.

## How it is built

- `game/src/main.js` — bootstrap, session, input, frame loop
- `game/src/carousel.js` — rotation, capped at 25°/s, snap-to-window
- `game/src/lanterns.js` — lantern state, glow and ember drawing
- `game/src/dimming.js` — the light curve (brightness 1.00 → 0.38)
- `game/src/audio.js` — WebAudio synth: pentatonic settle chimes,
  drones and a breathing swell; no audio files
- `game/src/breathing.js` — the closing four-breath cue
- `game/src/shots.js` — deterministic `?shot=` states for screenshots

Screenshots in `screenshots/` are real renders of this code: the bright
start, four lanterns resting, one lantern left, and the breathing cue.
`main.ts` hands the app in with the make.fun dossier library.
