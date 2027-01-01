// Invented journeys in the same format as a Google Timeline export, so the demo runs through the regular parser.
const CITY = {
  hamburg: [53.551, 9.993], bremen: [53.076, 8.807], osnabrueck: [52.28, 8.047], amsterdam: [52.374, 4.89],
  luebeck: [53.869, 10.687], fehmarn: [54.5, 11.22], rodby: [54.655, 11.35], copenhagen: [55.676, 12.566],
  lisbon: [38.725, -9.15], hannover: [52.374, 9.738], kassel: [51.317, 9.497], wuerzburg: [49.794, 9.932],
  munich: [48.137, 11.575], salzburg: [47.799, 13.044], linz: [48.306, 14.286], vienna: [48.208, 16.372],
  frankfurt: [50.111, 8.682], paris: [48.857, 2.352], rome: [41.903, 12.496],
  oslo: [59.913, 10.752], barcelona: [41.387, 2.169],
};

// [start, hours, transport, stops along the way]
const LEGS = [
  ['2026-02-13T08:00', 5, 'IN_TRAIN', ['hamburg', 'bremen', 'osnabrueck', 'amsterdam']],
  ['2026-02-16T15:00', 5, 'IN_TRAIN', ['amsterdam', 'osnabrueck', 'bremen', 'hamburg']],
  ['2026-03-06T08:00', 8, 'IN_TRAIN', ['hamburg', 'hannover', 'kassel', 'frankfurt', 'paris']],
  ['2026-03-09T15:00', 8, 'IN_TRAIN', ['paris', 'frankfurt', 'kassel', 'hannover', 'hamburg']],
  ['2026-04-10T10:00', 3, 'FLYING', ['hamburg', 'rome']],
  ['2026-04-16T14:00', 3, 'FLYING', ['rome', 'hamburg']],
  ['2026-05-02T09:00', 3, 'IN_PASSENGER_VEHICLE', ['hamburg', 'luebeck', 'fehmarn']],
  ['2026-05-02T12:15', 1, 'IN_FERRY', ['fehmarn', 'rodby']],
  ['2026-05-02T13:30', 2, 'IN_PASSENGER_VEHICLE', ['rodby', 'copenhagen']],
  ['2026-05-06T10:00', 2, 'IN_PASSENGER_VEHICLE', ['copenhagen', 'rodby']],
  ['2026-05-06T12:15', 1, 'IN_FERRY', ['rodby', 'fehmarn']],
  ['2026-05-06T13:30', 3, 'IN_PASSENGER_VEHICLE', ['fehmarn', 'luebeck', 'hamburg']],
  ['2026-06-12T09:00', 2, 'FLYING', ['hamburg', 'oslo']],
  ['2026-06-17T16:00', 2, 'FLYING', ['oslo', 'hamburg']],
  ['2026-07-10T09:00', 4, 'FLYING', ['hamburg', 'lisbon']],
  ['2026-07-19T14:00', 4, 'FLYING', ['lisbon', 'hamburg']],
  ['2026-09-18T07:00', 8, 'IN_PASSENGER_VEHICLE', ['hamburg', 'hannover', 'kassel', 'wuerzburg', 'munich']],
  ['2026-09-20T09:00', 5, 'IN_PASSENGER_VEHICLE', ['munich', 'salzburg', 'linz', 'vienna']],
  ['2026-09-24T07:00', 11, 'IN_PASSENGER_VEHICLE', ['vienna', 'linz', 'salzburg', 'munich', 'wuerzburg', 'kassel', 'hannover', 'hamburg']],
  ['2026-11-06T10:00', 3, 'FLYING', ['hamburg', 'barcelona']],
  ['2026-11-11T15:00', 3, 'FLYING', ['barcelona', 'hamburg']],
];

const geo = ([lat, lon]) => `geo:${lat.toFixed(5)},${lon.toFixed(5)}`;
const ms = (time) => Date.parse(`${time}:00Z`);
const iso = (time) => new Date(time).toISOString().slice(0, 19);

function route(stops, flying) {
  const line = [CITY[stops[0]]];
  for (let i = 1; i < stops.length; i++) {
    const a = CITY[stops[i - 1]], b = CITY[stops[i]];
    const dLat = b[0] - a[0], dLon = b[1] - a[1];
    for (let k = 1; k <= 24; k++) {
      const f = k / 24;
      const bend = flying
        ? 0.1 * Math.sin(Math.PI * f)
        : Math.sin(Math.PI * f) * (0.035 * Math.sin(f * 7 + a[0]) + 0.012 * Math.sin(f * 19 + a[1]));
      line.push([a[0] + dLat * f - dLon * bend * 0.6, a[1] + dLon * f + dLat * bend * 1.6]);
    }
  }
  return line;
}

export function demoTimeline() {
  const semanticSegments = [];
  const visit = (from, to, city) => semanticSegments.push({
    startTime: iso(from), endTime: iso(to),
    visit: { topCandidate: { semanticType: city === 'hamburg' ? 'HOME' : 'UNKNOWN', placeLocation: geo(CITY[city]) } },
  });
  let since = ms('2026-01-01T00:00');
  for (const [start, hours, type, stops] of LEGS) {
    const t0 = ms(start), t1 = t0 + hours * 36e5;
    visit(since, t0, stops[0]);
    const line = route(stops, type === 'FLYING');
    semanticSegments.push({
      startTime: iso(t0), endTime: iso(t1),
      activity: { start: geo(line[0]), end: geo(line.at(-1)), topCandidate: { type } },
    }, {
      startTime: iso(t0), endTime: iso(t1),
      timelinePath: line.slice(1, -1).map((p, i) => ({ point: geo(p), time: iso(t0 + ((i + 1) / (line.length - 1)) * (t1 - t0)) })),
    });
    since = t1;
  }
  visit(since, ms('2026-12-31T23:00'), 'hamburg');
  return { semanticSegments };
}
