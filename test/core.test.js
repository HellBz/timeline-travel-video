import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { merc, planCamera, routePoint, tripProgress } from '../src/camera.js';
import { dayOf, hav, mergeFiles, parseTimeline, planDays } from '../src/core.js';
import { demoTimeline } from '../src/demo.js';
import { pickLanguage } from '../src/i18n/index.js';
import { buildTrips, cityNamer, detectTrips, roundSum, suggestHome } from '../src/trips.js';

const at = (s) => Date.parse(s + 'Z');
const home = [49.01, 8.4], dresden = [51.05, 13.74], prague = [50.08, 14.42];
const act = (start, end, a, b, km, mode = 'car') => ({ t0: at(start), t1: at(end), a, b, km, mode, line: [a, b] });
const visit = (start, end, p) => ({ t0: at(start), t1: at(end), p, level: 0 });

test('parses the current Android timeline', () => {
  const data = parseTimeline({ semanticSegments: [
    { startTime: '2026-01-01T10:00:00+01:00', endTime: '2026-01-01T11:00:00+01:00', activity: {
      start: { latLng: '49.01°, 8.40°' }, end: { latLng: '50.11°, 8.68°' },
      distanceMeters: '140000', topCandidate: { type: 'IN_PASSENGER_VEHICLE' },
    } },
    { startTime: '2026-01-01T11:00:00+01:00', endTime: '2026-01-01T22:00:00+01:00', visit: {
      topCandidate: { placeLocation: { latLng: '50.11°, 8.68°' } },
    } },
  ] }, 'Handy');
  assert.equal(data.acts.length, 1);
  assert.equal(data.acts[0].mode, 'car');
  assert.equal(data.acts[0].km, 140);
  assert.equal(dayOf(data.acts[0].t0), '2026-01-01');
});

test('picks one timeline per day and flags location conflicts', () => {
  const a = { name: 'A', acts: [], visits: [], days: new Map([['2026-03-01', { km: 30, pos: [[49, 8]] }]]) };
  const b = { name: 'B', acts: [], visits: [], days: new Map([['2026-03-01', { km: 80, pos: [[52, 13]] }]]) };
  const plan = planDays([a, b]);
  assert.equal(plan.get('2026-03-01').conflict, true);
  assert.equal(plan.get('2026-03-01').pick, 1);
  assert.deepEqual(mergeFiles([a, b], plan).acts, []);
});

test('separates an overnight excursion from an intermediate base', () => {
  const acts = [
    act('2026-12-20T08:00:00', '2026-12-20T14:00:00', home, dresden, 550),
    act('2026-12-27T08:00:00', '2026-12-27T10:00:00', dresden, prague, 150),
    act('2026-12-29T15:00:00', '2026-12-29T17:00:00', prague, dresden, 150),
  ];
  const visits = [
    visit('2026-12-20T14:00:00', '2026-12-27T08:00:00', dresden),
    visit('2026-12-27T10:00:00', '2026-12-29T15:00:00', prague),
    visit('2026-12-29T17:00:00', '2026-12-31T09:00:00', dresden),
  ];
  const namer = cityNamer([['Karlsruhe', ...home, 300000, 'DE'], ['Dresden', ...dresden, 500000, 'DE'], ['Prag', ...prague, 1000000, 'CZ']]);
  const chunks = detectTrips({ acts, visits }, home, namer);
  assert.equal(chunks.filter((c) => c.own).length, 1);
  assert.equal(chunks.find((c) => c.own).dest.name, 'Prag');
  const trips = buildTrips(chunks);
  assert.deepEqual(trips.map((t) => t.name), ['Dresden', 'Prag']);
  assert.deepEqual(roundSum(trips.map((t) => t.km)), [550, 300]);
});

test('uses the browser language and falls back to English', () => {
  assert.equal(pickLanguage(null, ['de-AT', 'en']), 'de');
  assert.equal(pickLanguage(null, ['it-IT', 'de']), 'de');
  assert.equal(pickLanguage(null, ['it-IT']), 'en');
  assert.equal(pickLanguage(null, ['fr-FR']), 'fr');
  assert.equal(pickLanguage(null, ['es-MX']), 'es');
  assert.equal(pickLanguage('de', ['en-US']), 'de');
});

test('demo data yields eight separate trips through the regular pipeline', () => {
  const file = parseTimeline(demoTimeline(), 'Demo');
  const plan = planDays([file]);
  const places = JSON.parse(readFileSync(new URL('../public/places.json', import.meta.url)));
  const start = suggestHome([file]);
  const trips = buildTrips(detectTrips(mergeFiles([file], plan), start, cityNamer(places)));
  assert.deepEqual(start.map((x) => Math.round(x)), [54, 10]);
  assert.deepEqual(trips.map((t) => t.destination.name), ['Amsterdam', 'Paris', 'Rom', 'Kopenhagen', 'Oslo', 'Lissabon', 'Wien', 'Barcelona']);
  assert.ok([...plan.values()].every((p) => !p.conflict));
});

test('keeps the marker on screen until a trip ends, even if the next one starts far away', () => {
  const lisbon = [38.72, -9.14], evora = [38.57, -7.91], berlin = [52.52, 13.4], munich = [48.14, 11.58];
  const leg = (a, b) => ({ line: [a, b], lengths: [0, hav(a, b)], geo: hav(a, b), km: hav(a, b) });
  for (const seconds of [1, 3, 8]) {
    let at = 1.2;
    const slots = [[berlin, lisbon], [lisbon, evora], [berlin, munich]].map(([a, b]) => {
      const lines = [leg(a, b), leg(b, a)];
      return { start: at, end: (at += seconds), lead: Math.min(1.1, seconds * 0.28), km: 2 * lines[0].km, lines };
    });
    for (const strength of [0, 1, 3.6]) {
      const camera = planCamera(slots, { duration: at + 3.2, endSeconds: 3.2, strength });
      for (const slot of slots) for (let t = slot.start + slot.lead; t < slot.end; t += 1 / 30) {
        const { center, zoom } = camera(t), size = 512 * 2 ** zoom;
        const c = merc(center), p = merc(routePoint(slot.lines, slot.km * tripProgress(slot, t)));
        const x = 540 + (p[0] - c[0]) * size, y = 960 + (p[1] - c[1]) * size;
        assert.ok(x > 60 && x < 1020 && y > 340 && y < 1680, `marker at ${x}, ${y} (t=${t}, seconds=${seconds}, strength=${strength})`);
      }
    }
  }
});

test('keeps the marker on screen and zooms calmly', () => {
  const data = parseTimeline(demoTimeline(), 'Demo');
  const trips = buildTrips(detectTrips(data, suggestHome([data]), { city: (p) => ({ name: String(p), p }) }));
  let at = 1.2;
  const slots = trips.map((trip) => {
    const lines = trip.parts.flatMap((part) => part.acts).map((act) => {
      const lengths = [0];
      for (let i = 1; i < act.line.length; i++) lengths.push(lengths.at(-1) + hav(act.line[i - 1], act.line[i]));
      return { line: act.line, lengths, geo: lengths.at(-1), km: act.km };
    });
    return { start: at, end: (at += 3.6), lead: 1, km: trip.km, lines };
  });
  for (const strength of [0, 1, 3.6]) {
    const camera = planCamera(slots, { duration: at + 3.2, endSeconds: 3.2, strength });
    for (const slot of slots) for (let t = slot.start + slot.lead; t <= slot.end; t += 1 / 30) {
      const { center, zoom } = camera(t), size = 512 * 2 ** zoom;
      const c = merc(center), p = merc(routePoint(slot.lines, slot.km * tripProgress(slot, t)));
      const x = 540 + (p[0] - c[0]) * size, y = 960 + (p[1] - c[1]) * size;
      assert.ok(x > 60 && x < 1020 && y > 340 && y < 1680, `marker at ${x}, ${y} (t=${t}, strength=${strength})`);
      assert.ok(Math.abs(camera(t + 1 / 30).zoom - zoom) < 0.15, `zoom jumps at ${t}`);
    }
  }
});
