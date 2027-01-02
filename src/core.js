import { tr } from './i18n/index.js';
// Local time is represented throughout as wall-clock time in UTC milliseconds.
export const DAY = 864e5;
export const HOME_TOUCH = 1.5;
export const dayOf = (t) => new Date(t).toISOString().slice(0, 10);
export const dayMs = (d) => Date.parse(d + 'T00:00:00Z');

export function hav(a, b) {
  const r = Math.PI / 180;
  const h = Math.sin(((b[0] - a[0]) * r) / 2) ** 2 +
    Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(((b[1] - a[1]) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}

function wall(iso) {
  // Wall-clock at the place, not the viewer: parse the string's own time component
  // instead of converting through the browser timezone. Otherwise day boundaries
  // shift with the viewer's location and trips group differently per user.
  return Date.parse(iso.slice(0, 19) + 'Z');
}

function point(v) {
  if (!v) return null;
  if (typeof v === 'object') {
    if (v.latLng) return point(v.latLng);
    if (v.latitudeE7 != null) return [v.latitudeE7 / 1e7, v.longitudeE7 / 1e7];
    return null;
  }
  const m = v.replace(/^geo:/, '').split(',').map((x) => parseFloat(x));
  return m.length >= 2 && m.every(Number.isFinite) ? [m[0], m[1]] : null;
}

const MODES = {
  car: /PASSENGER_VEHICLE|DRIVING|IN_VEHICLE|TAXI|IN_CAR/, motorcycle: /MOTORCYCL/, bike: /CYCLING|BICYCLE/,
  walk: /WALK|RUNNING|HIKING|ON_FOOT/, bus: /BUS/, tram: /TRAM|SUBWAY|FUNICULAR|GONDOLA|CABLECAR/,
  train: /TRAIN/, ship: /FERRY|BOAT|SAILING|KAYAK|ROWING/, plane: /FLY/,
};
export function modeOf(type = '') {
  const t = String(type).toUpperCase().replace(/[ -]/g, '_');
  if (MODES.motorcycle.test(t)) return 'motorcycle';
  for (const k in MODES) if (MODES[k].test(t)) return k;
  return 'other';
}

export function parseTimeline(json, name = 'File') {
  const acts = [], visits = [], pts = [];
  const addAct = (t0, t1, a, b, km, type, line) => {
    if (!a || !b || !(t1 >= t0)) return;
    acts.push({ t0, t1, km: km > 0 ? km : 0, mode: modeOf(type), line: line || null, a, b });
  };
  const seg = Array.isArray(json) ? json : json.semanticSegments;
  if (Array.isArray(seg)) {
    for (const s of seg) {
      if (!s.startTime) continue;
      const t0 = wall(s.startTime), t1 = wall(s.endTime || s.startTime);
      if (s.activity) {
        const x = s.activity;
        addAct(t0, t1, point(x.start), point(x.end), parseFloat(x.distanceMeters) / 1000, x.topCandidate?.type);
      } else if (s.visit) {
        const c = s.visit.topCandidate || {}, p = point(c.placeLocation);
        if (p) visits.push({ t0, t1, p, home: /home/i.test(c.semanticType || ''), level: +s.visit.hierarchyLevel || 0 });
      } else if (Array.isArray(s.timelinePath)) {
        for (const q of s.timelinePath) {
          const p = point(q.point);
          const t = q.time ? wall(q.time) : t0 + 60e3 * (parseFloat(q.durationMinutesOffsetFromStartTime) || 0);
          if (p) pts.push([t, p]);
        }
      }
    }
  } else if (Array.isArray(json.timelineObjects)) {
    for (const o of json.timelineObjects) {
      const s = o.activitySegment || o.placeVisit, d = s?.duration;
      if (!d?.startTimestamp) continue;
      const t0 = wall(d.startTimestamp), t1 = wall(d.endTimestamp);
      if (o.placeVisit) {
        const p = point(s.location);
        if (p) visits.push({ t0, t1, p, home: /HOME/.test(s.location.semanticType || ''), level: 0 });
      } else {
        const a = point(s.startLocation), b = point(s.endLocation);
        const raw = (s.simplifiedRawPath?.points || s.waypointPath?.waypoints || [])
          .map((q) => [(q.latE7 ?? q.latitudeE7) / 1e7, (q.lngE7 ?? q.longitudeE7) / 1e7])
          .filter((q) => q.every(Number.isFinite));
        addAct(t0, t1, a, b, s.distance / 1000, s.activityType, a && b ? [a, ...raw, b] : null);
      }
    }
  } else {
    throw new Error(tr('This is not a Google Timeline export. Expected: Timeline.json, Zeitachse.json or location-history.json.'));
  }
  pts.sort((x, y) => x[0] - y[0]);
  acts.sort((x, y) => x.t0 - y.t0);
  visits.sort((x, y) => x.t0 - y.t0);
  const T = pts.map((p) => p[0]);
  for (const a of acts) {
    if (!a.line) {
      const i = upper(T, a.t0), line = [a.a];
      for (let j = i; j < pts.length && T[j] < a.t1; j++) line.push(pts[j][1]);
      line.push(a.b);
      a.line = line;
    }
    a.line = despike(a.line);
    if (!a.km) for (let i = 1; i < a.line.length; i++) a.km += hav(a.line[i - 1], a.line[i]);
  }
  if (!acts.length && !visits.length) throw new Error(tr('The file contains no visits or trips.'));
  return { name, acts, visits, days: dayStats(acts, visits) };
}

function despike(line) {
  const out = [];
  for (const p of line) {
    if (p?.length !== 2 || !p.every(Number.isFinite)) continue;
    out.push(p);
    while (out.length >= 3) {
      const n = out.length;
      const extra = hav(out[n - 3], out[n - 2]) + hav(out[n - 2], out[n - 1]) - hav(out[n - 3], out[n - 1]);
      if (extra <= 2.5) break;
      out.splice(n - 2, 1);
    }
  }
  return out;
}

function upper(T, t) {
  let a = 0, b = T.length;
  while (a < b) { const m = (a + b) >> 1; if (T[m] <= t) a = m + 1; else b = m; }
  return a;
}

function dayStats(acts, visits) {
  const days = new Map();
  const get = (d) => days.get(d) || days.set(d, { km: 0, pos: new Array(24).fill(null) }).get(d);
  const mark = (t0, t1, f) => {
    for (let h = Math.ceil(t0 / 36e5); h * 36e5 <= t1; h++) get(dayOf(h * 36e5)).pos[((h % 24) + 24) % 24] = f((h * 36e5 - t0) / (t1 - t0 || 1));
  };
  for (const v of visits) {
    for (let t = dayMs(dayOf(v.t0)); t < v.t1; t += DAY) get(dayOf(t));
    mark(v.t0, v.t1, () => v.p);
  }
  for (const a of acts) {
    get(dayOf(a.t0)).km += a.km;
    mark(a.t0, a.t1, (f) => a.line[Math.round(f * (a.line.length - 1))]);
  }
  return days;
}

// A day is a conflict when two phones are more than 5 km apart in the same hour.
export function planDays(files) {
  const all = new Map();
  files.forEach((f, i) => f.days.forEach((s, d) => (all.get(d) || all.set(d, []).get(d)).push({ i, s })));
  const out = new Map();
  for (const [d, l] of [...all].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    let conflict = false;
    for (let x = 0; x < l.length; x++) for (let y = x + 1; y < l.length; y++) for (let h = 0; h < 24; h++) {
      const p = l[x].s.pos[h], q = l[y].s.pos[h];
      if (p && q && hav(p, q) > 5) conflict = true;
    }
    const best = l.reduce((a, b) => (b.s.km > a.s.km ? b : a));
    out.set(d, { files: l.map((e) => ({ i: e.i, km: e.s.km })), pick: best.i, conflict });
  }
  return out;
}

export function mergeFiles(files, plan, choice = {}, from = '0000', to = '9999') {
  const acts = [], visits = [];
  const use = (d) => choice[d] ?? plan.get(d)?.pick;
  files.forEach((f, i) => {
    for (const a of f.acts) { const d = dayOf(a.t0); if (d >= from && d <= to && use(d) === i) acts.push(a); }
    for (const v of f.visits) {
      for (let t = dayMs(dayOf(v.t0)); t < v.t1; t += DAY) {
        const d = dayOf(t);
        if (d >= from && d <= to && use(d) === i) visits.push({ ...v, t0: Math.max(t, v.t0), t1: Math.min(t + DAY, v.t1) });
      }
    }
  });
  acts.sort((a, b) => a.t0 - b.t0);
  visits.sort((a, b) => a.t0 - b.t0);
  const clean = [];
  let end = -Infinity;
  for (const a of acts) { if (a.t0 < end - 6e4) continue; clean.push(a); end = Math.max(end, a.t1); }
  return { acts: clean, visits };
}
