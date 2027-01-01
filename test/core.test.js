import test from 'node:test';
import assert from 'node:assert/strict';
import { dayOf, mergeFiles, parseTimeline, planDays } from '../src/core.js';
import { pickLanguage } from '../src/i18n.js';
import { buildTrips, cityNamer, detectTrips, roundSum } from '../src/trips.js';

const at = (s) => Date.parse(s + 'Z');
const home = [49.01, 8.4], dresden = [51.05, 13.74], prague = [50.08, 14.42];
const act = (start, end, a, b, km, mode = 'car') => ({ t0: at(start), t1: at(end), a, b, km, mode, line: [a, b] });
const visit = (start, end, p) => ({ t0: at(start), t1: at(end), p, level: 0 });

test('parst die aktuelle Android-Zeitachse', () => {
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

test('wählt pro Tag eine Timeline und markiert Ortskonflikte', () => {
  const a = { name: 'A', acts: [], visits: [], days: new Map([['2026-03-01', { km: 30, pos: [[49, 8]] }]]) };
  const b = { name: 'B', acts: [], visits: [], days: new Map([['2026-03-01', { km: 80, pos: [[52, 13]] }]]) };
  const plan = planDays([a, b]);
  assert.equal(plan.get('2026-03-01').conflict, true);
  assert.equal(plan.get('2026-03-01').pick, 1);
  assert.deepEqual(mergeFiles([a, b], plan).acts, []);
});

test('trennt einen Ausflug mit Übernachtung von einer Zwischenbasis', () => {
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

test('nimmt die Browsersprache und sonst Englisch', () => {
  assert.equal(pickLanguage(null, ['de-AT', 'en']), 'de');
  assert.equal(pickLanguage(null, ['fr-FR', 'de']), 'de');
  assert.equal(pickLanguage(null, ['fr-FR']), 'en');
  assert.equal(pickLanguage('de', ['en-US']), 'de');
});
