// Crashworks parts: factories that turn a placement into verlet points,
// links and free balls. Every part is built from the same small vocabulary
// so structures bend, sag and snap instead of behaving like rigid boxes.
import { VerletPoint, VerletLink } from './physics.js';

export const PARTS = [
  { key: '1', id: 'plank', name: 'Plank', color: '#c98f4e', hint: 'drag to lay' },
  { key: '2', id: 'block', name: 'Block', color: '#8a6f4d', hint: 'drag to size' },
  { key: '3', id: 'wheel', name: 'Wheel', color: '#3f6d8e', hint: 'click to drop' },
  { key: '4', id: 'ball', name: 'Ball', color: '#d95f4b', hint: 'click to drop' },
  { key: '5', id: 'rope', name: 'Rope', color: '#e8d27a', hint: 'drag to span' },
  { key: '6', id: 'bomb', name: 'Bomb', color: '#2b2b33', hint: 'click, 3s fuse' },
  { key: '7', id: 'erase', name: 'Erase', color: '#888888', hint: 'click to remove' },
];

export function partById(id) { return PARTS.find((p) => p.id === id) ?? PARTS[0]; }

// A plank is two end points + a middle point, braced so it bends before it breaks.
export function makePlank(world, x0, y0, x1, y1) {
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  const a = world.addPoint(new VerletPoint(x0, y0));
  const m = world.addPoint(new VerletPoint(mx, my));
  const b = world.addPoint(new VerletPoint(x1, y1));
  const links = [
    world.addLink(new VerletLink(a, m, 0.22, 1)),
    world.addLink(new VerletLink(m, b, 0.22, 1)),
    world.addLink(new VerletLink(a, b, 0.30, 0.6)),
  ];
  return { kind: 'plank', points: [a, m, b], links, x0, y0, x1, y1 };
}

// A block is a small square frame with a cross brace: stiff, heavy, stackable.
export function makeBlock(world, x0, y0, x1, y1) {
  const w = Math.max(28, Math.abs(x1 - x0));
  const h = Math.max(28, Math.abs(y1 - y0));
  const cx = Math.min(x0, x1) + w / 2, cy = Math.min(y0, y1) + h / 2;
  const hw = w / 2, hh = h / 2;
  const corners = [
    world.addPoint(new VerletPoint(cx - hw, cy - hh)),
    world.addPoint(new VerletPoint(cx + hw, cy - hh)),
    world.addPoint(new VerletPoint(cx + hw, cy + hh)),
    world.addPoint(new VerletPoint(cx - hw, cy + hh)),
  ];
  const links = [];
  for (let i = 0; i < 4; i++) {
    links.push(world.addLink(new VerletLink(corners[i], corners[(i + 1) % 4], 0.18, 1)));
  }
  links.push(world.addLink(new VerletLink(corners[0], corners[2], 0.25, 0.8)));
  links.push(world.addLink(new VerletLink(corners[1], corners[3], 0.25, 0.8)));
  return { kind: 'block', points: corners, links, cx, cy, w, h };
}

// A wheel is a free-rolling ball with a hub dot; it spins as it rolls.
export function makeWheel(world, x, y) {
  const ball = world.addBall({ x, y, px: x, py: y, r: 22, kind: 'wheel', spin: 0 });
  return { kind: 'wheel', balls: [ball] };
}

export function makeBall(world, x, y) {
  const ball = world.addBall({ x, y, px: x, py: y, r: 16, kind: 'ball', spin: 0 });
  return { kind: 'ball', balls: [ball] };
}

// A rope is a chain of slack links: it only pulls, never pushes.
export function makeRope(world, x0, y0, x1, y1) {
  const segs = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 18));
  const points = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    points.push(world.addPoint(new VerletPoint(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)));
  }
  const links = [];
  for (let i = 0; i < segs; i++) {
    // generous break strain + soft stiffness: rope stretches, then holds.
    links.push(world.addLink(new VerletLink(points[i], points[i + 1], 0.6, 0.35)));
  }
  return { kind: 'rope', points, links };
}

export function makeBomb(world, x, y) {
  const ball = world.addBall({ x, y, px: x, py: y, r: 14, kind: 'bomb', spin: 0, fuse: 180 });
  return { kind: 'bomb', balls: [ball] };
}

export const BUILDERS = { plank: makePlank, block: makeBlock, wheel: makeWheel, ball: makeBall, rope: makeRope, bomb: makeBomb };
