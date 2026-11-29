// Crashworks physics core: a small verlet point-and-link engine.
// Points carry current + previous position; links hold them at rest length
// and snap when stretched past their breaking strain. No external engine.
export const GRAVITY = 0.55;
export const ITERATIONS = 6;

export class VerletPoint {
  constructor(x, y, pinned = false) {
    this.x = x; this.y = y;
    this.px = x; this.py = y;
    this.pinned = pinned;
    this.radius = 3;
  }
  step(dt, gravity) {
    if (this.pinned) { this.px = this.x; this.py = this.y; return; }
    const vx = (this.x - this.px) * 0.985;
    const vy = (this.y - this.py) * 0.985;
    this.px = this.x; this.py = this.y;
    this.x += vx;
    this.y += vy + gravity * dt * dt;
  }
}

export class VerletLink {
  constructor(a, b, breakStrain = 0.35, stiffness = 1) {
    this.a = a; this.b = b;
    this.rest = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    this.breakStrain = breakStrain;
    this.stiffness = stiffness;
    this.broken = false;
    this.stress = 0; // 0..1, hottest strain seen this frame
  }
  solve() {
    if (this.broken) return;
    const dx = this.b.x - this.a.x;
    const dy = this.b.y - this.a.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    const strain = Math.abs(dist - this.rest) / this.rest;
    this.stress = Math.max(this.stress * 0.92, Math.min(1, strain / this.breakStrain));
    if (strain > this.breakStrain) { this.broken = true; return; }
    const diff = (dist - this.rest) / dist * 0.5 * this.stiffness;
    const wa = this.a.pinned ? 0 : 1;
    const wb = this.b.pinned ? 0 : 1;
    const sum = wa + wb;
    if (!sum) return;
    this.a.x += dx * diff * 2 * (wa / sum);
    this.a.y += dy * diff * 2 * (wa / sum);
    this.b.x -= dx * diff * 2 * (wb / sum);
    this.b.y -= dy * diff * 2 * (wb / sum);
  }
}

export class PhysicsWorld {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.points = [];
    this.links = [];
    this.balls = []; // free circles {x,y,px,py,r,restitution}
    this.groundY = height - 64;
    this.gap = { x0: 560, x1: 760 }; // the chasm the bridge challenge spans
    this.events = []; // {type:'break'|'bounce'|'explode', x, y, power}
  }
  addPoint(p) { this.points.push(p); return p; }
  addLink(l) { this.links.push(l); return l; }
  addBall(b) { this.balls.push(b); return b; }
  groundAt(x) {
    if (x > this.gap.x0 && x < this.gap.x1) return Infinity; // open pit
    return this.groundY;
  }
  step(dt = 1) {
    for (const p of this.points) p.step(dt, GRAVITY);
    for (const b of this.balls) {
      const vx = (b.x - b.px) * 0.985;
      const vy = (b.y - b.py) * 0.985;
      b.px = b.x; b.py = b.y;
      b.x += vx; b.y += vy + GRAVITY * dt * dt;
    }
    for (let i = 0; i < ITERATIONS; i++) {
      for (const l of this.links) l.solve();
    }
    // prune broken links, report breaks
    const before = this.links.length;
    this.links = this.links.filter((l) => {
      if (l.broken) {
        this.events.push({ type: 'break', x: (l.a.x + l.b.x) / 2, y: (l.a.y + l.b.y) / 2, power: 0.5 });
        return false;
      }
      return true;
    });
    void before;
    this.collide();
  }
  collide() {
    const floor = (obj, r) => {
      const g = this.groundAt(obj.x);
      if (obj.y + r > g) {
        obj.y = g - r;
        const vy = obj.y - obj.py;
        if (vy > 4) this.events.push({ type: 'bounce', x: obj.x, y: g, power: Math.min(1, vy / 18) });
        obj.py = obj.y + vy * 0.45; // bounce, damped
      }
      if (obj.x - r < 8) { obj.x = 8 + r; obj.px = obj.x + (obj.x - obj.px) * -0.4; }
      if (obj.x + r > this.width - 8) { obj.x = this.width - 8 - r; obj.px = obj.x + (obj.x - obj.px) * -0.4; }
      if (obj.y - r < 8) { obj.y = 8 + r; obj.py = obj.y; }
    };
    for (const p of this.points) floor(p, p.radius);
    for (const b of this.balls) floor(b, b.r);
    // circle vs circle (balls vs balls)
    for (let i = 0; i < this.balls.length; i++) {
      for (let j = i + 1; j < this.balls.length; j++) {
        const a = this.balls[i], b = this.balls[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const min = a.r + b.r;
        if (d < min) {
          const push = (min - d) / 2;
          const nx = dx / d, ny = dy / d;
          a.x -= nx * push; a.y -= ny * push;
          b.x += nx * push; b.y += ny * push;
        }
      }
    }
    // balls vs points (rolling on structures)
    for (const b of this.balls) {
      for (const p of this.points) {
        const dx = b.x - p.x, dy = b.y - p.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const min = b.r + p.radius;
        if (d < min) {
          const push = min - d;
          b.x += (dx / d) * push; b.y += (dy / d) * push;
        }
      }
    }
  }
  explode(x, y, radius, power) {
    const kick = (obj, mass) => {
      const dx = obj.x - x, dy = obj.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < radius) {
        const f = (1 - d / radius) * power;
        obj.px -= (dx / d) * f * mass;
        obj.py -= (dy / d) * f * mass;
      }
    };
    for (const p of this.points) kick(p, 1);
    for (const b of this.balls) kick(b, 1.4);
    this.events.push({ type: 'explode', x, y, power: 1 });
  }
  clearDynamic() {
    this.points = []; this.links = []; this.balls = [];
  }
}
