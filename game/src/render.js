// Crashworks renderer: every material is drawn in code — wood grain,
// riveted steel, rope fibres, chalk dust. No image assets anywhere.
export function drawBackdrop(ctx, w, h, groundY, gap) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#1d2b45');
  sky.addColorStop(0.6, '#2c3e5e');
  sky.addColorStop(1, '#3a2f45');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  // distant workshop skyline
  ctx.fillStyle = '#22304a';
  for (let i = 0; i < 9; i++) {
    const bx = i * 150 + 20, bh = 90 + ((i * 53) % 120);
    ctx.fillRect(bx, groundY - bh, 110, bh);
    ctx.fillStyle = '#2c4a6b';
    ctx.fillRect(bx + 20, groundY - bh - 26, 30, 26);
    ctx.fillStyle = '#22304a';
  }
  // ground: two cliffs with a chasm between them
  ctx.fillStyle = '#4a3b2c';
  ctx.fillRect(0, groundY, gap.x0, h - groundY);
  ctx.fillRect(gap.x1, groundY, w - gap.x1, h - groundY);
  ctx.fillStyle = '#5d7a4a';
  ctx.fillRect(0, groundY, gap.x0, 10);
  ctx.fillRect(gap.x1, groundY, w - gap.x1, 10);
  // cliff faces + warning stripes at the pit edge
  ctx.fillStyle = '#3a2d20';
  ctx.fillRect(gap.x0 - 6, groundY, 6, h - groundY);
  ctx.fillRect(gap.x1, groundY, 6, h - groundY);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#e8b93a' : '#222';
    ctx.fillRect(gap.x0 - 34 + i * 7, groundY - 14, 7, 14);
    ctx.fillRect(gap.x1 + 6 + i * 7, groundY - 14, 7, 14);
  }
  // chalk measurement marks along the floor
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.font = '12px monospace';
  for (let x = 40; x < w; x += 120) ctx.fillText(`${x}m`, x, groundY + 30);
}

function woodGrain(ctx, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  ctx.strokeStyle = 'rgba(90,55,20,0.55)';
  ctx.lineWidth = 1;
  for (const off of [-3, 0, 3]) {
    ctx.beginPath();
    ctx.moveTo(x0 + nx * off, y0 + ny * off);
    ctx.lineTo(x1 + nx * off, y1 + ny * off);
    ctx.stroke();
  }
}

export function drawPart(ctx, part) {
  if (part.kind === 'plank') {
    const [a, m, b] = part.points;
    ctx.strokeStyle = '#c98f4e';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = '#a86f33';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    woodGrain(ctx, a.x, a.y, b.x, b.y);
    // stress glow: hottest link turns red
    for (const l of part.links) {
      if (l.stress > 0.55 && !l.broken) {
        ctx.strokeStyle = `rgba(255,60,30,${(l.stress - 0.55) * 1.6})`;
        ctx.lineWidth = 12;
        ctx.beginPath(); ctx.moveTo(l.a.x, l.a.y); ctx.lineTo(l.b.x, l.b.y); ctx.stroke();
      }
    }
    ctx.fillStyle = '#5d3d18';
    for (const p of [a, m, b]) { ctx.beginPath(); ctx.arc(p.x, p.y, 2.5, 0, 7); ctx.fill(); }
  } else if (part.kind === 'block') {
    const [c0, c1, c2, c3] = part.points;
    ctx.beginPath();
    ctx.moveTo(c0.x, c0.y); ctx.lineTo(c1.x, c1.y); ctx.lineTo(c2.x, c2.y); ctx.lineTo(c3.x, c3.y);
    ctx.closePath();
    ctx.fillStyle = '#8a6f4d'; ctx.fill();
    ctx.strokeStyle = '#5d4630'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(c0.x, c0.y); ctx.lineTo(c2.x, c2.y); ctx.moveTo(c1.x, c1.y); ctx.lineTo(c3.x, c3.y);
    ctx.strokeStyle = 'rgba(60,40,20,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#3a2c1c';
    for (const p of part.points) { ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, 7); ctx.fill(); }
  } else if (part.kind === 'rope') {
    ctx.strokeStyle = '#e8d27a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    part.points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
    ctx.fillStyle = '#b89a3e';
    for (const p of part.points) { ctx.beginPath(); ctx.arc(p.x, p.y, 1.6, 0, 7); ctx.fill(); }
  }
}

export function drawBall(ctx, b) {
  ctx.save();
  ctx.translate(b.x, b.y);
  if (b.kind === 'wheel') {
    ctx.fillStyle = '#3f6d8e';
    ctx.beginPath(); ctx.arc(0, 0, b.r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#274b63'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, b.r - 2, 0, 7); ctx.stroke();
    ctx.rotate(b.spin || 0);
    ctx.strokeStyle = '#dfe9f2'; ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos((i * 2 * Math.PI) / 3) * (b.r - 4), Math.sin((i * 2 * Math.PI) / 3) * (b.r - 4));
      ctx.stroke();
    }
    ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fill();
  } else if (b.kind === 'bomb') {
    ctx.fillStyle = '#2b2b33';
    ctx.beginPath(); ctx.arc(0, 0, b.r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#555'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(-4, -4, 7, 3.4, 5.6); ctx.stroke();
    const fuse = Math.max(0, (b.fuse ?? 0) / 180);
    ctx.fillStyle = fuse < 0.33 ? '#ff5030' : '#e8b93a';
    ctx.beginPath(); ctx.arc(6, -b.r - 2, 3 + Math.random() * 2, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center';
    ctx.fillText('💣', 0, 4);
  } else {
    const g = ctx.createRadialGradient(-5, -6, 2, 0, 0, b.r);
    g.addColorStop(0, '#ff9d8a');
    g.addColorStop(1, '#d95f4b');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, b.r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8f2f22'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, b.r - 1, 0, 7); ctx.stroke();
  }
  ctx.restore();
}

export function drawGoal(ctx, goal) {
  // the basket: a striped hoop the ball must land in
  ctx.save();
  ctx.translate(goal.x, goal.y);
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-42, 0); ctx.lineTo(42, 0); ctx.stroke();
  ctx.strokeStyle = '#c98f4e'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-42, 0); ctx.lineTo(-34, 46); ctx.lineTo(34, 46); ctx.lineTo(42, 0); ctx.stroke();
  ctx.strokeStyle = 'rgba(242,193,78,0.5)'; ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath(); ctx.moveTo(i * 14, 2); ctx.lineTo(i * 10, 44); ctx.stroke();
  }
  ctx.fillStyle = '#f2c14e'; ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('GOAL', 0, -12);
  ctx.restore();
}

export function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
