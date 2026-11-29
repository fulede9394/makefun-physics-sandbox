// Crashworks main: game states, HUD, toolbar, loop and particles.
// Modes: TITLE -> BUILD (place parts) <-> RUN (physics live) -> WIN.
// The toolbar is always visible in BUILD/RUN so screenshots show it.
import { PhysicsWorld } from './physics.js';
import { PARTS, BUILDERS, partById } from './parts.js';
import { drawBackdrop, drawPart, drawBall, drawGoal, drawParticles } from './render.js';
import { InputState } from './input.js';
import { SoundBank } from './audio.js';
import { CHALLENGE, ballInGoal, scoreFor } from './levels.js';

const W = 1280, H = 720;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const world = new PhysicsWorld(W, H);
const sounds = new SoundBank();
let mode = 'title'; // title | build | run | win | paused
let prevMode = 'build';
let tool = 'plank';
let parts = [];
let particles = [];
let dragPreview = null;
let runClock = 0;
let winAt = 0;
let partsUsed = 0;
let undoStack = [];
let goalFlash = 0;

function announce(msg) { statusEl.textContent = msg; }

function spawnParticles(x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.5 + Math.random()) * speed;
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: 40 + Math.random() * 30, max: 70, size: 2 + Math.random() * 3, color });
  }
}

function placePart(id, x0, y0, x1, y1) {
  const builder = BUILDERS[id];
  if (!builder) return;
  // click tools (wheel/ball/bomb) ignore the drag end
  const part = id === 'wheel' || id === 'ball' || id === 'bomb'
    ? builder(world, x0, y0)
    : builder(world, x0, y0, x1, y1);
  if (!part) return;
  parts.push(part);
  undoStack.push(part);
  partsUsed++;
  sounds.blip(440 + Math.random() * 120, 0.08, 'square', 0.05);
}

function eraseAt(x, y) {
  let best = -1, bestD = 60;
  parts.forEach((p, i) => {
    const pts = p.points ?? p.balls ?? [];
    for (const pt of pts) {
      const d = Math.hypot(pt.x - x, pt.y - y);
      if (d < bestD) { bestD = d; best = i; }
    }
  });
  if (best < 0) return;
  const [gone] = parts.splice(best, 1);
  for (const pt of gone.points ?? []) world.points = world.points.filter((q) => q !== pt);
  for (const l of gone.links ?? []) world.links = world.links.filter((q) => q !== l);
  for (const b of gone.balls ?? []) world.balls = world.balls.filter((q) => q !== b);
  spawnParticles(x, y, '#aaaaaa', 8, 2);
}

function clearAll() {
  world.clearDynamic();
  parts = []; undoStack = []; particles = [];
  partsUsed = 0;
  seedChallengeBall();
}

function undo() {
  const part = undoStack.pop();
  if (!part) return;
  parts = parts.filter((p) => p !== part);
  for (const pt of part.points ?? []) world.points = world.points.filter((q) => q !== pt);
  for (const l of part.links ?? []) world.links = world.links.filter((q) => q !== l);
  for (const b of part.balls ?? []) world.balls = world.balls.filter((q) => q !== b);
}

function seedChallengeBall() {
  const b = world.addBall({ x: CHALLENGE.ballStart.x, y: CHALLENGE.ballStart.y, px: CHALLENGE.ballStart.x, py: CHALLENGE.ballStart.y, r: 16, kind: 'ball', spin: 0, starter: true });
  parts.push({ kind: 'starter-ball', balls: [b] });
}

// --- preset demo scenes (used by the maker's screenshots; also a "Demo" button) ---
function demoScene(kind) {
  clearAll();
  if (kind === 'collapse') {
    // a plank bridge across the chasm, loaded with a rolling ball and a bomb:
    // at capture time it sags, glows red under stress and starts to snap
    for (let i = 0; i < 5; i++) {
      placePart('plank', 520 + i * 52, 600, 572 + i * 52, 600);
    }
    placePart('plank', 540, 596, 760, 596); // top brace
    placePart('rope', 540, 560, 540, 600);
    placePart('ball', 540, 555);
    const rolling = world.balls[world.balls.length - 1];
    rolling.px = rolling.x - 4; // roll right across the bridge
    placePart('bomb', 700, 560);
    placePart('wheel', 480, 620);
    mode = 'run';
  } else if (kind === 'bridge') {
    for (let i = 0; i < 5; i++) {
      placePart('plank', 520 + i * 52, 600, 572 + i * 52, 600);
    }
    placePart('rope', 540, 560, 540, 600);
    placePart('rope', 740, 560, 740, 600);
    placePart('ball', 560, 555);
    const rolling = world.balls[world.balls.length - 1];
    rolling.px = rolling.x - 3; // roll right across the new bridge
    mode = 'run';
  } else if (kind === 'goal') {
    for (let i = 0; i < 5; i++) placePart('plank', 520 + i * 52, 600, 572 + i * 52, 600);
    placePart('ball', 1060, 420); // drops straight into the GOAL basket
    mode = 'run';
  }
  runClock = 0;
}

const input = new InputState(canvas, (action, p) => {
  if (action === 'start') { if (mode === 'title') { mode = 'build'; announce('Build mode. Place parts, then press Space to run.'); } return; }
  if (action === 'mute') { sounds.muted = !sounds.muted; return; }
  if (action === 'reset') { clearAll(); mode = 'build'; return; }
  if (mode === 'title') return;
  if (action === 'tool') { tool = partById(PARTS.find((q) => q.key === p.key)?.id ?? 'plank').id; sounds.blip(660, 0.05, 'square', 0.04); }
  if (action === 'pause') {
    if (mode === 'paused') mode = prevMode;
    else { prevMode = mode; mode = 'paused'; }
  }
  if (action === 'toggle-run') {
    if (mode === 'build') { mode = 'run'; runClock = 0; sounds.blip(523, 0.12, 'triangle', 0.08); }
    else if (mode === 'run') mode = 'build';
    else if (mode === 'win') mode = 'build';
  }
  if (action === 'clear') clearAll();
  if (action === 'undo') undo();
  if (action === 'press') {
    if (tool === 'erase') eraseAt(p.x, p.y);
    else if (tool === 'wheel' || tool === 'ball' || tool === 'bomb') placePart(tool, p.x, p.y, p.x, p.y);
  }
  if (action === 'drag') dragPreview = { x0: p.x0, y0: p.y0, x1: p.x1, y1: p.y1 };
  if (action === 'release') {
    dragPreview = null;
    if (tool === 'erase' || tool === 'wheel' || tool === 'ball' || tool === 'bomb') return;
    const len = Math.hypot(p.x1 - p.x0, p.y1 - p.y0);
    if (len < 12) placePart(tool, p.x0, p.y0, p.x0 + 60, p.y0);
    else placePart(tool, p.x0, p.y0, p.x1, p.y1);
  }
});

function tick() {
  if (mode === 'run') {
    runClock += 1 / 60;
    world.step();
    // bombs: fuse ticks, then explode
    for (const b of [...world.balls]) {
      if (b.kind === 'bomb') {
        b.fuse--;
        if (b.fuse <= 0) {
          world.explode(b.x, b.y, 170, 14);
          world.balls = world.balls.filter((q) => q !== b);
          sounds.boom();
          spawnParticles(b.x, b.y, '#ff7a30', 40, 7);
          spawnParticles(b.x, b.y, '#3a3a3a', 20, 4);
        }
      }
      if (b.kind === 'wheel' || b.kind === 'ball') {
        const vx = b.x - b.px;
        b.spin = (b.spin ?? 0) + vx / b.r;
      }
    }
    for (const ev of world.events) {
      if (ev.type === 'break') { sounds.crack(); spawnParticles(ev.x, ev.y, '#c98f4e', 10, 3); }
      else if (ev.type === 'bounce' && ev.power > 0.4) sounds.thud(ev.power);
    }
    world.events = [];
    // goal check
    for (const b of world.balls) {
      if (b.kind === 'ball' && ballInGoal(b, CHALLENGE.goal)) {
        mode = 'win';
        winAt = runClock;
        goalFlash = 60;
        sounds.win();
        spawnParticles(CHALLENGE.goal.x, CHALLENGE.goal.y, '#f2c14e', 50, 6);
        announce(`Goal! Score ${scoreFor(winAt, partsUsed, CHALLENGE.parParts)}. Press Space to keep playing.`);
        break;
      }
      // balls lost in the pit respawn at the start
      if (b.y > H + 40 && !b.starter) world.balls = world.balls.filter((q) => q !== b);
      if (b.y > H + 40 && b.starter) { b.x = CHALLENGE.ballStart.x; b.y = CHALLENGE.ballStart.y; b.px = b.x; b.py = b.y; }
    }
  }
  for (const p of particles) { p.x += p.vx; p.y += p.vy; p.vy += 0.15; p.life--; }
  particles = particles.filter((p) => p.life > 0);
  if (goalFlash > 0) goalFlash--;
  requestAnimationFrame(tick);
}

function drawToolbar() {
  const y = H - 56;
  ctx.fillStyle = 'rgba(10,14,22,0.85)';
  ctx.fillRect(0, y, W, 56);
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CRASHWORKS', 16, y + 22);
  ctx.fillStyle = '#9fb4cc';
  ctx.font = '12px sans-serif';
  ctx.fillText(mode === 'run' ? 'RUNNING — Space to pause building' : 'BUILD — drag to place, Space to run', 16, y + 40);
  PARTS.forEach((part, i) => {
    const x = 300 + i * 108;
    const active = tool === part.id;
    ctx.fillStyle = active ? '#f2c14e' : '#2c3a4e';
    ctx.beginPath(); ctx.roundRect(x, y + 8, 98, 40, 8); ctx.fill();
    ctx.fillStyle = active ? '#1a2230' : '#e8ecf2';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${part.key} ${part.name}`, x + 49, y + 25);
    ctx.fillStyle = active ? '#1a2230' : '#9fb4cc';
    ctx.font = '10px sans-serif';
    ctx.fillText(part.hint, x + 49, y + 39);
  });
  // run / clear buttons (labels; keyboard + click via toolbar zones handled by canvas press)
  ctx.fillStyle = mode === 'run' ? '#d95f4b' : '#4caf6d';
  ctx.beginPath(); ctx.roundRect(W - 230, y + 8, 100, 40, 8); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(mode === 'run' ? '■ STOP' : '▶ RUN', W - 180, y + 33);
  ctx.fillStyle = '#2c3a4e';
  ctx.beginPath(); ctx.roundRect(W - 118, y + 8, 100, 40, 8); ctx.fill();
  ctx.fillStyle = '#e8ecf2';
  ctx.fillText('CLEAR (C)', W - 68, y + 33);
}

function drawHUD() {
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(10,14,22,0.7)';
  ctx.fillRect(12, 12, 330, 66);
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(`★ ${CHALLENGE.name}`, 24, 34);
  ctx.fillStyle = '#e8ecf2';
  ctx.font = '12px sans-serif';
  ctx.fillText(CHALLENGE.brief, 24, 54);
  ctx.fillStyle = '#9fb4cc';
  ctx.fillText(`Parts: ${partsUsed}  •  Time: ${runClock.toFixed(1)}s  •  P pause  •  M mute`, 24, 70);
  if (goalFlash > 0) {
    ctx.fillStyle = `rgba(242,193,78,${goalFlash / 60})`;
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GOAL!', W / 2, 120);
  }
}

function drawTitle() {
  ctx.fillStyle = 'rgba(8,10,18,0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 72px sans-serif';
  ctx.fillText('CRASHWORKS', W / 2, 240);
  ctx.fillStyle = '#e8ecf2';
  ctx.font = '22px sans-serif';
  ctx.fillText('Build it. Break it. Get the ball in the basket.', W / 2, 290);
  ctx.fillStyle = '#9fb4cc';
  ctx.font = '16px sans-serif';
  ctx.fillText('Planks, blocks, wheels, ropes & bombs — drag to build, Space to run the physics.', W / 2, 330);
  ctx.fillText('Keys 1–7 pick a tool • P pauses • C clears • Z undoes', W / 2, 358);
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('— Click or press Enter to start —', W / 2, 430);
  ctx.fillStyle = '#9fb4cc';
  ctx.font = '13px sans-serif';
  ctx.fillText('Challenge: Bridge the Gap — span the chasm and drop a ball in the GOAL basket.', W / 2, 470);
}

function drawWin() {
  ctx.fillStyle = 'rgba(8,10,18,0.78)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 56px sans-serif';
  ctx.fillText('★ GOAL! ★', W / 2, 280);
  ctx.fillStyle = '#fff';
  ctx.font = '24px sans-serif';
  ctx.fillText(`Score: ${scoreFor(winAt, partsUsed, CHALLENGE.parParts)}  •  Time ${winAt.toFixed(1)}s  •  ${partsUsed} parts`, W / 2, 340);
  ctx.fillStyle = '#9fb4cc';
  ctx.font = '16px sans-serif';
  ctx.fillText('Press Space to keep playing in the sandbox — build anything, break everything.', W / 2, 390);
}

function render() {
  drawBackdrop(ctx, W, H, world.groundY, world.gap);
  drawGoal(ctx, CHALLENGE.goal);
  for (const part of parts) drawPart(ctx, part);
  for (const b of world.balls) drawBall(ctx, b);
  drawParticles(ctx, particles);
  if (dragPreview) {
    ctx.strokeStyle = 'rgba(242,193,78,0.9)';
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(dragPreview.x0, dragPreview.y0); ctx.lineTo(dragPreview.x1, dragPreview.y1); ctx.stroke();
    ctx.setLineDash([]);
  }
  if (mode !== 'title') { drawHUD(); drawToolbar(); }
  if (mode === 'title') drawTitle();
  if (mode === 'win') drawWin();
  if (mode === 'paused') {
    ctx.fillStyle = 'rgba(8,10,18,0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 44px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P to resume', W / 2, H / 2);
  }
  requestAnimationFrame(render);
}

// toolbar button clicks: RUN/STOP and CLEAR zones at the bottom right
canvas.addEventListener('click', (e) => {
  const r = canvas.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * W;
  const y = ((e.clientY - r.top) / r.height) * H;
  if (y > H - 56 && mode !== 'title') {
    if (x > W - 230 && x < W - 130) {
      if (mode === 'build') { mode = 'run'; runClock = 0; }
      else if (mode === 'run') mode = 'build';
      else if (mode === 'win') mode = 'build';
    } else if (x > W - 118 && x < W - 18) {
      clearAll(); mode = 'build';
    }
  }
});

// screenshot/demo hooks + a tiny public API for automated play-testing
window.__crashworks = {
  demo: demoScene,
  start: () => { mode = 'build'; },
  run: () => { mode = 'run'; runClock = 0; },
  place: placePart,
  state: () => ({ mode, parts: partsUsed, balls: world.balls.length, links: world.links.length }),
};

seedChallengeBall();
const params = new URLSearchParams(location.search);
const demo = params.get('demo');
if (demo) demoScene(demo);
else if (params.get('autostart')) mode = 'build';
requestAnimationFrame(tick);
requestAnimationFrame(render);
