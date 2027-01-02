import { locale, tr } from './i18n/index.js';
import maplibregl from 'maplibre-gl';
import {
  mdiAirplane, mdiBike, mdiBus, mdiCar, mdiFerry, mdiMotorbike,
  mdiTrain, mdiTram, mdiWalk,
} from '@mdi/js';
import { ease, layoutFor, mix, planCamera, tripProgress } from './camera.js';
import { hav } from './core.js';

const asset = (file) => new URL(file, document.baseURI).href;

export const FONTS = {
  TravelSerif: 'Classic (Serif)',
  Inter: 'Modern (Inter)',
  Poppins: 'Round & bold (Poppins)',
  BebasNeue: 'Poster (Bebas Neue)',
  Pacifico: 'Handwriting (Pacifico)',
};

export const MAPS = {
  satellite: {
    label: 'Satellite', note: 'EOX Sentinel-2', attribution: 'Sentinel-2 cloudless 2016 · EOX IT Services GmbH · s2maps.eu · CC BY 4.0',
    style: raster('https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg', 11),
  },
  nasa: {
    label: 'NASA', note: 'public domain', attribution: '',
    style: raster('https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpg', 8),
  },
  atlas: {
    label: 'Atlas', note: 'local & public domain', attribution: '',
    style: atlas(),
  },
  light: {
    label: 'Streets light', note: 'OpenStreetMap', attribution: 'OpenFreeMap · OpenMapTiles · Daten: OpenStreetMap',
    style: 'https://tiles.openfreemap.org/styles/positron',
  },
  dark: {
    label: 'Streets dark', note: 'OpenStreetMap', attribution: 'OpenFreeMap · OpenMapTiles · Daten: OpenStreetMap',
    style: 'https://tiles.openfreemap.org/styles/dark',
  },
};

function raster(url, maxzoom) {
  return {
    version: 8,
    sources: {
      // A few coarse tiles that stay loaded, so fast zooms never show gaps.
      base: { type: 'raster', tiles: [url], tileSize: 256, maxzoom: 3 },
      map: { type: 'raster', tiles: [url], tileSize: 256, maxzoom },
      borders: { type: 'geojson', data: asset('borders.json') },
    },
    layers: [
      { id: 'base', type: 'raster', source: 'base', paint: { 'raster-fade-duration': 0 } },
      { id: 'map', type: 'raster', source: 'map', paint: { 'raster-fade-duration': 0 } },
      { id: 'borders', type: 'line', source: 'borders', paint: { 'line-color': '#fff6d9', 'line-opacity': 0.4, 'line-width': 1.2 } },
    ],
  };
}

function atlas() {
  return {
    version: 8,
    sources: {
      land: { type: 'geojson', data: asset('land.json') },
      lakes: { type: 'geojson', data: asset('lakes.json') },
      borders: { type: 'geojson', data: asset('borders.json') },
    },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': '#081527' } },
      { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': '#183b43' } },
      { id: 'lakes', type: 'fill', source: 'lakes', paint: { 'fill-color': '#0c2540' } },
      { id: 'borders', type: 'line', source: 'borders', paint: { 'line-color': '#aac5b1', 'line-opacity': 0.48, 'line-width': 1 } },
    ],
  };
}

const ICONS = {
  car: mdiCar, motorcycle: mdiMotorbike, bike: mdiBike, walk: mdiWalk,
  bus: mdiBus, tram: mdiTram, train: mdiTrain, ship: mdiFerry, plane: mdiAirplane,
};

// Movable overlay elements, positions as fractions of canvas width/height.
// x: 0.5 = horizontally centred, y: fraction of the height (the design height is 1920 units).
// Defaults keep clear of the worst organic safe zones: top bars reach ~y240,
// caption zones start ~y1430 (TikTok/IG/YT); only Pinterest dips lower.
export const OVERLAY_DEFAULTS = {
  km: { x: 0.5, y: 250 / 1920 },
  sub: { x: 0.5, y: 304 / 1920 },
  title: { x: 0.5, y: 384 / 1920 },
  tripTo: { x: 0.5, y: 1400 / 1920 },
  endCard: { x: 0.5, y: 1060 / 1920 },
};

const hex = (s, a = 1) => {
  const n = parseInt(s.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};
const kmText = (v) => Math.round(v).toLocaleString(locale()) + ' km';

export class TravelRenderer {
  constructor(mapElement, canvas) {
    this.canvas = canvas;
    this.mapElement = mapElement;
    this.ctx = canvas.getContext('2d');
    this.map = new maplibregl.Map({
      container: mapElement, style: MAPS.atlas.style, center: [10, 50], zoom: 4,
      interactive: false, attributionControl: false, preserveDrawingBuffer: true,
      fadeDuration: 0, pixelRatio: 1,
    });
    this.ready = new Promise((resolve) => this.map.once('load', resolve));
    this.provider = 'atlas';
    this.renderToken = 0;
  }

  async setProvider(key) {
    if (!MAPS[key] || key === this.provider) return;
    await this.ready;
    this.provider = key;
    this.map.setStyle(typeof MAPS[key].style === 'string' ? MAPS[key].style : structuredClone(MAPS[key].style));
    await Promise.race([
      new Promise((resolve) => this.map.once('style.load', resolve)),
      new Promise((resolve) => setTimeout(resolve, 2500)),
    ]);
  }

  configure(trips, options = {}) {
    this.options = {
      title: 'My Travel Timeline', titleFont: 'TravelSerif', textFont: 'Inter', marker: 'point', camera: 'normal',
      zoom: 1, duration: 'auto', privacy: true, modes: true, labels: 'end', format: 'portrait', toLabel: '', ...options,
    };
    // Font fallbacks: bundled fonts cover Latin/Cyrillic/Greek only. For CJK and
    // Indic scripts the system font of the viewer device steps in instead of tofu.
    this.textFontStack = `${this.options.textFont}, system-ui, sans-serif`;
    this.titleFontStack = `${this.options.titleFont}, system-ui, serif`;
    this.trips = trips.filter((t) => !t.hidden && t.km >= 1);
    this.applyFormat();
    this.prepareGeometry();
    this.prepareTimeline();
    return this.duration;
  }

  applyFormat() {
    const landscape = this.options.format === 'landscape';
    const width = landscape ? 1920 : 1080, height = landscape ? 1080 : 1920;
    this.u = height / 1920;
    this.layout = layoutFor(width, height);
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    if (this.mapElement) {
      this.mapElement.style.width = `${width}px`;
      this.mapElement.style.height = `${height}px`;
      this.map.resize();
    }
  }

  prepareGeometry() {
    const shifts = [];
    if (this.options.privacy) {
      const points = [this.options.home, ...this.trips.flatMap((t) => t.parts.map((p) => p.base))].filter(Boolean);
      for (const p of points) {
        const a = Math.sin((p[0] * 91 + p[1] * 53) * 12.9898) * 0.018;
        const b = Math.cos((p[0] * 37 + p[1] * 79) * 78.233) * 0.027;
        shifts.push({ p, d: [a, b] });
      }
    }
    const protect = (p) => {
      for (const s of shifts) if (hav(p, s.p) < 3) return [p[0] + s.d[0], p[1] + s.d[1]];
      return p;
    };
    this.lines = [];
    this.trips.forEach((trip) => {
      const lines = [];
      for (const part of trip.parts) for (const act of part.acts) {
        const line = act.line.map(protect);
        const lengths = [0];
        for (let i = 1; i < line.length; i++) lengths.push(lengths.at(-1) + hav(line[i - 1], line[i]));
        lines.push({ line, lengths, geo: lengths.at(-1), km: act.km, mode: trip.mode || act.mode });
      }
      this.lines.push({ trip, lines });
    });
  }

  prepareTimeline() {
    // Beyond six trips the end card rolls like film credits, so it needs more time.
    const extra = this.trips.length > 6 ? 1.5 + (this.trips.length - 5) * 0.55 : 0;
    const auto = 1.8 + this.trips.reduce((s, t) => s + 3.7 + Math.sqrt(t.km) / 5, 0) + 5 + extra;
    this.duration = this.options.duration === 'auto' ? Math.min(75 + extra, auto) : +this.options.duration;
    this.endSeconds = Math.min(Math.min(5, Math.max(3.2, this.duration * 0.16)) + extra, this.duration * 0.5);
    const usable = this.duration - this.endSeconds - 1.2;
    const weights = this.trips.map((t) => 2 + Math.sqrt(t.km));
    const sum = weights.reduce((a, b) => a + b, 0);
    this.slots = [];
    let at = 1.2;
    this.trips.forEach((trip, i) => {
      const duration = (usable * weights[i]) / sum;
      this.slots.push({ trip, line: this.lines[i], start: at, end: at + duration, lead: Math.min(1.1, duration * 0.28) });
      at += duration;
    });
    this.totalKm = this.trips.reduce((s, t) => s + t.km, 0);
    this.cameraAt = planCamera(
      this.slots.map((s) => ({ ...s, km: s.trip.km, lines: s.line.lines })),
      { duration: this.duration, endSeconds: this.endSeconds, strength: this.options.zoom, layout: this.layout },
    );
  }

  stateAt(t) {
    let doneKm = 0, active = null, progress = 0;
    for (const s of this.slots) {
      if (t >= s.end) doneKm += s.trip.km;
      else if (t >= s.start) {
        active = s;
        progress = tripProgress(s, t);
        doneKm += s.trip.km * progress;
        break;
      } else break;
    }
    return { doneKm, active, progress };
  }

  clear() {
    this.renderToken++;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  async draw(t, waitForMap = false) {
    t = Math.max(0, Math.min(this.duration, t));
    const token = ++this.renderToken;
    const cam = this.cameraAt(t);
    this.map.jumpTo({ center: [cam.center[1], cam.center[0]], zoom: cam.zoom });
    this.map.triggerRepaint();
    if (waitForMap) await this.mapPainted();
    else await Promise.race([
      new Promise((resolve) => this.map.once('render', resolve)),
      new Promise((resolve) => setTimeout(resolve, 80)),
    ]);
    if (token !== this.renderToken) return;
    const c = this.ctx, W = this.canvas.width, H = this.canvas.height;
    c.clearRect(0, 0, W, H);
    c.drawImage(this.map.getCanvas(), 0, 0, W, H);
    if (this.provider === 'satellite' || this.provider === 'nasa') {
      c.fillStyle = 'rgba(4,12,20,.22)';
      c.fillRect(0, 0, W, H);
    }
    this.hitBoxes = {};
    const state = this.stateAt(t);
    this.drawRoutes(state);
    this.drawShade();
    this.drawPlaces(state, t);
    this.drawLabels(t, state);
    if (t >= this.duration - this.endSeconds) {
      const start = this.duration - this.endSeconds;
      this.drawEndCard(ease((t - start) / 0.55), (t - start) / this.endSeconds);
    }
  }

  // Resolves after a paint with all visible tiles; gives up on slow ones after 8 seconds.
  async mapPainted() {
    const until = performance.now() + 8000;
    do {
      const painted = new Promise((resolve) => this.map.once('render', resolve));
      this.map.triggerRepaint();
      await painted;
    } while (!this.map.areTilesLoaded() && performance.now() < until);
  }

  // Overlay position in canvas pixels: user override or default, scaled to the canvas.
  pos(id) {
    const o = this.options.overlays?.[id] || OVERLAY_DEFAULTS[id];
    return [o.x * this.canvas.width, o.y * this.canvas.height];
  }

  // Per-element style overrides: font scale, colour, end card width/height factors.
  style(id) {
    const o = this.options.overlays?.[id] || {};
    return {
      scale: o.scale || 1,
      scaleW: o.scaleW || 1,
      scaleH: o.scaleH || 1,
      color: o.color || null,
    };
  }

  project(p) {
    const q = this.map.project([p[1], p[0]]);
    const sx = this.canvas.width / this.map.getCanvas().clientWidth;
    const sy = this.canvas.height / this.map.getCanvas().clientHeight;
    return [q.x * sx, q.y * sy];
  }

  path(line, fraction = 1) {
    const c = this.ctx, stop = line.geo * fraction;
    c.beginPath();
    let head = this.project(line.line[0]);
    c.moveTo(...head);
    for (let i = 1; i < line.line.length; i++) {
      if (line.lengths[i] <= stop) {
        head = this.project(line.line[i]);
        c.lineTo(...head);
      } else {
        const f = (stop - line.lengths[i - 1]) / (line.lengths[i] - line.lengths[i - 1] || 1);
        if (f > 0) {
          const p = [mix(line.line[i - 1][0], line.line[i][0], f), mix(line.line[i - 1][1], line.line[i][1], f)];
          head = this.project(p);
          c.lineTo(...head);
        }
        break;
      }
    }
    return head;
  }

  stroke(line, fraction, color, active = false) {
    const c = this.ctx;
    c.save();
    c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = 'rgba(0,0,0,.5)';
    c.lineWidth = (active ? 13 : 8) * this.u;
    this.path(line, fraction);
    c.stroke();
    if (active) {
      c.shadowColor = color;
      c.shadowBlur = 18;
    }
    c.strokeStyle = color;
    c.lineWidth = (active ? 8 : 4.5) * this.u;
    this.path(line, fraction);
    c.stroke();
    c.restore();
  }

  drawRoutes(state) {
    let currentHead = null, currentMode = 'other';
    for (const slot of this.slots) {
      const color = slot.trip.color;
      if (state.active === slot) {
        const target = slot.trip.km * state.progress;
        let km = 0;
        const first = slot.line.lines[0];
        if (first) {
          currentHead = this.project(first.line[0]);
          currentMode = first.mode;
        }
        for (const line of slot.line.lines) {
          const f = Math.max(0, Math.min(1, (target - km) / (line.km || 0.001)));
          if (f > 0) {
            this.stroke(line, f, color, true);
            currentHead = this.path(line, f);
            currentMode = line.mode;
          }
          km += line.km;
          if (f < 1) break;
        }
      } else if (this.slots.indexOf(slot) < this.slots.indexOf(state.active) || !state.active && state.doneKm >= this.totalKm) {
        slot.line.lines.forEach((l) => this.stroke(l, 1, hex(color, 0.9)));
      }
    }
    if (currentHead) this.drawMarker(currentHead, currentMode, state.active.trip.color);
  }

  drawMarker([x, y], mode, color) {
    const c = this.ctx, u = this.u, style = this.options.marker;
    c.save();
    c.translate(x, y);
    c.scale(u, u);
    c.shadowColor = 'rgba(0,0,0,.5)';
    c.shadowBlur = 12;
    if (style === 'icon' && ICONS[mode]) {
      // No backing circle: a dark, slightly larger copy underneath keeps the icon readable on any map.
      const icon = new Path2D(ICONS[mode]);
      c.fillStyle = 'rgba(4,9,17,.88)';
      c.save();
      c.scale(1.8, 1.8);
      c.translate(-12, -12);
      c.fill(icon);
      c.restore();
      c.shadowBlur = 0;
      c.fillStyle = color;
      c.scale(1.45, 1.45);
      c.translate(-12, -12);
      c.fill(icon);
    } else {
      c.beginPath();
      c.arc(0, 0, style === 'mode' ? 25 : 14, 0, Math.PI * 2);
      c.fillStyle = style === 'mode' ? '#fff' : color;
      c.fill();
      if (style === 'mode' && ICONS[mode]) {
        c.shadowBlur = 0;
        c.fillStyle = color;
        c.scale(1.45, 1.45);
        c.translate(-12, -12);
        c.fill(new Path2D(ICONS[mode]));
      }
    }
    c.restore();
  }

  drawShade() {
    const c = this.ctx, W = this.canvas.width, H = this.canvas.height, u = this.u;
    let g = c.createLinearGradient(0, 0, 0, 410 * u);
    g.addColorStop(0, 'rgba(3,8,16,.96)');
    g.addColorStop(1, 'rgba(3,8,16,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, 420 * u);
    g = c.createLinearGradient(0, H - 450 * u, 0, H);
    g.addColorStop(0, 'rgba(3,8,16,0)');
    g.addColorStop(1, 'rgba(3,8,16,.94)');
    c.fillStyle = g;
    c.fillRect(0, H - 460 * u, W, 460 * u);
  }

  drawPlaces(state, t) {
    const places = [];
    const addTrip = (trip) => {
      const mode = trip.labels || this.options.labels;
      if (mode === 'none') return;
      places.push({ ...trip.from, priority: 3 });
      let stops = trip.stops;
      if (mode === 'end') stops = [trip.destination || stops.at(-1)];
      if (mode === 'important') stops = stops.filter((s, i) => s.nights || i === stops.length - 1);
      places.push(...stops.map((s, i) => ({ ...s, priority: i === stops.length - 1 ? 3 : 1 })));
    };
    if (state.active) addTrip(state.active.trip);
    else if (state.doneKm >= this.totalKm) this.trips.forEach(addTrip);
    const edited = new Map(this.trips.flatMap((trip) => trip.places || []).map((p) => [p.name, p]));
    const unique = [...new Map(places.map((p) => [p.name, p])).values()]
      .filter((p) => !edited.get(p.name)?.hidden)
      .map((p) => ({ ...p, name: edited.get(p.name)?.text || p.name }))
      .sort((a, b) => b.priority - a.priority);
    const c = this.ctx, boxes = [], u = this.u;
    c.font = `650 ${27 * u}px ${this.textFontStack}`;
    for (const place of unique) {
      if (!place?.p) continue;
      const [x, y] = this.project(place.p);
      if (x < 45 * u || x > this.canvas.width - 45 * u || y < 355 * u || y > this.canvas.height - 300 * u) continue;
      const w = c.measureText(place.name).width + 30 * u, h = 42 * u;
      const tries = [[x + 18 * u, y - h / 2], [x - w - 18 * u, y - h / 2], [x - w / 2, y - h - 16 * u], [x - w / 2, y + 16 * u]];
      const box = tries.find((b) => b[0] > 16 * u && b[0] + w < this.canvas.width - 16 * u && !boxes.some((q) => overlap(b, [w, h], q)));
      if (!box) continue;
      boxes.push([box[0], box[1], w, h]);
      c.save();
      c.shadowColor = 'rgba(0,0,0,.9)';
      c.shadowBlur = 9 * u;
      c.fillStyle = '#ffd166';
      c.beginPath(); c.arc(x, y, 7 * u, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(5,10,18,.78)';
      c.beginPath(); c.roundRect(box[0], box[1], w, h, 10 * u); c.fill();
      c.shadowBlur = 0;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#fff';
      c.fillText(place.name, box[0] + w / 2, box[1] + h / 2 + 1);
      c.restore();
    }
  }

  // Records a hit box (canvas pixels) for a centred text drawn at baseline y.
  hitBox(id, cx, baselineY, width, fontSize) {
    this.hitBoxes[id] = [cx - width / 2 - 10 * this.u, baselineY - fontSize * 0.95, width + 20 * this.u, fontSize * 1.3];
  }

  drawLabels(t, state) {
    const c = this.ctx, W = this.canvas.width, H = this.canvas.height, u = this.u;
    c.textAlign = 'center';
    const [kmX, kmY] = this.pos('km');
    const kmStyle = this.style('km');
    c.fillStyle = kmStyle.color || '#ffd166';
    c.font = `750 ${118 * kmStyle.scale * u}px ${this.textFontStack}`;
    const km = kmText(state.doneKm);
    c.fillText(km, kmX, kmY);
    this.hitBox('km', kmX, kmY, c.measureText(km).width, 118 * kmStyle.scale * u);
    const subStyle = this.style('sub');
    c.fillStyle = subStyle.color || '#fff';
    c.font = `600 ${34 * subStyle.scale * u}px ${this.textFontStack}`;
    const sub = state.active ? `${state.active.trip.name} · ${formatDates(state.active.trip.t0, state.active.trip.t1)}` : `${this.trips.length} ${tr(this.trips.length === 1 ? 'Trip' : 'Trips')}`;
    const [subX, subY] = this.pos('sub');
    c.fillText(sub, subX, subY);
    this.hitBox('sub', subX, subY, c.measureText(sub).width, 34 * subStyle.scale * u);
    if (this.options.title) {
      const titleStyle = this.style('title');
      const font = this.titleFontStack;
      c.font = `${50 * u}px ${font}`;
      const baseSize = Math.min(50 * u, Math.floor((50 * u * (W - 120 * u)) / c.measureText(this.options.title).width));
      c.font = `${baseSize * titleStyle.scale}px ${font}`;
      const [titleX, titleY] = this.pos('title');
      c.fillStyle = titleStyle.color || '#fff';
      c.fillText(this.options.title, titleX, titleY);
      this.hitBox('title', titleX, titleY, c.measureText(this.options.title).width, baseSize * titleStyle.scale);
    }
    if (state.active) {
      const toStyle = this.style('tripTo');
      c.font = `700 ${48 * toStyle.scale * u}px ${this.textFontStack}`;
      c.fillStyle = toStyle.color || '#fff';
      const tripTo = `${this.options.toLabel || tr('TRIP TO')} `;
      const [toX, toY] = this.pos('tripTo');
      const pair = c.measureText(tripTo).width + c.measureText(state.active.trip.name).width;
      c.fillText(tripTo, toX - c.measureText(state.active.trip.name).width / 2, toY);
      const x = toX + c.measureText(tripTo).width / 2;
      c.fillStyle = state.active.trip.color;
      c.fillText(state.active.trip.name, x, toY);
      this.hitBox('tripTo', toX, toY, pair, 48 * toStyle.scale * u);
    }
    const attr = MAPS[this.provider].attribution;
    if (attr && this.options.attribution !== 'description' && t >= this.duration - this.endSeconds) {
      c.fillStyle = 'rgba(255,255,255,.72)';
      c.font = `450 ${18 * u}px ${this.textFontStack}`;
      c.fillText(attr, W / 2, H - 48 * u);
    }
  }

  drawEndCard(alpha, scroll = 0) {
    const c = this.ctx, W = this.canvas.width, H = this.canvas.height, u = this.u;
    c.save();
    c.globalAlpha = alpha;
    const rowH = 92 * u;
    const w = Math.min(W - 132 * u, 1900 * u);
    const [cardX, cardY] = this.pos('endCard');
    const eStyle = this.style('endCard');
    // More than six trips roll like film credits; the transport summary stays pinned at the bottom.
    const scrolling = this.trips.length > 6;
    const h = (scrolling ? 650 : Math.min(650, 170 + this.trips.length * 92)) * u;
    // The hit box lives in canvas coordinates; the card itself is drawn in scaled local space.
    this.hitBoxes.endCard = [cardX - (w * eStyle.scaleW) / 2, cardY, w * eStyle.scaleW, h * eStyle.scaleH];
    c.translate(cardX, cardY);
    c.scale(eStyle.scaleW, eStyle.scaleH);
    const x = -w / 2;
    const y = 0;
    const accent = eStyle.color || '#ffd166';
    c.fillStyle = 'rgba(7,12,23,.91)';
    roundRect(c, x, y, w, h, 28 * u);
    c.fill();
    c.strokeStyle = accent;
    c.lineWidth = 3 * u;
    c.stroke();
    const drawRow = (trip, yy) => {
      c.fillStyle = trip.color;
      c.beginPath(); c.arc(x + 46 * u, yy - 8 * u, 13 * u, 0, Math.PI * 2); c.fill();
      c.textAlign = 'left';
      c.fillStyle = '#fff';
      c.font = `650 ${37 * u}px ${this.textFontStack}`;
      c.fillText(trip.name, x + 76 * u, yy);
      c.fillStyle = '#bfc7d6';
      c.font = `450 ${24 * u}px ${this.textFontStack}`;
      c.fillText(formatDates(trip.t0, trip.t1), x + 76 * u, yy + 31 * u);
      c.textAlign = 'right';
      c.fillStyle = accent;
      c.font = `700 ${38 * u}px ${this.textFontStack}`;
      c.fillText(kmText(trip.km), x + w - 36 * u, yy + 7 * u);
    };
    if (scrolling) {
      const footerH = (this.options.modes ? 78 : 30) * u;
      const winTop = y + 20 * u;
      const winBottom = y + h - footerH;
      const firstRow = winTop + 55 * u;
      // Full scroll ends with the last row resting just above the pinned footer.
      const dist = Math.max(0, firstRow + (this.trips.length - 1) * rowH - (winBottom - 45 * u));
      // Rolling runs between 8% and 88% of the card time, with a rest at both ends.
      const s = Math.max(0, Math.min(1, (scroll - 0.08) / 0.8));
      const off = dist * s;
      c.save();
      c.beginPath();
      c.rect(x + 4 * u, winTop, w - 8 * u, winBottom - winTop);
      c.clip();
      this.trips.forEach((trip, i) => drawRow(trip, firstRow + i * rowH - off));
      c.restore();
      if (this.options.modes) {
        c.strokeStyle = accent === '#ffd166' ? 'rgba(255,209,102,.35)' : accent;
        c.lineWidth = 1.5 * u;
        c.beginPath();
        c.moveTo(x + 30 * u, winBottom + 8 * u);
        c.lineTo(x + w - 30 * u, winBottom + 8 * u);
        c.stroke();
        this.drawModeSummary(0, winBottom + 52 * u, u);
      }
    } else {
      this.trips.forEach((trip, i) => drawRow(trip, y + 75 * u + i * rowH));
      if (this.options.modes && this.trips.length <= 4) this.drawModeSummary(0, y + (135 + this.trips.length * 92) * u, u);
    }
    c.restore();
  }

  drawModeSummary(cx, yy, u) {
    const c = this.ctx;
    const modes = {};
    this.trips.forEach((t) => Object.entries(t.modes).forEach(([m, km]) => { modes[m] = (modes[m] || 0) + km; }));
    const names = { car: 'Car', motorcycle: 'Motorcycle', bike: 'Bike', walk: 'Walking', bus: 'Bus', tram: 'Tram', train: 'Train', ship: 'Ship', plane: 'Flight' };
    const text = Object.entries(modes).filter(([, km]) => km >= 1).sort((a, b) => b[1] - a[1]).slice(0, 4)
      .map(([m, km]) => `${tr(names[m] || 'Other')} ${kmText(km)}`).join('  ·  ');
    c.textAlign = 'center';
    c.fillStyle = '#c1cad7';
    c.font = `500 ${21 * u}px ${this.textFontStack}`;
    c.fillText(text, cx, yy);
  }
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

function formatDates(a, b) {
  const opts = { day: 'numeric', month: 'short' };
  return `${new Date(a).toLocaleDateString(locale(), opts)}–${new Date(b).toLocaleDateString(locale(), opts)}`;
}

function overlap(b, size, q) {
  return b[0] < q[0] + q[2] + 10 && b[0] + size[0] + 10 > q[0] &&
    b[1] < q[1] + q[3] + 10 && b[1] + size[1] + 10 > q[1];
}
