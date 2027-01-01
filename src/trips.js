import { tr } from './i18n.js';
import { hav, DAY, HOME_TOUCH } from './core.js';

export const COLORS = ['#ff7a45', '#38c8ff', '#4be896', '#ce82ff', '#ffd166', '#ff6f9f', '#7ce0d3', '#a8c64a', '#8fa6ff', '#ff9f6b'];
const BASE_TOUCH = 3;

export function cityNamer(places) {
  const grid = new Map();
  for (const c of places) {
    const k = Math.floor(c[1]) + ',' + Math.floor(c[2]);
    (grid.get(k) || grid.set(k, []).get(k)).push(c);
  }
  const near = (p) => {
    const out = [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) out.push(...(grid.get(Math.floor(p[0]) + a + ',' + (Math.floor(p[1]) + b)) || []));
    return out;
  };
  return {
    // Bekannter Ort in der Umgebung: groß schlägt nah.
    city(p) {
      let best = null, s = 0;
      for (const c of near(p)) {
        const d = hav(p, [c[1], c[2]]);
        const w = d > 25 ? 0 : c[3] / (1 + d / 5) ** 2;
        if (w > s) { s = w; best = c; }
      }
      return best && { name: best[0].replace(/ am Main$/, ''), p: [best[1], best[2]] };
    },
    town(p) {
      let best = null, s = Infinity;
      for (const c of near(p)) { const d = hav(p, [c[1], c[2]]); if (d < s) { s = d; best = c; } }
      return best && { name: best[0], p: [best[1], best[2]], d: s };
    },
  };
}

export function suggestHome(files) {
  const c = new Map();
  for (const f of files) for (const v of f.visits) {
    if (v.level) continue;
    const k = v.p.map((x) => x.toFixed(2)).join();
    const e = c.get(k) || c.set(k, { h: 0, p: v.p, home: false }).get(k);
    e.h += (v.t1 - v.t0) * (v.home ? 3 : 1);
    if (v.home) { e.p = v.p; e.home = true; }
  }
  return [...c.values()].sort((a, b) => b.h - a.h)[0]?.p || files[0]?.acts[0]?.a || null;
}

function nights(data) {
  const ev = [...data.visits.map((v) => [v.t0, v.t1, v.p]), ...data.acts.map((a) => [a.t0, a.t1, a.b])].sort((a, b) => a[0] - b[0]);
  const out = [];
  if (!ev.length) return out;
  let i = 0, last = null;
  const end = Math.max(...ev.slice(-20).map((e) => e[1]));
  for (let t = Math.ceil(ev[0][0] / DAY) * DAY + 3 * 36e5; t < end + 12 * 36e5; t += DAY) {
    while (i < ev.length && ev[i][0] <= t) last = ev[i++];
    if (last && t - last[1] < 2 * DAY) out.push({ t, p: last[2] });
  }
  return out;
}

const maxDist = (acts, p) => Math.max(0, ...acts.flatMap((a) => a.line.map((q) => hav(p, q))));
const mid = (l) => [0, 1].map((k) => l.map((p) => p[k]).sort((a, b) => a - b)[l.length >> 1]);

// Folgen von Wegen zwischen zwei Aufenthalten am Ankerpunkt.
function loops(acts, anchor, touch, visits = []) {
  const out = [];
  let cur = [];
  const close = () => { if (cur.length) out.push(cur); cur = []; };
  let v = 0;
  for (const a of acts) {
    const prev = cur[cur.length - 1];
    if (prev) {
      while (v < visits.length && visits[v].t1 <= prev.t1) v++;
      let back = hav(a.a, anchor) < touch;
      for (let j = v; !back && j < visits.length && visits[j].t0 < a.t0; j++) back = hav(visits[j].p, anchor) < touch;
      if (back) close();
    }
    cur.push(a);
    if (hav(a.b, anchor) < touch) close();
  }
  close();
  return out;
}

function findBases(ns) {
  const g = [];
  for (const n of ns) {
    const e = g.find((x) => hav(x.p, n.p) < 15);
    if (e) { e.l.push(n.p); e.ts.push(n.t); e.p = mid(e.l); } else g.push({ p: n.p, l: [n.p], ts: [n.t] });
  }
  return g;
}

// Liefert Abschnitte ("chunks"). own=true heißt eigene Reise, sonst Teil von parent.
export function detectTrips(data, home, namer, { minKm = 50, homeTouch = HOME_TOUCH } = {}) {
  const ns = nights(data), chunks = [];
  let tid = 0;
  for (const acts of loops(data.acts, home, homeTouch, data.visits)) {
    if (maxDist(acts, home) < minKm) continue;
    const id = 't' + tid++, t0 = acts[0].t0, t1 = acts[acts.length - 1].t1;
    // Nach der letzten Fahrt ohne Rückkehr läuft der Aufenthalt weiter.
    const open = hav(acts[acts.length - 1].b, home) > homeTouch;
    const next = data.acts.find((a) => a.t0 > t1)?.t0 ?? Infinity;
    const my = ns.filter((n) => n.t > t0 && n.t < (open ? next : t1) && hav(n.p, home) > 15);
    const groups = findBases(my);
    const base = groups.filter((g) => g.ts.length >= 2).sort((a, b) => a.ts[0] - b.ts[0])
      .find((g) => my.some((n) => n.t > g.ts[0] && n.t < g.ts[g.ts.length - 1] && hav(n.p, g.p) > 40)) ||
      [...groups].sort((a, b) => b.ts.length - a.ts.length)[0];
    const parts = [];
    if (base) {
      const arrive = acts.findIndex((a) => hav(a.b, base.p) < BASE_TOUCH);
      let rest = acts.slice(0, arrive + 1);
      for (const l of loops(acts.slice(arrive + 1), base.p, BASE_TOUCH, data.visits.filter((v) => v.t0 >= (acts[arrive]?.t1 ?? 0)))) {
        const back = hav(l[l.length - 1].b, base.p) < BASE_TOUCH;
        const away = my.filter((n) => n.t > l[0].t0 && n.t < l[l.length - 1].t1 && hav(n.p, base.p) > 40);
        if (back && maxDist(l, base.p) > 15) {
          if (rest.length) parts.push({ acts: rest, kind: 'main' });
          rest = [];
          parts.push({ acts: l, kind: 'side', own: away.length > 0, nights: away });
        } else rest = rest.concat(l);
      }
      if (rest.length) parts.push({ acts: rest, kind: 'main' });
    } else parts.push({ acts, kind: 'main' });
    const far = (l, o) => { let b = l[0].b, m = -1; for (const a of l) for (const q of a.line) { const d = hav(o, q); if (d > m) { m = d; b = q; } } return b; };
    const label = (p) => namer.city(p) || { name: tr('Unterwegs'), p };
    const dest = label(base ? base.p : far(acts, home));
    parts.forEach((p, k) => {
      const d = p.kind === 'main' ? dest : label(p.nights.length ? findBases(p.nights).sort((a, b) => b.ts.length - a.ts.length)[0].p : far(p.acts, base.p));
      chunks.push({ id: id + '.' + k, parent: id, own: p.kind === 'side' && p.own, side: p.kind === 'side', from: label(p.acts[0].a), dest: d, acts: p.acts, base: base?.p || null, nights: p.kind === 'side' ? p.nights.length : my.length });
    });
  }
  return chunks;
}

// edits: {own:{chunkId:bool}, hidden:{tripId:true}, name:{}, color:{}, mode:{}, join:{tripId:tripId}}
export function buildTrips(chunks, edits = {}) {
  const trips = new Map(), order = [];
  for (const c of chunks) {
    const own = edits.own?.[c.id] ?? c.own;
    let id = own ? c.id : c.parent;
    for (let n = 0; edits.join?.[id] && n < 50; n++) id = edits.join[id];
    let t = trips.get(id);
    if (!t) { t = { id, name: c.dest.name, from: c.from, destination: c.dest, parts: [], stops: [], km: 0, modes: {}, t0: Infinity, t1: 0 }; trips.set(id, t); order.push(t); }
    t.parts.push(c);
    if (!t.stops.some((s) => s.name === c.dest.name)) t.stops.push({ ...c.dest, nights: c.nights });
    for (const a of c.acts) {
      t.km += a.km; t.t0 = Math.min(t.t0, a.t0); t.t1 = Math.max(t.t1, a.t1);
      const m = edits.mode?.[id] || a.mode;
      t.modes[m] = (t.modes[m] || 0) + a.km;
    }
  }
  order.forEach((t, i) => {
    t.color = edits.color?.[t.id] || COLORS[i % COLORS.length];
    t.name = edits.name?.[t.id] || t.name;
    t.mode = edits.mode?.[t.id] || null;
    t.hidden = !!edits.hidden?.[t.id];
    t.labels = edits.labels?.[t.id] || null;
    t.places = [...new Map([t.from, t.destination, ...t.stops].filter((p) => p?.p).map((p) => [p.name, p])).values()]
      .map((p) => ({ name: p.name, text: edits.placeName?.[p.name] || p.name, hidden: !!edits.placeHidden?.[p.name] }));
  });
  return order;
}

export function roundSum(v) {
  const f = v.map(Math.floor);
  let r = Math.round(v.reduce((a, b) => a + b, 0)) - f.reduce((a, b) => a + b, 0);
  for (const i of v.map((_, i) => i).sort((a, b) => v[b] - f[b] - (v[a] - f[a]))) if (r-- > 0) f[i]++;
  return f;
}
