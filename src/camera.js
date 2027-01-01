// A view is [centerX, centerY, scale]: Mercator world units (0..1) and world units per video pixel.
// Blending views linearly keeps every point on screen that both views show.
const FPS = 30;
const TILE = 512;
const MIN_EXTENT = 0.0012;

// Layout fractions match the hand-tuned 1080x1920 composition; other formats scale from them.
export function layoutFor(width, height) {
  return {
    width, height,
    route: { side: width * (130 / 1080), top: height * (400 / 1920), bottom: height * (1620 / 1920) },
    card: { side: width * (130 / 1080), top: height * (400 / 1920), bottom: height * (1000 / 1920) },
    maxScale: 1 / height,
  };
}
const SMOOTH_SECONDS = 0.4;
const TRACK_STEPS = 300;

export const mix = (a, b, t) => a + (b - a) * t;
export const ease = (x) => {
  x = Math.max(0, Math.min(1, x));
  return x * x * x * (x * (x * 6 - 15) + 10);
};
export const merc = (p) => [
  (p[1] + 180) / 360,
  (1 - Math.asinh(Math.tan((p[0] * Math.PI) / 180)) / Math.PI) / 2,
];
const unmerc = (p) => [
  (Math.atan(Math.sinh(Math.PI * (1 - 2 * p[1]))) * 180) / Math.PI,
  p[0] * 360 - 180,
];

export const toCamera = ([x, y, scale]) => ({ center: unmerc([x, y]), zoom: -Math.log2(TILE * scale) });

export function tripProgress(slot, t) {
  const p = Math.max(0, Math.min(1, (t - slot.start - slot.lead) / (slot.end - slot.start - slot.lead)));
  return 0.5 * p + 0.5 * ease(p);
}

// Shows all Mercator points inside the area that titles and labels leave free.
function frame(points, layout, area, minScale = 0) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of points) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const scale = Math.min(layout.maxScale, Math.max(
    minScale,
    Math.max(x1 - x0, MIN_EXTENT) / (layout.width - 2 * area.side),
    (y1 - y0) / (area.bottom - area.top),
  ));
  return [(x0 + x1) / 2, (y0 + y1) / 2 + (layout.height / 2 - (area.top + area.bottom) / 2) * scale, scale];
}

const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));

// Zooming by equal factors per step looks even; blending the scale directly would rush the close end.
function glide(a, b, t) {
  const k = ease(t), ratio = b[2] / a[2];
  return blend(a, b, Math.abs(ratio - 1) < 1e-3 ? k : (ratio ** k - 1) / (ratio - 1));
}

export function routePoint(lines, km) {
  for (const line of lines) {
    if (km > line.km && line !== lines.at(-1)) { km -= line.km; continue; }
    const at = Math.min(1, km / (line.km || 0.001)) * line.geo;
    const i = line.lengths.findIndex((length) => length >= at);
    if (i < 1) return line.line[i < 0 ? line.line.length - 1 : 0];
    const f = (at - line.lengths[i - 1]) / (line.lengths[i] - line.lengths[i - 1] || 1);
    return [0, 1].map((k) => mix(line.line[i - 1][k], line.line[i][k], f));
  }
}

// slots: [{ start, end, lead, km, lines }]. The marker waits during `lead` while the camera moves to the trip.
// strength 0 keeps each trip still; higher values follow the marker more closely.
export function planCamera(slots, { duration, endSeconds, strength = 1, layout = layoutFor(1080, 1920) }) {
  const all = slots.flatMap((s) => s.lines.flatMap((l) => l.line.map(merc)));
  if (!all.length) return () => toCamera(frame([merc([50, 10])], layout, layout.route));
  const overview = frame(all, layout, layout.route), finale = frame(all, layout, layout.card);
  const follow = Math.min(1, 0.6 * strength);
  const trips = slots.map((slot) => {
    const whole = frame(slot.lines.flatMap((l) => l.line.map(merc)), layout, layout.route);
    const track = Array.from({ length: TRACK_STEPS + 1 }, (_, i) => merc(routePoint(slot.lines, (slot.km * i) / TRACK_STEPS)));
    const reach = Math.max(2 * SMOOTH_SECONDS, 0.18 * (slot.end - slot.start - slot.lead));
    return (t) => {
      const from = Math.floor(tripProgress(slot, t - reach) * TRACK_STEPS);
      const to = Math.ceil(tripProgress(slot, t + reach) * TRACK_STEPS);
      const close = frame(track.slice(from, to + 1), layout, layout.route, whole[2] / 4);
      return blend(whole, close, follow);
    };
  });
  const raw = (t) => {
    const end = duration - endSeconds;
    const i = slots.findIndex((s) => t <= s.end);
    if (i < 0) {
      const last = slots.length - 1;
      return glide(trips[last](slots[last].end), finale, (t - end) / 1.4);
    }
    const slot = slots[i], begin = i ? slot.start : 0;
    const go = slot.start + slot.lead;
    if (t >= go) return trips[i](t);
    return glide(i ? trips[i - 1](slots[i - 1].end) : overview, trips[i](go), (t - begin) / (go - begin));
  };
  const views = Array.from({ length: Math.ceil(duration * FPS) + 1 }, (_, i) => raw(i / FPS));
  const maxRadius = Math.round((SMOOTH_SECONDS * FPS) / 2);
  // Smoothing across these moments would pull in the neighbouring trip and push the marker off screen.
  const cuts = slots.flatMap((s) => [(s.start + s.lead) * FPS, s.end * FPS]);
  const smooth = (list) => list.map((_, i) => {
    const radius = Math.min(maxRadius, ...cuts.map((cut) => Math.floor(Math.abs(i - cut))));
    const sum = [0, 0, 0];
    for (let j = -radius; j <= radius; j++) {
      const view = list[Math.max(0, Math.min(list.length - 1, i + j))];
      for (let k = 0; k < 3; k++) sum[k] += view[k] / (2 * radius + 1);
    }
    return sum;
  });
  const path = smooth(smooth(views));
  return (t) => {
    const at = Math.max(0, Math.min(path.length - 1, t * FPS)), i = Math.floor(at);
    return toCamera(blend(path[i], path[Math.min(i + 1, path.length - 1)], at - i));
  };
}
