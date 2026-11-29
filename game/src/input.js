// Crashworks input: mouse + keyboard for precise placement.
// Drag to lay planks/blocks/ropes (with grid snap), click to drop balls,
// wheels and bombs, keys 1-7 switch tools, Space toggles run, P pauses.
export class InputState {
  constructor(canvas, onAction) {
    this.canvas = canvas;
    this.onAction = onAction; // (action, payload) => void
    this.mouse = { x: 0, y: 0, down: false };
    this.dragStart = null;
    this.grid = 10;
    this.attach();
  }
  snap(v) { return Math.round(v / this.grid) * this.grid; }
  pos(e) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * this.canvas.width,
      y: ((e.clientY - r.top) / r.height) * this.canvas.height,
    };
  }
  attach() {
    this.canvas.addEventListener('mousedown', (e) => {
      const p = this.pos(e);
      this.mouse.down = true;
      this.mouse.x = p.x; this.mouse.y = p.y;
      this.dragStart = { x: this.snap(p.x), y: this.snap(p.y) };
      this.onAction('press', { x: p.x, y: p.y });
    });
    this.canvas.addEventListener('mousemove', (e) => {
      const p = this.pos(e);
      this.mouse.x = p.x; this.mouse.y = p.y;
      if (this.mouse.down && this.dragStart) {
        this.onAction('drag', { x0: this.dragStart.x, y0: this.dragStart.y, x1: this.snap(p.x), y1: this.snap(p.y) });
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (!this.mouse.down) return;
      this.mouse.down = false;
      const p = this.pos(e);
      const start = this.dragStart;
      this.dragStart = null;
      this.onAction('release', { x0: start.x, y0: start.y, x1: this.snap(p.x), y1: this.snap(p.y) });
    });
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (k >= '1' && k <= '7') this.onAction('tool', { key: k });
      else if (k === ' ') { e.preventDefault(); this.onAction('toggle-run', {}); }
      else if (k === 'p' || k === 'escape') this.onAction('pause', {});
      else if (k === 'c') this.onAction('clear', {});
      else if (k === 'z' && (e.ctrlKey || e.metaKey)) this.onAction('undo', {});
      else if (k === 'enter') this.onAction('start', {});
      else if (k === 'm') this.onAction('mute', {});
      else if (k === 'r') this.onAction('reset', {});
    });
  }
}
