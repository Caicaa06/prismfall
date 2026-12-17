# Prismfall — Keeper of the Last Light

An original mirror light-routing puzzle for the desktop browser, built for
OpenGame Game Jam #1 (Puzzle & casual).

The last prisms of the sky-temple have gone dark. You are their keeper:
turn the mirrors, split the beams and bend light through the veils to wake
every crystal across **12 handcrafted chambers**.

## How to play

- **Goal:** light **every crystal** with a beam of its own colour, all at
  the same time.
- **Mirrors** flip between `/` and `\`. Beams bounce off them at a right
  angle.
- **Splitters** (diamond prisms, from chamber 5) let a beam pass straight
  through *and* reflect a second beam — one light, two paths. They rotate
  like mirrors.
- **Veil portals** (swirling rings, from chamber 6) carry a beam to the
  matching ring, keeping its direction.
- **Walls** block light. Crystals let any beam pass through, but only wake
  for their own colour. Beams may cross each other freely.
- Finish in as few moves as you can: match **par** for three stars.
  Progress, best scores and unlocks are saved in your browser
  (`localStorage`) — no account, no login.

## Controls

| Input | Action |
| --- | --- |
| Mouse click / tap | Rotate the clicked mirror or splitter |
| Arrow keys / `WASD` | Move the keyboard cursor |
| `Space` / `Enter` | Rotate the mirror under the cursor |
| `H` | Hint — glows on a mirror worth turning (small score cost) |
| `U` | Undo last rotation |
| `R` | Restart chamber |
| `M` | Mute / unmute |
| `Esc` / `P` | Pause / help overlay |

Fully playable with mouse only or keyboard only. The board resizes to fill
the window at any size.

## Running it

Static files only — no build step, no server required:

- Open `index.html` directly in a browser, **or**
- serve the folder with any static host, e.g. `python3 -m http.server`.

`index.html` at the root is the whole game (HTML + CSS + JS in one file,
~54 KB). No external assets, fonts, CDNs, ads, tracking or crypto: all art
is drawn in `<canvas>`/CSS and all sound is synthesized live with the
WebAudio API.

## Verifying the levels

Every chamber is machine-verified solvable:

```sh
node tools/solve.mjs
```

The solver reads the level data straight out of `index.html`, validates the
structure (bounds, overlaps, portal pairs, colour/emitter matching), then
brute-forces every mirror/splitter state (2ⁿ, n ≤ 9) to prove that the
starting state is not already solved, a solution lights all crystals, and
par equals the minimum number of rotations from the start.

## Tech notes

- Vanilla JS, single file. Beam simulation is a pure function
  (`simulate(level, states)`) shared by rendering, win detection and the
  hint system (which brute-forces the closest solution from your current
  board).
- Canvas rendering with devicePixelRatio scaling, animated beam glow and
  travelling photons, rotating portal rings, crystal sparkle and win
  particle bursts.
- WebAudio-synthesized effects: mirror turns, crystal chimes (rising
  pentatonic), hint shimmer and a win chord. Mutable with `M`.

## Credits

- Game design, code and art: built with AI assistance by **Sunny** for
  **Caicaa06**, December 2026.
- Original concept and level design created for this jam entry; no
  third-party assets used.
