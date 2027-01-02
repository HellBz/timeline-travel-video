// Drag interaction for the movable overlay texts. Draws its decorations (boxes,
// snap guides, ghosts for currently invisible elements) onto the preview canvas
// after each frame — never during export, because export redraws every frame.
import { OVERLAY_DEFAULTS } from './renderer.js';
import { tr } from './i18n/index.js';

const NAMES = {
  km: 'Kilometre counter', sub: 'Info line', title: 'Title', tripTo: 'TRIP TO line', endCard: 'End card',
};

// Platform UI overlays for vertical 1080 × 1920 videos, in design pixels:
// areas covered by the platform's own interface where text should not go.
// Sources: Meta/TikTok/Google ad safe zone specs, right rails widened for organic posts.
const SAFE_ZONES = {
  // Organic-post measurements (2024/25, third-party measured, with modest buffer).
  // Ad specs are bigger, but organic posts have no CTA button or Sponsored label.
  instagram: [[0, 0, 1080, 220], [0, 1440, 1080, 480], [0, 0, 60, 1920], [900, 800, 180, 1120]],
  facebook: [[0, 0, 1080, 220], [0, 1440, 1080, 480], [0, 0, 60, 1920], [900, 800, 180, 1120]],
  tiktok: [[0, 0, 1080, 240], [0, 1430, 1080, 490], [0, 0, 70, 1920], [910, 820, 170, 1100]],
  youtube: [[0, 0, 1080, 220], [0, 1430, 1080, 490], [0, 0, 50, 1920], [905, 900, 175, 1020]],
  snapchat: [[0, 0, 1080, 200], [0, 1420, 1080, 500], [0, 0, 65, 1920], [915, 1056, 165, 864]],
  pinterest: [[0, 0, 1080, 270], [0, 1130, 1080, 790], [0, 0, 65, 1920], [885, 0, 195, 1920]],
  linkedin: [[0, 0, 1080, 260], [0, 1360, 1080, 560], [0, 0, 112, 1920], [870, 0, 210, 1920]],
};

export class OverlayEditor {
  // redraw: async () => void re-renders the current frame; positions: () => the shared positions object.
  // pause: called when a drag starts; persist: called when a position change is finished.
  constructor(canvas, renderer, positions, redraw, pause, persist) {
    this.canvas = canvas;
    this.renderer = renderer;
    this.positions = positions;
    this.redraw = redraw;
    this.pause = pause;
    this.persist = persist;
    this.onSelect = null;
    this.safeZones = null;
    this.active = false;
    this.dragging = null;
    this.selected = null;
    this.grabOffset = [0, 0];
    this.guides = [];
    this.rendering = false;
    this.queued = false;
    canvas.addEventListener('pointerdown', (e) => this.onDown(e));
    canvas.addEventListener('pointermove', (e) => this.onMove(e));
    canvas.addEventListener('pointerup', (e) => this.onUp(e));
    canvas.addEventListener('pointercancel', (e) => this.onCancel(e));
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
      const st = r.style('endCard');
      const w = Math.min(W - 132 * u, 1900 * u) * st.scaleW;
      const rows = r.trips.length;
      const h = (rows > 6 ? 650 : Math.min(650, 170 + rows * 92)) * u * st.scaleH;
      return [cx - w / 2, cy, w, h];
    }
    const c = r.ctx;
    const sc = r.style(id).scale;
    const samples = {
      km: [`750 ${118 * sc * u}px ${r.options.textFont}`, '12.345 km', 118 * sc * u],
      sub: [`600 ${34 * sc * u}px ${r.options.textFont}`, `5 ${tr('Trips')}`, 34 * sc * u],
      title: [`${50 * sc * u}px ${r.options.titleFont}`, r.options.title || ' ', 50 * sc * u],
      tripTo: [`700 ${48 * sc * u}px ${r.options.textFont}`, `${r.options.toLabel || tr('TRIP TO')} ${r.trips[0]?.name || ''}`, 48 * sc * u],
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

  // Touch targets need padding in CSS pixels, not canvas pixels: on a phone the
  // preview is displayed far below its internal resolution.
  cssToCanvas() {
    const rect = this.canvas.getBoundingClientRect();
    return rect.width ? this.canvas.width / rect.width : 1;
  }

  hit(x, y) {
    const all = this.boxes();
    const pad = Math.max(8 * this.renderer.u, 22 * this.cssToCanvas());
    // Smaller boxes first so overlapping elements stay grabbable.
    const ids = Object.keys(all).filter((id) => all[id]).sort((a, b) => all[a][2] * all[a][3] - all[b][2] * all[b][3]);
    return ids.find((id) => {
      const [bx, by, w, h] = all[id];
      return x >= bx - pad && x <= bx + w + pad && y >= by - pad && y <= by + h + pad;
    });
  }

  anchor(id) {
    return this.positions()[id] || OVERLAY_DEFAULTS[id];
  }

  onDown(e) {
    if (!this.active || !e.isPrimary) return;
    const [x, y] = this.toCanvas(e);
    const id = this.hit(x, y);
    if (!id) return;
    e.preventDefault();
    this.pause?.();
    this.canvas.setPointerCapture(e.pointerId);
    this.beforeChange?.();
    this.dragging = id;
    this.selected = id;
    this.onSelect?.(id);
    // Remember where inside the element the grab happened, so it does not jump.
    const a = this.anchor(id);
    this.grabOffset = [x - a.x * this.canvas.width, y - a.y * this.canvas.height];
    this.canvas.style.cursor = 'grabbing';
  }

  onMove(e) {
    if (!this.active || !e.isPrimary) return;
    if (!this.dragging) {
      const [x, y] = this.toCanvas(e);
      this.canvas.style.cursor = this.hit(x, y) ? 'grab' : '';
      return;
    }
    e.preventDefault();
    const [x, y2] = this.toCanvas(e);
    const W = this.canvas.width, H = this.canvas.height;
    let fx = (x - this.grabOffset[0]) / W, fy = (y2 - this.grabOffset[1]) / H;
    this.guides = [];
    // Element-to-element alignment wins over the canvas guides: snap the anchor
    // to the anchor lines of every other element, visible or ghosted.
    let snapX = null, snapY = null, fromX = null, fromY = null;
    const snapPx = 12 * this.cssToCanvas();
    for (const id of Object.keys(OVERLAY_DEFAULTS)) {
      if (id === this.dragging) continue;
      const o = this.anchor(id);
      if (snapX === null && Math.abs(fx - o.x) < snapPx / W) { snapX = o.x; fromX = id; }
      if (snapY === null && Math.abs(fy - o.y) < snapPx / H) { snapY = o.y; fromY = id; }
    }
    if (snapX !== null) {
      fx = snapX;
      this.guides.push({ dir: 'v', pos: snapX, kind: 'el', other: fromX });
    } else {
      for (const g of [0.5, 1 / 3, 2 / 3]) {
        if (Math.abs(fx - g) < snapPx / W) { fx = g; this.guides.push({ dir: 'v', pos: g, kind: 'canvas' }); break; }
      }
    }
    if (snapY !== null) {
      fy = snapY;
      this.guides.push({ dir: 'h', pos: snapY, kind: 'el', other: fromY });
    } else {
      for (const g of [0.5, 1 / 3, 2 / 3]) {
        if (Math.abs(fy - g) < snapPx / H) { fy = g; this.guides.push({ dir: 'h', pos: g, kind: 'canvas' }); break; }
      }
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
      this.persist?.();
      this.refresh();
    }
  }

  onCancel() {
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
    // Keyboard nudges come in bursts; only snapshot the first of a series.
    if (!this.lastNudge || performance.now() - this.lastNudge > 1200) this.beforeChange?.();
    this.lastNudge = performance.now();
    const W = this.canvas.width, H = this.canvas.height;
    const cur = { ...this.anchor(this.selected) };
    this.positions()[this.selected] = {
      x: Math.max(0.02, Math.min(0.98, cur.x + (dirs[e.key][0] * this.renderer.u) / W)),
      y: Math.max(0.01, Math.min(0.99, cur.y + (dirs[e.key][1] * this.renderer.u) / H)),
    };
    this.persist?.();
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
    // Platform safe zones only make sense for vertical videos.
    let zones = null;
    if (this.safeZones && SAFE_ZONES[this.safeZones] && H > W) {
      zones = SAFE_ZONES[this.safeZones].map(([zx, zy, zw, zh]) => [zx * u, zy * u, zw * u, zh * u]);
      c.fillStyle = 'rgba(255,60,90,.16)';
      for (const z of zones) c.fillRect(...z);
      c.strokeStyle = 'rgba(255,60,90,.5)';
      c.lineWidth = 1.5 * u;
      c.setLineDash([6 * u, 5 * u]);
      for (const z of zones) c.strokeRect(...z);
      c.setLineDash([]);
    }
    const inZone = (box) => zones && zones.some(([zx, zy, zw, zh]) =>
      box[0] < zx + zw && box[0] + box[2] > zx && box[1] < zy + zh && box[1] + box[3] > zy);
    for (const [id, box] of Object.entries(all)) {
      if (!box) continue;
      const visible = !!this.renderer.hitBoxes?.[id];
      const isSnapSource = this.guides.some((g) => g.other === id);
      c.save();
      c.setLineDash(isSnapSource ? [] : [8 * u, 6 * u]);
      c.lineWidth = 2.5 * u;
      const danger = zones && inZone(box) && visible;
      c.strokeStyle = danger ? '#ffab2e' : id === this.selected ? '#ffd166' : isSnapSource ? '#ff5d8f' : visible ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.4)';
      c.strokeRect(box[0], box[1], box[2], box[3]);
      c.setLineDash([]);
      if (danger) {
        c.fillStyle = '#ffab2e';
        c.font = `700 ${22 * u}px Inter`;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText('⚠', box[0] + box[2] - 24 * u, box[1] + 16 * u);
      }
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
    for (const g of this.guides) {
      // Canvas guides span the whole frame; element guides only span the two boxes involved.
      c.strokeStyle = g.kind === 'el' ? '#ffd166' : '#ff5d8f';
      c.lineWidth = 2 * u;
      c.setLineDash([4 * u, 6 * u]);
      let from = 0, to = g.dir === 'v' ? H : W;
      if (g.kind === 'el') {
        const mine = all[this.dragging], other = all[g.other];
        if (mine && other) {
          const m1 = g.dir === 'v' ? mine[1] : mine[0], m2 = g.dir === 'v' ? mine[1] + mine[3] : mine[0] + mine[2];
          const o1 = g.dir === 'v' ? other[1] : other[0], o2 = g.dir === 'v' ? other[1] + other[3] : other[0] + other[2];
          from = Math.max(0, Math.min(m1, o1) - 20 * u);
          to = Math.min(g.dir === 'v' ? H : W, Math.max(m2, o2) + 20 * u);
        }
      }
      c.beginPath();
      if (g.dir === 'v') { c.moveTo(g.pos * W, from); c.lineTo(g.pos * W, to); } else { c.moveTo(from, g.pos * H); c.lineTo(to, g.pos * H); }
      c.stroke();
    }
    c.restore();
  }
}
