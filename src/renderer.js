import { locale, tr } from './i18n.js';
import maplibregl from 'maplibre-gl';
import {
  mdiAirplane, mdiBike, mdiBus, mdiCar, mdiFerry, mdiMotorbike,
  mdiTrain, mdiTram, mdiWalk,
} from '@mdi/js';
import { hav } from './core.js';

const asset = (file) => new URL(file, document.baseURI).href;

export const FONTS = {
  TravelSerif: 'Klassisch (Serif)',
  Inter: 'Modern (Inter)',
  Poppins: 'Rund & fett (Poppins)',
  BebasNeue: 'Plakat (Bebas Neue)',
  Pacifico: 'Handschrift (Pacifico)',
};

export const MAPS = {
  satellite: {
    label: 'Satellit', note: 'EOX Sentinel-2', attribution: 'Sentinel-2 cloudless 2016 · EOX IT Services GmbH · s2maps.eu · CC BY 4.0',
    style: raster('https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg', 11),
  },
  nasa: {
    label: 'NASA', note: 'gemeinfrei', attribution: '',
    style: raster('https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpg', 8),
  },
  atlas: {
    label: 'Atlas', note: 'lokal & gemeinfrei', attribution: '',
    style: atlas(),
  },
  light: {
    label: 'Straßen hell', note: 'OpenStreetMap', attribution: 'OpenFreeMap · OpenMapTiles · Daten: OpenStreetMap',
    style: 'https://tiles.openfreemap.org/styles/positron',
  },
  dark: {
    label: 'Straßen dunkel', note: 'OpenStreetMap', attribution: 'OpenFreeMap · OpenMapTiles · Daten: OpenStreetMap',
    style: 'https://tiles.openfreemap.org/styles/dark',
  },
};

function raster(url, maxzoom) {
  return {
    version: 8,
    sources: {
      map: { type: 'raster', tiles: [url], tileSize: 256, maxzoom },
      borders: { type: 'geojson', data: asset('borders.json') },
    },
    layers: [
      { id: 'map', type: 'raster', source: 'map' },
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

const ease = (x) => {
  x = Math.max(0, Math.min(1, x));
  return x * x * x * (x * (x * 6 - 15) + 10);
};
const mix = (a, b, t) => a + (b - a) * t;
const merc = (p) => [
  (p[1] + 180) / 360,
  (1 - Math.asinh(Math.tan((p[0] * Math.PI) / 180)) / Math.PI) / 2,
];
const unmerc = (p) => [
  (Math.atan(Math.sinh(Math.PI * (1 - 2 * p[1]))) * 180) / Math.PI,
  p[0] * 360 - 180,
];
const hex = (s, a = 1) => {
  const n = parseInt(s.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};
const kmText = (v) => Math.round(v).toLocaleString(locale()) + ' km';

export class TravelRenderer {
  constructor(mapElement, canvas) {
    this.canvas = canvas;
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
      title: 'Meine Reise-Timeline', titleFont: 'TravelSerif', textFont: 'Inter', marker: 'point', camera: 'normal',
      zoom: 1, duration: 'auto', privacy: true, modes: true, labels: 'end', ...options,
    };
    this.trips = trips.filter((t) => !t.hidden && t.km >= 1);
    this.prepareGeometry();
    this.prepareTimeline();
    return this.duration;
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
      this.lines.push({ trip, lines, points: lines.flatMap((l) => l.line) });
    });
    this.allPoints = this.lines.flatMap((l) => l.points);
  }

  prepareTimeline() {
    const auto = 1.8 + this.trips.reduce((s, t) => s + 3.7 + Math.sqrt(t.km) / 5, 0) + 5;
    this.duration = this.options.duration === 'auto' ? Math.min(75, auto) : +this.options.duration;
    this.endSeconds = Math.min(5, Math.max(3.2, this.duration * 0.16));
    const usable = this.duration - this.endSeconds - 1.2;
    const weights = this.trips.map((t) => 2 + Math.sqrt(t.km));
    const sum = weights.reduce((a, b) => a + b, 0);
    this.slots = [];
    let at = 1.2;
    this.trips.forEach((trip, i) => {
      const duration = (usable * weights[i]) / sum;
      this.slots.push({ trip, line: this.lines[i], start: at, end: at + duration });
      at += duration;
    });
    this.totalKm = this.trips.reduce((s, t) => s + t.km, 0);
    this.overview = fit(this.allPoints, 0);
    this.slots.forEach((s) => {
      s.camera = fit(s.line.points, this.options.zoom);
      s.arrival = { center: s.trip.stops.at(-1)?.p || s.line.points.at(-1), zoom: Math.max(7, s.camera.zoom + 1.2 * this.options.zoom) };
    });
  }

  cameraAt(t) {
    if (!this.slots.length) return this.overview;
    const first = this.slots[0];
    if (t < first.start) return blendCamera(this.overview, first.camera, ease(t / first.start));
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i], n = this.slots[i + 1];
      if (t <= s.end) {
        const p = (t - s.start) / (s.end - s.start);
        const drift = blendCamera(s.camera, s.arrival, ease(Math.max(0, (p - 0.68) / 0.32)));
        if (p < 0.13 && i) return blendCamera(this.slots[i - 1].arrival, s.camera, ease(p / 0.13));
        return drift;
      }
      if (!n && t < this.duration - this.endSeconds) return s.arrival;
    }
    return blendCamera(this.slots.at(-1).arrival, this.overview, ease((t - (this.duration - this.endSeconds)) / 1.2));
  }

  stateAt(t) {
    let doneKm = 0, active = null, progress = 0;
    for (const s of this.slots) {
      if (t >= s.end) doneKm += s.trip.km;
      else if (t >= s.start) {
        active = s;
        const p = (t - s.start) / (s.end - s.start);
        progress = 0.5 * p + 0.5 * ease(p);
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
    if (waitForMap) await new Promise((resolve) => this.map.once('render', resolve));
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
    const state = this.stateAt(t);
    this.drawRoutes(state);
    this.drawShade();
    this.drawPlaces(state, t);
    this.drawLabels(t, state);
    if (t >= this.duration - this.endSeconds) this.drawEndCard(ease((t - (this.duration - this.endSeconds)) / 0.55));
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
    c.lineWidth = active ? 13 : 8;
    this.path(line, fraction);
    c.stroke();
    if (active) {
      c.shadowColor = color;
      c.shadowBlur = 18;
    }
    c.strokeStyle = color;
    c.lineWidth = active ? 8 : 4.5;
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
    const c = this.ctx;
    c.save();
    c.translate(x, y);
    c.shadowColor = 'rgba(0,0,0,.5)';
    c.shadowBlur = 12;
    c.beginPath();
    c.arc(0, 0, this.options.marker === 'mode' ? 25 : 14, 0, Math.PI * 2);
    c.fillStyle = this.options.marker === 'mode' ? '#fff' : color;
    c.fill();
    if (this.options.marker === 'mode' && ICONS[mode]) {
      c.shadowBlur = 0;
      c.fillStyle = color;
      c.scale(1.45, 1.45);
      c.translate(-12, -12);
      c.fill(new Path2D(ICONS[mode]));
    }
    c.restore();
  }

  drawShade() {
    const c = this.ctx, W = this.canvas.width, H = this.canvas.height;
    let g = c.createLinearGradient(0, 0, 0, 410);
    g.addColorStop(0, 'rgba(3,8,16,.96)');
    g.addColorStop(1, 'rgba(3,8,16,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, 420);
    g = c.createLinearGradient(0, H - 450, 0, H);
    g.addColorStop(0, 'rgba(3,8,16,0)');
    g.addColorStop(1, 'rgba(3,8,16,.94)');
    c.fillStyle = g;
    c.fillRect(0, H - 460, W, 460);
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
    const c = this.ctx, boxes = [];
    c.font = `650 27px ${this.options.textFont}`;
    for (const place of unique) {
      if (!place?.p) continue;
      const [x, y] = this.project(place.p);
      if (x < 45 || x > this.canvas.width - 45 || y < 355 || y > this.canvas.height - 300) continue;
      const w = c.measureText(place.name).width + 30, h = 42;
      const tries = [[x + 18, y - h / 2], [x - w - 18, y - h / 2], [x - w / 2, y - h - 16], [x - w / 2, y + 16]];
      const box = tries.find((b) => b[0] > 16 && b[0] + w < this.canvas.width - 16 && !boxes.some((q) => overlap(b, [w, h], q)));
      if (!box) continue;
      boxes.push([box[0], box[1], w, h]);
      c.save();
      c.shadowColor = 'rgba(0,0,0,.9)';
      c.shadowBlur = 9;
      c.fillStyle = '#ffd166';
      c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(5,10,18,.78)';
      c.beginPath(); c.roundRect(box[0], box[1], w, h, 10); c.fill();
      c.shadowBlur = 0;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#fff';
      c.fillText(place.name, box[0] + w / 2, box[1] + h / 2 + 1);
      c.restore();
    }
  }

  drawLabels(t, state) {
    const c = this.ctx, W = this.canvas.width, H = this.canvas.height;
    c.textAlign = 'center';
    c.fillStyle = '#ffd166';
    c.font = `750 118px ${this.options.textFont}`;
    c.fillText(kmText(state.doneKm), W / 2, 178);
    c.fillStyle = '#fff';
    c.font = `600 34px ${this.options.textFont}`;
    const sub = state.active ? `${state.active.trip.name} · ${formatDates(state.active.trip.t0, state.active.trip.t1)}` : `${this.trips.length} ${tr(this.trips.length === 1 ? 'Reise' : 'Reisen')}`;
    c.fillText(sub, W / 2, 232);
    if (this.options.title) {
      const font = this.options.titleFont;
      c.font = `50px ${font}`;
      const size = Math.min(50, Math.floor((50 * (W - 120)) / c.measureText(this.options.title).width));
      c.font = `${size}px ${font}`;
      c.fillText(this.options.title, W / 2, 312);
    }
    if (state.active) {
      c.font = `700 48px ${this.options.textFont}`;
      c.fillStyle = '#fff';
      const tripTo = `${tr('REISE NACH')} `;
      c.fillText(tripTo, W / 2 - c.measureText(state.active.trip.name).width / 2, H - 205);
      const x = W / 2 + c.measureText(tripTo).width / 2;
      c.fillStyle = state.active.trip.color;
      c.fillText(state.active.trip.name, x, H - 205);
    }
    const attr = MAPS[this.provider].attribution;
    if (attr && this.options.attribution !== 'description' && t >= this.duration - this.endSeconds) {
      c.fillStyle = 'rgba(255,255,255,.72)';
      c.font = `450 18px ${this.options.textFont}`;
      c.fillText(attr, W / 2, H - 48);
    }
  }

  drawEndCard(alpha) {
    const c = this.ctx, W = this.canvas.width, H = this.canvas.height;
    c.save();
    c.globalAlpha = alpha;
    const x = 66, y = 1060, w = W - 132;
    c.fillStyle = 'rgba(7,12,23,.91)';
    roundRect(c, x, y, w, Math.min(650, 170 + this.trips.length * 92), 28);
    c.fill();
    c.strokeStyle = '#ffd166';
    c.lineWidth = 3;
    c.stroke();
    this.trips.slice(0, 6).forEach((trip, i) => {
      const yy = y + 75 + i * 92;
      c.fillStyle = trip.color;
      c.beginPath(); c.arc(x + 46, yy - 8, 13, 0, Math.PI * 2); c.fill();
      c.textAlign = 'left';
      c.fillStyle = '#fff';
      c.font = `650 37px ${this.options.textFont}`;
      c.fillText(trip.name, x + 76, yy);
      c.fillStyle = '#bfc7d6';
      c.font = `450 24px ${this.options.textFont}`;
      c.fillText(formatDates(trip.t0, trip.t1), x + 76, yy + 31);
      c.textAlign = 'right';
      c.fillStyle = '#ffd166';
      c.font = `700 38px ${this.options.textFont}`;
      c.fillText(kmText(trip.km), x + w - 36, yy + 7);
    });
    if (this.options.modes && this.trips.length <= 4) {
      const modes = {};
      this.trips.forEach((t) => Object.entries(t.modes).forEach(([m, km]) => { modes[m] = (modes[m] || 0) + km; }));
      const names = { car: 'Auto', motorcycle: 'Motorrad', bike: 'Rad', walk: 'Zu Fuß', bus: 'Bus', tram: 'Tram', train: 'Bahn', ship: 'Schiff', plane: 'Flug' };
      const text = Object.entries(modes).filter(([, km]) => km >= 1).sort((a, b) => b[1] - a[1]).slice(0, 4)
        .map(([m, km]) => `${tr(names[m] || 'Sonstiges')} ${kmText(km)}`).join('  ·  ');
      c.textAlign = 'center';
      c.fillStyle = '#c1cad7';
      c.font = `500 21px ${this.options.textFont}`;
      c.fillText(text, W / 2, y + 135 + this.trips.length * 92);
    }
    c.restore();
  }
}

function fit(points, zoomBias) {
  if (!points?.length) return { center: [50, 10], zoom: 4 };
  const m = points.map(merc);
  const a = [Math.min(...m.map((p) => p[0])), Math.min(...m.map((p) => p[1]))];
  const b = [Math.max(...m.map((p) => p[0])), Math.max(...m.map((p) => p[1]))];
  const span = Math.max((b[0] - a[0]) / 0.72, (b[1] - a[1]) / 0.57, 0.005);
  return { center: unmerc([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]), zoom: Math.max(2, Math.min(13, Math.log2(1 / span) - 0.35 + zoomBias * 0.35)) };
}

function blendCamera(a, b, t) {
  const am = merc(a.center), bm = merc(b.center);
  return { center: unmerc([mix(am[0], bm[0], t), mix(am[1], bm[1], t)]), zoom: mix(a.zoom, b.zoom, t) };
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
