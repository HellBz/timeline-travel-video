import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dayOf, mergeFiles, parseTimeline, planDays } from '../src/core.js';
import { demoTimeline } from '../src/demo.js';
import { pickLanguage } from '../src/i18n.js';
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
  assert.equal(pickLanguage(null, ['fr-FR', 'de']), 'de');
  assert.equal(pickLanguage(null, ['fr-FR']), 'en');
  assert.equal(pickLanguage('de', ['en-US']), 'de');
});

test('demo data yields four separate trips through the regular pipeline', () => {
  const file = parseTimeline(demoTimeline(), 'Demo');
  const plan = planDays([file]);
  const places = JSON.parse(readFileSync(new URL('../public/places.json', import.meta.url)));
  const start = suggestHome([file]);
  const trips = buildTrips(detectTrips(mergeFiles([file], plan), start, cityNamer(places)));
  assert.deepEqual(start.map((x) => Math.round(x)), [54, 10]);
  assert.deepEqual(trips.map((t) => t.destination.name), ['Amsterdam', 'Kopenhagen', 'Lissabon', 'Wien']);
  assert.ok([...plan.values()].every((p) => !p.conflict));
});
