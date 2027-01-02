// Drag interaction for the movable overlay texts. Draws its decorations (boxes,
// snap guides, ghosts for currently invisible elements) onto the preview canvas
// after each frame — never during export, because export redraws every frame.
import { OVERLAY_DEFAULTS } from './renderer.js';
import { tr } from './i18n/index.js';

const NAMES = {
  km: 'Kilometre counter', sub: 'Info line', title: 'Title', tripTo: 'TRIP TO line', endCard: 'End card',
};

export class OverlayEditor {
  // redraw: async () => void re-renders the current frame; positions: () => the shared edits object.
  constructor(canvas, renderer, positions, redraw, pause) {
    this.canvas = canvas;
    this.renderer = renderer;
    this.positions = positions;
    this.redraw = redraw;
    this.pause = pause;
    this.active = false;
    this.dragging = null;
    this.selected = null;
    this.guides = [];
    this.rendering = false;
    this.queued = false;
    canvas.addEventListener('pointerdown', (e) => this.onDown(e));
    canvas.addEventListener('pointermove', (e) => this.onMove(e));
    canvas.addEventListener('pointerup', (e) => this.onUp(e));
    canvas.addEventListener('keydown', (e) => this.onKey(e));
  }

  enable() {
    this.active = true;
    this.canvas.style.touchAction = 'none';
    this.canvas.tabIndex = 0;
    this.refresh();
  }

  disable() {
    this.active = false;
    this.dragging = null;
    this.canvas.style.touchAction = '';
    this.refresh();
  }

  toCanvas(e) {
    const rect = this.canvas.getBoundingClientRect();
    return [
      (e.clientX - rect.left) * (this.canvas.width / rect.width),
      (e.clientY - rect.top) * (this.canvas.height / rect.height),
    ];
  }

  // Hit boxes for elements not currently visible, so they can still be grabbed.
  ghostBox(id) {
    const r = this.renderer, u = r.u, W = r.canvas.width;
    const [cx, cy] = r.pos(id);
    if (id === 'endCard') {
      const w = Math.min(W - 132 * u, 1900 * u);
      const rows = r.trips.length;
      const h = (rows > 6 ? 650 : Math.min(650, 170 + rows * 92)) * u;
      return [cx - w / 2, cy, w, h];
    }
    const c = r.ctx;
    const samples = {
      km: [`750 ${118 * u}px ${r.options.textFont}`, '12.345 km', 118 * u],
      sub: [`600 ${34 * u}px ${r.options.textFont}`, `5 ${tr('Trips')}`, 34 * u],
      title: [`${50 * u}px ${r.options.titleFont}`, r.options.title || ' ', 50 * u],
      tripTo: [`700 ${48 * u}px ${r.options.textFont}`, `${r.options.toLabel || tr('TRIP TO')} ${r.trips[0]?.name || ''}`, 48 * u],
    }[id];
    if (!samples) return null;
    c.font = samples[0];
    const w = c.measureText(samples[1]).width + 20 * u;
    return [cx - w / 2, cy - samples[2] * 0.95, w, samples[2] * 1.3];
  }

  boxes() {
    const out = {};
    for (const id of Object.keys(OVERLAY_DEFAULTS)) {
      out[id] = this.renderer.hitBoxes?.[id] || this.ghostBox(id);
    }
    return out;
  }

  hit(x, y) {
    const all = this.boxes();
    // Smaller boxes first so overlapping elements stay grabbable.
    const ids = Object.keys(all).filter((id) => all[id]).sort((a, b) => all[a][2] * all[a][3] - all[b][2] * all[b][3]);
    return ids.find((id) => {
      const [bx, by, w, h] = all[id];
      return x >= bx && x <= bx + w && y >= by && y <= by + h;
    });
  }

  onDown(e) {
    if (!this.active) return;
    const [x, y] = this.toCanvas(e);
    const id = this.hit(x, y);
    if (!id) return;
    e.preventDefault();
    this.pause?.();
    this.canvas.setPointerCapture(e.pointerId);
    this.dragging = id;
    this.selected = id;
    this.canvas.style.cursor = 'grabbing';
  }

  onMove(e) {
    if (!this.active) return;
    if (!this.dragging) {
      const [x, y] = this.toCanvas(e);
      this.canvas.style.cursor = this.hit(x, y) ? 'grab' : '';
      return;
    }
    e.preventDefault();
    const [x, y2] = this.toCanvas(e);
    const W = this.canvas.width, H = this.canvas.height;
    let fx = x / W, fy = y2 / H;
    // Snap to centre and thirds, threshold ~14 canvas px.
    this.guides = [];
    for (const g of [0.5, 1 / 3, 2 / 3]) {
      if (Math.abs(fx - g) < 14 / W) { fx = g; this.guides.push(['v', g]); }
      if (Math.abs(fy - g) < 14 / H) { fy = g; this.guides.push(['h', g]); }
    }
    fx = Math.max(0.02, Math.min(0.98, fx));
    fy = Math.max(0.01, Math.min(0.99, fy));
    this.positions()[this.dragging] = { x: fx, y: fy };
    this.refresh();
  }

  onUp() {
    if (this.dragging) {
      this.dragging = null;
      this.guides = [];
      this.canvas.style.cursor = '';
      this.refresh();
    }
  }

  onKey(e) {
    if (!this.active || !this.selected) return;
    const step = (e.shiftKey ? 10 : 1) * 2;
    const dirs = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (!dirs[e.key]) return;
    e.preventDefault();
    const W = this.canvas.width, H = this.canvas.height;
    const cur = this.positions()[this.selected] || { ...OVERLAY_DEFAULTS[this.selected] };
    this.positions()[this.selected] = {
      x: Math.max(0.02, Math.min(0.98, cur.x + (dirs[e.key][0] * this.renderer.u) / W)),
      y: Math.max(0.01, Math.min(0.99, cur.y + (dirs[e.key][1] * this.renderer.u) / H)),
    };
    this.refresh();
  }

  async refresh() {
    if (this.rendering) { this.queued = true; return; }
    this.rendering = true;
    await this.redraw();
    this.rendering = false;
    if (this.queued) { this.queued = false; this.refresh(); }
  }

  // Decorations on top of a finished frame: boxes, name chips, snap guides.
  decorate() {
    if (!this.active || !this.renderer.trips?.length) return;
    const c = this.renderer.ctx, u = this.renderer.u, W = this.canvas.width, H = this.canvas.height;
    const all = this.boxes();
    c.save();
    for (const [id, box] of Object.entries(all)) {
      if (!box) continue;
      const visible = !!this.renderer.hitBoxes?.[id];
      c.save();
      c.setLineDash([8 * u, 6 * u]);
      c.lineWidth = 2.5 * u;
      c.strokeStyle = id === this.selected ? '#ffd166' : visible ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.4)';
      c.strokeRect(box[0], box[1], box[2], box[3]);
      c.setLineDash([]);
      const label = tr(NAMES[id]);
      c.font = `600 ${20 * u}px Inter`;
      const tw = c.measureText(label).width + 18 * u;
      c.fillStyle = id === this.selected ? 'rgba(255,209,102,.95)' : 'rgba(10,16,28,.85)';
      c.beginPath();
      c.roundRect(box[0], box[1] - 30 * u, tw, 26 * u, 6 * u);
      c.fill();
      c.fillStyle = id === this.selected ? '#0a101c' : '#fff';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(label, box[0] + 9 * u, box[1] - 17 * u);
      c.restore();
    }
    for (const [dir, g] of this.guides) {
      c.strokeStyle = '#ff5d8f';
      c.lineWidth = 2 * u;
      c.setLineDash([4 * u, 6 * u]);
      c.beginPath();
      if (dir === 'v') { c.moveTo(g * W, 0); c.lineTo(g * W, H); } else { c.moveTo(0, g * H); c.lineTo(W, g * H); }
      c.stroke();
    }
    c.restore();
  }
}
