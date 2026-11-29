# Crashworks — Physics Sandbox

[![Physics Sandbox](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/fulede9394/makefun-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/fulede9394/makefun-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

An original 2D physics sandbox game, entered in the [make.fun physics sandbox bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300). Build structures from planks, blocks, wheels, balls, ropes and bombs, run the simulation, and watch them bend, snap and collapse — then solve the **Bridge the Gap** challenge: span the chasm and drop a ball into the GOAL basket.

## How to play

Serve `game/` with any static server and open `index.html` in desktop Chrome. No build step, no network requests, all art and sounds drawn/synthesized in code.

- **Click / Enter** — start from the title screen
- **Keys 1–7** — pick a tool: Plank, Block, Wheel, Ball, Rope, Bomb, Erase (also click the toolbar)
- **Drag** — lay planks, blocks and ropes (snaps to a 10px grid); **click** — drop wheels, balls and bombs
- **Space** — run / stop the physics; **P / Esc** — pause; **C** — clear; **Ctrl+Z** — undo; **R** — reset; **M** — mute
- **Goal** — get a ball into the GOAL basket on the right cliff to win; your score rewards speed and few parts. Press Space afterwards to keep playing in free-play sandbox mode.

## Under the hood

A from-scratch verlet engine (`game/src/physics.js`): points + distance constraints with breaking strain, gravity, ground/wall collision and circle physics. Structures visibly stress (links glow red) before they snap. Bombs explode with impulse + particles; wheels roll and spin; ropes only pull. Sounds are tiny WebAudio bleeps, thuds and booms — no audio files.

Source is split one job per file: `physics.js` (engine), `parts.js` (part factories), `render.js` (drawn materials), `input.js` (mouse/keyboard), `audio.js` (synthesized sounds), `levels.js` (challenge + scoring), `main.js` (states, HUD, loop).

## License

MIT — see [LICENSE](LICENSE).
