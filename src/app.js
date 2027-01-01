import 'maplibre-gl/dist/maplibre-gl.css';
import './style.css';
import { demoTimeline } from './demo.js';
import { dayOf, hav, mergeFiles, parseTimeline, planDays } from './core.js';
import { buildTrips, cityNamer, detectTrips, suggestHome } from './trips.js';
import { FONTS, MAPS, TravelRenderer } from './renderer.js';
import { exportMp4 } from './exporter.js';
import { LANGUAGES, collect, language, locale, pickLanguage, setLanguage, tr } from './i18n.js';

const app = document.querySelector('#app');
app.innerHTML = `
  <header><div class="brand"><span class="brand-mark">R</span><b>Reise-Timeline</b><small>Deine Wege. Dein Film.</small></div>
    <span class="privacy">Alles bleibt auf diesem Gerät</span>
    <select id="language" aria-label="Sprache">${Object.entries(LANGUAGES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
    <button class="soft menu-open hidden" id="menu-open" aria-controls="menu" aria-expanded="false">☰ Menü</button></header>
  <main>
    <section id="empty" class="empty">
      <div class="hero">
        <p class="eyebrow">Google Maps Timeline → Reisevideo</p>
        <h1>Ein Jahr unterwegs.<br><i>In einem Film.</i></h1>
        <p>Ziehe deine Zeitachsen-Dateien hier hinein. Das Tool erkennt Reisen, Kilometer und Verkehrsmittel automatisch.</p>
      </div>
      <div class="teaser" id="teaser">
        <div class="phone" id="phone">
          <div id="map"></div><canvas id="canvas" width="1080" height="1920"></canvas>
          <div id="loading">Vorschau wird geladen …</div>
          <button id="play" aria-label="Vorschau abspielen">▶</button>
        </div>
        <small>Beispiel mit erfundenen Reisen</small>
        <small id="teaser-attribution"></small>
      </div>
      <div class="start">
        <label class="drop" id="drop">
          <input id="files" type="file" accept=".json,application/json" multiple>
          <span class="upload-icon">↑</span><strong>Zeitachsen-Dateien auswählen</strong>
          <small>Mehrere Handys erlaubt · JSON · bleibt lokal</small>
        </label>
        <button class="soft show-demo" id="show-demo">▶ Demo ansehen</button>
        <details><summary>Wo finde ich die Datei?</summary><div class="howto">
          <p><b>Android:</b> Handy-Einstellungen → Standort → Standortdienste → Zeitachse → Zeitachsendaten exportieren. Du erhältst eine Datei namens Timeline.json.</p>
          <p><b>iPhone:</b> Google Maps → Profilbild → Deine Zeitachse → ⋯ → Standort- &amp; Datenschutzeinstellungen → Zeitachsendaten exportieren. Die Datei heißt location-history.json.</p>
          <p><b>Auf den Computer:</b> Per E-Mail, AirDrop, Google Drive oder USB-Kabel übertragen – dann hier ablegen. Die Datei bleibt auf deinem Gerät.</p>
        </div></details>
      </div>
    </section>
    <section id="studio" class="studio hidden">
      <div class="menu-backdrop" id="menu-backdrop"></div>
      <aside id="menu">
        <div class="aside-title"><div><span id="file-count"></span><h2>Dein Reisejahr</h2></div><button class="ghost" id="add-files">+ Datei</button><button class="ghost menu-close" id="menu-close" aria-label="Menü schließen">✕</button></div>
        <div class="section demo-note hidden" id="demo-note">
          <span>Du siehst eine Demo mit erfundenen Reisen.</span>
          <button class="primary" id="load-own">Eigene Zeitachse laden</button>
        </div>
        <div class="section">
          <label>Zeitraum</label>
          <div class="row"><select id="year"></select><button class="soft" id="custom-dates">Von–Bis</button></div>
          <div class="dates hidden" id="dates"><input type="date" id="from"><span>bis</span><input type="date" id="to"></div>
          <div class="months" id="months"></div>
        </div>
        <div class="section">
          <label for="home">Heimatort</label>
          <input id="home" list="places" autocomplete="off" placeholder="Stadt eingeben">
          <datalist id="places"></datalist>
          <small class="hint">Von hier aus erkennt das Tool deine Reisen.</small>
        </div>
        <div class="section hidden" id="conflict-section">
          <div class="section-head"><label>Kollisionen</label><span class="danger-pill" id="conflict-count"></span></div>
          <p class="hint">Zwei Handys zeigen dich am selben Tag an verschiedenen Orten. Wähle eine Timeline.</p>
          <button class="soft conflict-all" id="confirm-suggestions">Alle Vorschläge bestätigen</button>
          <div id="conflicts"></div>
        </div>
        <div class="section">
          <div class="section-head"><label>Reisen</label><span class="muted" id="trip-count"></span></div>
          <div id="trips"></div>
        </div>
        <div class="section">
          <label for="title">Titel im Video</label>
          <input id="title" maxlength="60" autocomplete="off" placeholder="Ohne Titel">
          <div class="field"><span>Zeile über dem Reiseziel</span><input id="to-label" maxlength="40" autocomplete="off" placeholder="REISE NACH"></div>
          <div class="field"><span>Schriftart</span><select id="font">${Object.entries(FONTS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
          <label class="check"><input type="checkbox" id="font-all"><span>Schriftart für alle Texte im Video</span></label>
        </div>
        <div class="section">
          <label>Kartenstil</label>
          <div class="map-grid" id="map-grid"></div>
        </div>
        <div class="section">
          <label>Animation</label>
          <div class="field"><span>Format</span><select id="format"><option value="portrait">Hochformat 9:16</option><option value="landscape">Querformat 16:9</option></select></div>
          <div class="field"><span>Marker</span><select id="marker"><option value="point">Punkt</option><option value="mode">Verkehrsmittel</option><option value="icon">Verkehrsmittel ohne Kreis</option></select></div>
          <div class="field"><span>Bewegung</span><select id="camera"><option value="quiet">Ruhig</option><option value="normal" selected>Normal</option><option value="dynamic">Dynamisch</option></select></div>
          <div class="field"><span>Zoomstärke</span><input type="range" id="zoom" min="0" max="2" step=".1" value="1"></div>
          <div class="field"><span>Videolänge</span><select id="duration"><option value="auto">Normales Tempo</option><option>28</option><option>30</option><option>60</option><option>90</option></select></div>
          <div class="field"><span>Ortsnamen</span><select id="labels"><option value="end">Start und Ziel</option><option value="important">Wichtige Zwischenorte</option><option value="all">Alle erkannten Orte</option><option value="none">Aus</option></select></div>
          <div class="field"><span>Kartenhinweis</span><select id="attribution"><option value="end">Auf der Schlusskarte</option><option value="description">In der Postbeschreibung</option></select></div>
          <label class="check"><input type="checkbox" id="privacy" checked><span>Wohn- und Übernachtungsorte verschleiern</span></label>
          <label class="check"><input type="checkbox" id="mode-summary" checked><span>Kilometer nach Verkehrsmittel zeigen</span></label>
        </div>
      </aside>
      <section class="preview-column">
        <div class="preview-top"><div><p class="eyebrow">Vorschau</p><h2 id="summary"></h2></div><span id="length"></span></div>
        <input id="scrub" type="range" min="0" max="1000" value="0">
        <div class="export-row">
          <div><b id="export-format">MP4 · 1080 × 1920 · 9:16</b><small id="export-note">Ohne Ton, bereit für Reels und Stories</small></div>
          <button class="primary" id="download">Video erstellen</button>
        </div>
        <div class="progress hidden" id="progress"><i></i><span>Video wird erstellt …</span></div>
        <p class="attribution-note hidden" id="attribution-note"></p>
      </section>
    </section>
  </main>`;

const $ = (s) => document.querySelector(s);
const state = {
  files: [], plan: new Map(), choice: {}, confirmed: {}, places: [], namer: null,
  home: null, homeRadius: 1.5, homeName: '', chunks: [], edits: { own: {}, hidden: {}, name: {}, color: {}, mode: {}, join: {}, labels: {}, placeName: {}, placeHidden: {} },
  trips: [], title: null, map: 'satellite', playing: false, customDates: false, openPlaces: {}, demo: false,
};

let renderer;
let teaser = null;
let rebuildTimer;
let playStart = 0;
let playAt = 0;

const placesReady = fetch('places.json').then((r) => r.json()).then((places) => {
  state.rawPlaces = places;
  localizePlaces();
});

// Entries: [name, latitude, longitude, population, country, English name if different]
function localizePlaces() {
  const english = language() !== 'de';
  state.places = state.rawPlaces.map((p) => (english && p[5] ? [p[5], ...p.slice(1)] : p));
  state.namer = cityNamer(state.places);
  $('#places').innerHTML = state.places.slice(0, 12000).map((p) => `<option value="${esc(p[0])}"></option>`).join('');
}

async function changeLanguage(next) {
  const before = state.trips.flatMap((t) => [t.from, t.destination, ...t.stops]).filter((p) => p?.p);
  setLanguage(next);
  if (!state.rawPlaces) return;
  localizePlaces();
  if (teaser && renderer?.trips) configureTeaser();
  if (!state.files.length) return;
  for (const edits of [state.edits.placeName, state.edits.placeHidden]) {
    for (const { name, p } of before) {
      const renamed = state.namer.city(p)?.name;
      if (renamed && renamed !== name && name in edits) { edits[renamed] = edits[name]; delete edits[name]; }
    }
  }
  const home = state.rawPlaces.find((p) => p[0] === state.homeName || p[5] === state.homeName);
  state.homeName = home ? (next !== 'de' && home[5]) || home[0] : tr('Mein Zuhause');
  $('#home').value = state.homeName;
  await rebuild();
}

function bind() {
  $('#files').addEventListener('change', (e) => loadFiles(e.target.files));
  $('#add-files').onclick = () => $('#files').click();
  $('#load-own').onclick = () => $('#files').click();
  $('#show-demo').onclick = showDemo;
  const drop = $('#drop');
  for (const type of ['dragenter', 'dragover']) drop.addEventListener(type, (e) => { e.preventDefault(); drop.classList.add('drag'); });
  for (const type of ['dragleave', 'drop']) drop.addEventListener(type, (e) => { e.preventDefault(); drop.classList.remove('drag'); });
  drop.addEventListener('drop', (e) => loadFiles(e.dataTransfer.files));
  $('#custom-dates').onclick = () => { state.customDates = !state.customDates; $('#dates').classList.toggle('hidden', !state.customDates); rebuild(); };
  for (const id of ['year', 'from', 'to']) $('#' + id).addEventListener('change', rebuild);
  $('#home').addEventListener('change', chooseHome);
  $('#title').addEventListener('input', () => { state.title = $('#title').value.trim(); });
  for (const id of ['title', 'to-label', 'font', 'font-all', 'format', 'marker', 'camera', 'zoom', 'duration', 'labels', 'attribution', 'privacy', 'mode-summary']) $('#' + id).addEventListener('input', scheduleRender);
  $('#confirm-suggestions').onclick = () => {
    const [from, to] = period();
    for (const [day, plan] of state.plan) if (day >= from && day <= to && plan.conflict) state.confirmed[day] = true;
    rebuild();
  };
  $('#play').onclick = togglePlay;
  $('#scrub').addEventListener('input', () => { setPlaying(false); draw((+$('#scrub').value / 1000) * renderer.duration); });
  $('#download').onclick = download;
  $('#language').onchange = (e) => { localStorage.setItem('language', e.target.value); changeLanguage(e.target.value); };
  $('#menu-open').onclick = () => toggleMenu(true);
  for (const id of ['menu-close', 'menu-backdrop']) $('#' + id).onclick = () => toggleMenu(false);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') toggleMenu(false); });
}

function toggleMenu(open) {
  $('#studio').classList.toggle('menu-visible', open);
  $('#menu-open').setAttribute('aria-expanded', open);
}

async function loadFiles(fileList) {
  const list = [...fileList].filter((f) => /\.json$/i.test(f.name));
  if (!list.length) return;
  $('#drop strong').textContent = tr('Dateien werden gelesen …');
  const results = await Promise.all(list.map(async (file) => {
    try {
      return parseTimeline(JSON.parse(await file.text()), file.name);
    } catch (error) {
      alert(`${file.name}: ${error.message}`);
      return null;
    }
  }));
  const files = results.filter(Boolean);
  if (!files.length) return;
  if (state.demo) resetProject();
  await openStudio(files);
}

async function showDemo() {
  if (state.demo) return;
  state.demo = true;
  await openStudio([parseTimeline(demoTimeline(), 'Demo')]);
  if (state.demo && !state.playing) togglePlay();
}

function resetProject() {
  setPlaying(false);
  Object.assign(state, { demo: false, files: [], choice: {}, confirmed: {}, homeRadius: 1.5, customDates: false, openPlaces: {} });
  for (const key of Object.keys(state.edits)) state.edits[key] = {};
  $('#dates').classList.add('hidden');
  $('#scrub').value = 0;
}

function ensureRenderer() {
  return (renderer ||= new TravelRenderer($('#map'), $('#canvas')));
}

async function startTeaser() {
  const run = teaser = { visible: false, timer: 0 };
  try {
    ensureRenderer();
    await Promise.all([placesReady, renderer.ready, document.fonts.load('50px TravelSerif'), document.fonts.load('50px Inter')]);
    if (teaser !== run) return;
    const map = navigator.connection?.saveData ? 'atlas' : 'satellite';
    await renderer.setProvider(map);
    if (teaser !== run) return;
    $('#teaser-attribution').textContent = MAPS[map].attribution;
    configureTeaser();
  } catch (error) {
    console.warn(error);
    if (teaser === run) $('#teaser').classList.add('hidden');
    return;
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    run.still = true;
    await drawTeaserStill();
    return;
  }
  run.observer = new IntersectionObserver(([entry]) => { run.visible = entry.isIntersecting; });
  run.observer.observe($('#phone'));
  // 25 fps and no drawing while off-screen keep battery use low.
  let t = 0, last = performance.now();
  const step = async () => {
    const now = performance.now(), active = run.visible && !document.hidden;
    if (active) {
      t = (t + Math.min(0.1, (now - last) / 1000)) % renderer.duration;
      await renderer.draw(t);
      hideLoading();
    }
    last = now;
    if (teaser === run) run.timer = setTimeout(step, active ? Math.max(0, 40 - (performance.now() - now)) : 300);
  };
  step();
}

async function drawTeaserStill() {
  const run = teaser, t = renderer.duration * 0.45;
  const idle = new Promise((resolve) => renderer.map.once('idle', resolve));
  await renderer.draw(t);
  await idle;
  if (teaser === run) await renderer.draw(t);
  hideLoading();
}

function configureTeaser() {
  const file = parseTimeline(demoTimeline(), 'Demo');
  const home = suggestHome([file]);
  const data = mergeFiles([file], planDays([file]), {}, '2026-01-01', '2026-12-31');
  renderer.configure(buildTrips(detectTrips(data, home, state.namer)), {
    title: `${tr('Meine Reise-Timeline')} 2026`, home, duration: '30', camera: 1,
  });
  if (teaser.still) drawTeaserStill();
}

function stopTeaser() {
  if (!teaser) return;
  clearTimeout(teaser.timer);
  teaser.observer?.disconnect();
  teaser = null;
}

async function openStudio(files) {
  stopTeaser();
  await placesReady;
  state.files.push(...files);
  state.plan = planDays(state.files);
  state.home = suggestHome(state.files);
  const city = state.namer.city(state.home) || state.namer.town(state.home);
  state.homeName = city?.name || tr('Mein Zuhause');
  $('#home').value = state.homeName;
  setupPeriod();
  $('#demo-note').classList.toggle('hidden', !state.demo);
  $('.preview-top').after($('#phone'));
  $('#empty').classList.add('hidden');
  $('#studio').classList.remove('hidden');
  $('#menu-open').classList.remove('hidden');
  ensureRenderer();
  await renderer.ready;
  await renderer.setProvider(state.map);
  await rebuild();
}

function setupPeriod() {
  const days = [...state.plan.keys()];
  const years = [...new Set(days.map((d) => d.slice(0, 4)))].sort();
  $('#year').innerHTML = years.map((y) => `<option${y === '2026' ? ' selected' : ''}>${y}</option>`).join('');
  $('#from').min = $('#from').value = days[0];
  $('#to').max = $('#to').value = days.at(-1);
}

function period() {
  const y = $('#year').value;
  return state.customDates ? [$('#from').value, $('#to').value] : [`${y}-01-01`, `${y}-12-31`];
}

function chooseHome() {
  const name = $('#home').value.trim().toLowerCase();
  const p = state.places.find((x) => x[0].toLowerCase() === name) || state.places.find((x) => x[0].toLowerCase().startsWith(name));
  if (!p) return;
  const chosen = [p[1], p[2]];
  if (hav(state.home, chosen) >= 30) state.home = chosen;
  state.homeRadius = 15;
  state.homeName = p[0];
  rebuild();
}

async function rebuild() {
  if (!state.files.length) return;
  const [from, to] = period();
  const merged = mergeFiles(state.files, state.plan, state.choice, from, to);
  state.chunks = detectTrips(merged, state.home, state.namer, { homeTouch: state.homeRadius });
  state.trips = buildTrips(state.chunks, state.edits);
  renderMonths(from, to);
  renderConflicts(from, to);
  renderTrips();
  renderMapChoices();
  $('#file-count').textContent = `${state.files.length} ${tr(state.files.length === 1 ? 'Datei' : 'Dateien')}`;
  $('#trip-count').textContent = `${state.trips.filter((t) => !t.hidden).length} ${tr('erkannt')}`;
  await updateRenderer();
}

function renderMonths(from, to) {
  const y = from.slice(0, 4);
  const months = Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, '0')}`);
  $('#months').innerHTML = months.map((m) => {
    const days = [...state.plan].filter(([d]) => d.startsWith(m));
    const conflict = days.some(([d, x]) => x.conflict && !state.confirmed[d]);
    return `<span class="${days.length ? 'has' : ''} ${conflict ? 'bad' : ''}" title="${days.length ? `${days.length} ${tr('Tage vorhanden')}` : tr('Keine Daten')}">${new Date(m + '-02').toLocaleDateString(locale(), { month: 'narrow' })}</span>`;
  }).join('');
}

function renderConflicts(from, to) {
  const conflicts = [...state.plan].filter(([d, p]) => d >= from && d <= to && p.conflict);
  $('#conflict-section').classList.toggle('hidden', !conflicts.length);
  $('#menu-open').classList.toggle('alert', unresolvedConflicts());
  const open = conflicts.filter(([d]) => !state.confirmed[d]).length;
  $('#conflict-count').textContent = open ? `${open} ${tr('offen')}` : tr('gelöst');
  $('#conflicts').innerHTML = conflicts.map(([d, p]) => `
    <div class="conflict ${state.confirmed[d] ? 'resolved' : ''}">
      <b>${new Date(d + 'T12:00:00').toLocaleDateString(locale(), { weekday: 'short', day: '2-digit', month: '2-digit' })}</b>
      <select data-conflict="${d}">${p.files.map((x) => `<option value="${x.i}"${(state.choice[d] ?? p.pick) === x.i ? ' selected' : ''}>${esc(state.files[x.i].name)} · ${Math.round(x.km)} km</option>`).join('')}</select>
      <button data-confirm="${d}">${state.confirmed[d] ? '✓' : tr('Bestätigen')}</button>
    </div>`).join('');
  document.querySelectorAll('[data-conflict]').forEach((el) => el.onchange = () => { state.choice[el.dataset.conflict] = +el.value; state.confirmed[el.dataset.conflict] = false; rebuild(); });
  document.querySelectorAll('[data-confirm]').forEach((el) => el.onclick = () => { state.confirmed[el.dataset.confirm] = true; rebuild(); });
}

function renderTrips() {
  $('#trips').innerHTML = state.trips.map((t, i) => `
    <article class="trip ${t.hidden ? 'off' : ''}" data-trip="${t.id}">
      <input class="color" type="color" value="${t.color}" data-color="${t.id}">
      <div class="trip-main"><input class="trip-name" value="${esc(t.name)}" data-name="${t.id}">
        <small>${dateRange(t)} · ${Math.round(t.km).toLocaleString(locale())} km</small>
        <div class="trip-actions">
          <select data-mode="${t.id}"><option value="">${tr('Verkehrsmittel automatisch')}</option>${modeOptions(t.mode)}</select>
          ${i ? `<button data-join="${t.id}" data-target="${state.trips[i - 1].id}">${tr('Mit vorheriger verbinden')}</button>` : ''}
        </div>
        <details class="place-names" data-places="${t.id}" ${state.openPlaces[t.id] ? 'open' : ''}><summary>${tr('Ortsnamen')}</summary>
          <select data-labels="${t.id}">${labelOptions(t.labels)}</select>
          ${t.places.map((p) => `<div><input type="checkbox" aria-label="${esc(p.name)} ${tr('anzeigen')}" data-place-show="${esc(p.name)}" ${p.hidden ? '' : 'checked'}><input aria-label="${tr('Name für')} ${esc(p.name)}" value="${esc(p.text)}" data-place-name="${esc(p.name)}"></div>`).join('')}
        </details>
      </div>
      <label class="switch"><input type="checkbox" data-visible="${t.id}" ${t.hidden ? '' : 'checked'}><i></i></label>
    </article>`).join('');
  const side = state.chunks.filter((c) => c.side);
  if (side.length) $('#trips').insertAdjacentHTML('beforeend', `<details class="side-trips"><summary>${side.length} ${tr('Ausflüge prüfen')}</summary>${side.map((c) => `
    <label><input type="checkbox" data-own="${c.id}" ${(state.edits.own[c.id] ?? c.own) ? 'checked' : ''}><span>${c.dest.name} · ${Math.round(c.acts.reduce((s, a) => s + a.km, 0))} km ${c.nights ? `· ${c.nights} ${tr(c.nights === 1 ? 'Nacht' : 'Nächte')}` : `· ${tr('Tagesausflug')}`}</span></label>`).join('')}</details>`);
  document.querySelectorAll('[data-name]').forEach((e) => e.onchange = () => { state.edits.name[e.dataset.name] = e.value; rebuild(); });
  document.querySelectorAll('[data-color]').forEach((e) => e.oninput = () => { state.edits.color[e.dataset.color] = e.value; scheduleRender(); });
  document.querySelectorAll('[data-visible]').forEach((e) => e.onchange = () => { state.edits.hidden[e.dataset.visible] = !e.checked; rebuild(); });
  document.querySelectorAll('[data-mode]').forEach((e) => e.onchange = () => { state.edits.mode[e.dataset.mode] = e.value; rebuild(); });
  document.querySelectorAll('[data-own]').forEach((e) => e.onchange = () => { state.edits.own[e.dataset.own] = e.checked; rebuild(); });
  document.querySelectorAll('[data-places]').forEach((e) => e.ontoggle = () => { state.openPlaces[e.dataset.places] = e.open; });
  document.querySelectorAll('[data-labels]').forEach((e) => e.onchange = () => { state.edits.labels[e.dataset.labels] = e.value; rebuild(); });
  document.querySelectorAll('[data-place-show]').forEach((e) => e.onchange = () => { state.edits.placeHidden[e.dataset.placeShow] = !e.checked; rebuild(); });
  document.querySelectorAll('[data-place-name]').forEach((e) => e.onchange = () => { state.edits.placeName[e.dataset.placeName] = e.value.trim(); rebuild(); });
  document.querySelectorAll('[data-join]').forEach((e) => e.onclick = () => { state.edits.join[e.dataset.join] = e.dataset.target; rebuild(); });
}

function renderMapChoices() {
  $('#map-grid').innerHTML = Object.entries(MAPS).map(([key, m]) => `<button data-map="${key}" class="${key === state.map ? 'selected' : ''}"><i class="${key}"></i><span><b>${tr(m.label)}</b><small>${tr(m.note)}</small></span></button>`).join('');
  document.querySelectorAll('[data-map]').forEach((el) => el.onclick = async () => { state.map = el.dataset.map; await renderer.setProvider(state.map); renderMapChoices(); scheduleRender(); });
}

async function updateRenderer() {
  state.trips = buildTrips(state.chunks, state.edits);
  const trips = state.trips.filter((t) => !t.hidden);
  const camera = { quiet: 0, normal: 1, dynamic: 1.8 }[$('#camera').value];
  const titleFont = $('#font').value;
  const textFont = $('#font-all').checked ? titleFont : 'Inter';
  await Promise.all([titleFont, textFont].map((f) => document.fonts.load(`50px ${f}`)));
  if (state.title === null) $('#title').value = `${tr('Meine Reise-Timeline')} ${period()[0].slice(0, 4)}`;
  renderer.configure(trips, {
    title: state.title ?? $('#title').value, titleFont, textFont,
    home: state.home, marker: $('#marker').value, camera, toLabel: $('#to-label').value.trim(), format: $('#format').value,
    zoom: +$('#zoom').value * camera, duration: $('#duration').value,
    privacy: $('#privacy').checked, modes: $('#mode-summary').checked,
    labels: $('#labels').value, attribution: $('#attribution').value,
  });
  const landscape = $('#format').value === 'landscape';
  $('#phone').classList.toggle('landscape', landscape);
  $('#export-format').textContent = landscape ? 'MP4 · 1920 × 1080 · 16:9' : 'MP4 · 1080 × 1920 · 9:16';
  $('#length').textContent = `${Math.round(renderer.duration)} ${tr('Sekunden')}`;
  $('#summary').textContent = `${trips.length} ${tr(trips.length === 1 ? 'Reise' : 'Reisen')} · ${Math.round(trips.reduce((s, t) => s + t.km, 0)).toLocaleString(locale())} km`;
  $('#download').disabled = !trips.length || unresolvedConflicts();
  $('#export-note').textContent = tr(unresolvedConflicts() ? 'Bitte zuerst die roten Kollisionen bestätigen'
    : landscape ? 'Ohne Ton, bereit für YouTube' : 'Ohne Ton, bereit für Reels und Stories');
  const attr = MAPS[state.map].attribution;
  $('#attribution-note').classList.toggle('hidden', !attr);
  $('#attribution-note').textContent = attr
    ? ($('#attribution').value === 'description' ? `${tr('Für die Postbeschreibung kopieren:')} ${attr}` : `${tr('Kartenhinweis auf der Schlusskarte:')} ${attr}`)
    : tr('Diese Karte braucht keinen verpflichtenden Kartenhinweis.');
  await draw((+$('#scrub').value / 1000) * renderer.duration);
}

function scheduleRender() {
  clearTimeout(rebuildTimer);
  rebuildTimer = setTimeout(updateRenderer, 100);
}

async function draw(t) {
  if (!renderer) return;
  if (!renderer.trips?.length) {
    renderer.clear();
    return;
  }
  await renderer.draw(t);
  hideLoading();
  $('#scrub').value = (t / renderer.duration) * 1000;
}

function setPlaying(playing) {
  state.playing = playing;
  $('#play').textContent = playing ? 'Ⅱ' : '▶';
  $('#play').classList.toggle('playing', playing);
}

function togglePlay() {
  if (!renderer?.trips?.length) return;
  setPlaying(!state.playing);
  if (!state.playing) return;
  playAt = (+$('#scrub').value / 1000) * renderer.duration;
  playStart = performance.now();
  tick();
}

async function tick() {
  if (!state.playing) return;
  const t = playAt + (performance.now() - playStart) / 1000;
  if (t >= renderer.duration) { setPlaying(false); await draw(0); return; }
  await draw(t);
  requestAnimationFrame(tick);
}

async function download() {
  if (unresolvedConflicts()) return;
  setPlaying(false);
  const button = $('#download'), bar = $('#progress');
  // Every control can change the trips the exporter is drawing, so lock all but the progress bar.
  const locked = [];
  for (let el = bar; el !== document.body; el = el.parentElement) {
    locked.push(...[...el.parentElement.children].filter((other) => other !== el));
  }
  const lock = (on) => { button.disabled = on; for (const el of locked) el.inert = on; };
  lock(true);
  bar.classList.remove('hidden');
  try {
    clearTimeout(rebuildTimer);
    await updateRenderer();
    const blob = await exportMp4(renderer, 30, (p) => {
      bar.querySelector('i').style.width = `${p * 100}%`;
      bar.querySelector('span').textContent = `${tr('Video wird erstellt …')} ${Math.round(p * 100)} %`;
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${tr('Reise-Timeline').replace(' ', '-')}-${period()[0].slice(0, 4)}.mp4`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  } catch (error) {
    alert(error.message);
  } finally {
    lock(false);
    setTimeout(() => bar.classList.add('hidden'), 1500);
  }
}

function unresolvedConflicts() {
  const [from, to] = period();
  return [...state.plan].some(([d, p]) => d >= from && d <= to && p.conflict && !state.confirmed[d]);
}

function modeOptions(selected) {
  const modes = { car: 'Auto', motorcycle: 'Motorrad', bike: 'Fahrrad', walk: 'Zu Fuß', bus: 'Bus', tram: 'Straßenbahn', train: 'Bahn', ship: 'Schiff', plane: 'Flugzeug' };
  return Object.entries(modes).map(([k, v]) => `<option value="${k}"${selected === k ? ' selected' : ''}>${tr(v)}</option>`).join('');
}

function labelOptions(selected) {
  const labels = { '': 'Wie im ganzen Video', end: 'Start und Ziel', important: 'Wichtige Zwischenorte', all: 'Alle erkannten Orte', none: 'Aus' };
  return Object.entries(labels).map(([k, v]) => `<option value="${k}"${(selected || '') === k ? ' selected' : ''}>${tr(v)}</option>`).join('');
}

function dateRange(t) {
  const o = { day: 'numeric', month: 'short' };
  return `${new Date(t.t0).toLocaleDateString(locale(), o)}–${new Date(t.t1).toLocaleDateString(locale(), o)}`;
}

function hideLoading() {
  $('#loading')?.classList.add('hidden');
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[x]);
}

collect(app);
$('#language').value = pickLanguage(localStorage.getItem('language'), navigator.languages);
setLanguage($('#language').value);
bind();
startTeaser();
