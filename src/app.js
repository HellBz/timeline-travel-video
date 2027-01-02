import 'maplibre-gl/dist/maplibre-gl.css';
import './style.css';
import { demoTimeline } from './demo.js';
import { dayOf, hav, mergeFiles, parseTimeline, planDays } from './core.js';
import { buildTrips, cityNamer, detectTrips, suggestHome } from './trips.js';
import { FONTS, MAPS, OVERLAY_DEFAULTS, TravelRenderer } from './renderer.js';
import { exportMp4, ExportCancelled } from './exporter.js';
import { clearProject, loadProject, saveProject } from './persist.js';
import { LANGUAGES, collect, language, locale, pickLanguage, setLanguage, tr } from './i18n/index.js';
import { OverlayEditor } from './overlay-edit.js';

const app = document.querySelector('#app');
app.innerHTML = `
  <header><div class="brand-side"><div class="brand"><span class="brand-mark">R</span><b>Travel Timeline</b><small>Your routes. Your film.</small></div><a class="github-link" href="https://github.com/HellBz/timeline-travel-video" target="_blank" rel="noopener" aria-label="GitHub" title="GitHub"><svg viewBox="0 0 16 16" width="17" height="17" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg></a></div>
    <span class="privacy">Everything stays on your device</span>
    <select id="language" aria-label="Language">${Object.entries(LANGUAGES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
    <button class="soft menu-open hidden" id="menu-open" aria-controls="menu" aria-expanded="false">☰ Menu</button></header>
  <main>
    <section id="empty" class="empty">
      <div class="hero">
        <p class="eyebrow">Google Maps Timeline → travel video</p>
        <h1>A year on the move.<br><i>In one film.</i></h1>
        <p>Drop your Timeline files here. The tool detects trips, kilometres and means of transport automatically.</p>
      </div>
      <div class="teaser" id="teaser">
        <div class="phone" id="phone">
          <div id="map"></div><canvas id="canvas" width="1080" height="1920"></canvas>
          <div id="loading">Loading preview …</div>
          <button id="play" aria-label="Play preview">▶</button>
          <button id="edit-overlays" type="button" aria-pressed="false">✎ Move texts</button>

        </div>
        <small>Example with invented trips</small>
        <small id="teaser-attribution"></small>
      </div>
      <div class="start">
        <label class="drop" id="drop">
          <input id="files" type="file" accept=".json,application/json" multiple>
          <span class="upload-icon">↑</span><strong>Choose Timeline files</strong>
          <small>Multiple phones allowed · JSON · stays local</small>
        </label>
        <button class="soft show-demo" id="show-demo">▶ Show demo</button>
        <details><summary>Where do I find the file?</summary><div class="howto">
          <p><b>Android:</b> Phone Settings → Location → Location services → Timeline → Export Timeline data. You get a file named Timeline.json.</p>
          <p><b>iPhone:</b> Google Maps → profile picture → Your Timeline → ⋯ → Location &amp; privacy settings → Export Timeline data. The file is named location-history.json.</p>
          <p><b>To your computer:</b> Transfer it by email, AirDrop, Google Drive or USB cable – then drop it here. The file stays on your device.</p>
        </div></details>
      </div>
    </section>
    <section id="studio" class="studio hidden">
      <div class="menu-backdrop" id="menu-backdrop"></div>
      <aside id="menu">
        <div class="aside-title"><div><span id="file-count"></span><h2>Your travel year</h2></div><button class="ghost" id="add-files">+ File</button><button class="ghost menu-close" id="menu-close" aria-label="Close menu">✕</button></div>
        <div class="section demo-note hidden" id="demo-note">
          <span>You are viewing a demo with invented trips.</span>
          <button class="primary" id="load-own">Load your own Timeline</button>
        </div>
        <div class="section">
          <label>Period</label>
          <div class="row"><select id="year"></select><button class="soft" id="custom-dates">From–to</button></div>
          <div class="dates hidden" id="dates"><input type="date" id="from"><span>to</span><input type="date" id="to"></div>
          <div class="months" id="months"></div>
        </div>
        <div class="section">
          <label for="home">Home town</label>
          <input id="home" list="places" autocomplete="off" placeholder="Enter a city">
          <datalist id="places"></datalist>
          <small class="hint">The tool detects your trips from here.</small>
        </div>
        <div class="section hidden" id="conflict-section">
          <div class="section-head"><label>Conflicts</label><span class="danger-pill" id="conflict-count"></span></div>
          <p class="hint">Two phones show you in different places on the same day. Choose one timeline.</p>
          <button class="soft conflict-all" id="confirm-suggestions">Confirm all suggestions</button>
          <div id="conflicts"></div>
        </div>
        <div class="section">
          <div class="section-head"><label>Trips</label><span class="muted" id="trip-count"></span></div>
          <div id="trips"></div>
        </div>
        <div class="section">
          <label for="title">Title in the video</label>
          <input id="title" maxlength="60" autocomplete="off" placeholder="No title">
          <div class="field"><span>Line above the destination</span><input id="to-label" maxlength="40" autocomplete="off" placeholder="TRIP TO"></div>
          <div class="field"><span>Font</span><select id="font">${Object.entries(FONTS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
          <label class="check"><input type="checkbox" id="font-all"><span>Use this font for all text in the video</span></label>
        </div>
        <div class="section">
          <label>Map style</label>
          <div class="map-grid" id="map-grid"></div>
        </div>
        <div class="section">
          <label>Animation</label>
          <div class="field"><span>Format</span><select id="format"><option value="portrait">Portrait 9:16</option><option value="landscape">Landscape 16:9</option></select></div>
          <div class="field"><span>Marker</span><select id="marker"><option value="point">Dot</option><option value="mode">Means of transport</option><option value="icon">Transport without circle</option></select></div>
          <div class="field"><span>Camera movement</span><select id="camera"><option value="quiet">Calm</option><option value="normal" selected>Normal</option><option value="dynamic">Dynamic</option></select></div>
          <div class="field"><span>Zoom strength</span><input type="range" id="zoom" min="0" max="2" step=".1" value="1"></div>
          <div class="field"><span>Video length</span><select id="duration"><option value="auto">Normal speed</option><option>28</option><option>30</option><option>60</option><option>90</option></select></div>
          <div class="field"><span>Place names</span><select id="labels"><option value="end">Start and destination</option><option value="important">Important stops</option><option value="all">All detected places</option><option value="none">Off</option></select></div>
          <div class="field"><span>Map credit</span><select id="attribution"><option value="end">On the end card</option><option value="description">In the post description</option></select></div>
          <label class="check"><input type="checkbox" id="privacy" checked><span>Obscure home and overnight locations</span></label>
          <label class="check"><input type="checkbox" id="mode-summary" checked><span>Show kilometres by means of transport</span></label>
          <label class="check"><input type="checkbox" id="arrange"><span>Arrange text elements freely</span></label>
          <p class="hint hidden" id="arrange-hint">Drag the dashed boxes in the preview. Arrow keys nudge the selected element, Shift for bigger steps.</p>
        </div>
      </aside>
      <section class="preview-column">
                <div class="stage" id="stage">
<div id="safezone-dock" class="hidden"><div class="dock-group">
            <button type="button" class="sz-btn hidden" id="arrange-undo" title="Undo" aria-label="Undo"><svg viewBox="0 0 24 24"><path d="M12 5V1L4.5 7.5 12 14V9c4 0 7 2.4 8.4 6C19 11 16 5 12 5z"/></svg></button>
            <button type="button" class="sz-btn hidden" id="arrange-redo" title="Redo" aria-label="Redo"><svg viewBox="0 0 24 24"><path d="M12 5V1l7.5 6.5L12 14V9c-4 0-7 2.4-8.4 6C5 11 8 5 12 5z"/></svg></button>
            <button type="button" class="sz-btn" id="arrange-reset" title="Reset positions" aria-label="Reset positions"><svg viewBox="0 0 24 24"><path d="M12 5a7 7 0 11-6.3 4H3.5A9 9 0 1012 3v2zm-7-2v5h5v-2H7.5V3H5z" transform="translate(0 1) scale(.9)"/></svg></button>
          </div>
  <button type="button" aria-pressed="false" class="sz-btn" data-zone="instagram" title="Instagram Reels safe zones"><svg viewBox="0 0 24 24"><path d="M12 2.2c3.2 0 3.6 0 4.8.1 1.2.1 1.8.2 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1 .4 2.2.1 1.2.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 1.2-.2 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1 .4-2.2.4-1.2.1-1.6.1-4.8.1s-3.6 0-4.8-.1c-1.2-.1-1.8-.2-2.2-.4-.6-.2-1-.5-1.4-.9-.4-.4-.7-.8-.9-1.4-.2-.4-.4-1-.4-2.2-.1-1.2-.1-1.6-.1-4.8s0-3.6.1-4.8c.1-1.2.2-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1-.4 2.2-.4 1.2-.1 1.6-.1 4.8-.1M12 0C8.7 0 8.3 0 7.1.1 5.8.2 5 .4 4.4.7c-.6.2-1.1.5-1.6 1-.5.5-.8 1-1 1.6-.3.6-.5 1.4-.6 2.7C0 8.3 0 8.7 0 12s0 3.7.1 5.1c.1 1.3.3 2.1.6 2.7.2.6.5 1.1 1 1.6.5.5 1 .8 1.6 1 .6.3 1.4.5 2.7.6 1.4.1 1.8.1 5.1.1s3.7 0 5.1-.1c1.3-.1 2.1-.3 2.7-.6.6-.2 1.1-.5 1.6-1 .5-.5.8-1 1-1.6.3-.6.5-1.4.6-2.7.1-1.4.1-1.8.1-5.1s0-3.7-.1-5.1c-.1-1.3-.3-2.1-.6-2.7-.2-.6-.5-1.1-1-1.6-.5-.5-1-.8-1.6-1-.6-.3-1.4-.5-2.7-.6C15.7 0 15.3 0 12 0zm0 5.8a6.2 6.2 0 100 12.4 6.2 6.2 0 000-12.4zM12 16a4 4 0 110-8 4 4 0 010 8zm6.4-11.8a1.4 1.4 0 100 2.9 1.4 1.4 0 000-2.9z"/></svg></button>
  <button type="button" aria-pressed="false" class="sz-btn" data-zone="tiktok" title="TikTok safe zones"><svg viewBox="0 0 24 24"><path d="M19.6 6.7a5.1 5.1 0 01-3.5-4.4V1.6h-3.4v13.7a2.9 2.9 0 11-2.9-2.9c.3 0 .6 0 .9.1V8.9a6.3 6.3 0 00-.9-.1 6.4 6.4 0 106.4 6.4V8.6a8.4 8.4 0 004.9 1.5V6.8a5 5 0 01-1.5-.1z"/></svg></button>
  <button type="button" aria-pressed="false" class="sz-btn" data-zone="youtube" title="YouTube Shorts safe zones"><svg viewBox="0 0 24 24"><path d="M23 7.2s-.2-1.6-.9-2.3c-.9-.9-1.9-.9-2.4-1C16.6 3.6 12 3.6 12 3.6s-4.6 0-7.7.3c-.5.1-1.5.1-2.4 1-.7.7-.9 2.3-.9 2.3S.8 9.1.8 11v1.8c0 1.9.2 3.8.2 3.8s.2 1.6.9 2.3c.9.9 2 .9 2.5 1 1.8.2 7.6.3 7.6.3s4.6 0 7.7-.3c.5-.1 1.5-.1 2.4-1 .7-.7.9-2.3.9-2.3s.2-1.9.2-3.8V11c0-1.9-.2-3.8-.2-3.8zM9.7 15.1V8.4l6.2 3.4-6.2 3.3z"/></svg></button>
  <button type="button" aria-pressed="false" class="sz-btn" data-zone="facebook" title="Facebook Reels safe zones"><svg viewBox="0 0 24 24"><path d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.09 10.13 24v-8.44H7.08v-3.49h3.04V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.5c-1.5 0-1.96.93-1.96 1.89v2.26h3.32l-.53 3.49h-2.8V24C19.62 23.1 24 18.1 24 12.07z"/></svg></button>
  <button type="button" aria-pressed="false" class="sz-btn" data-zone="snapchat" title="Snapchat Spotlight safe zones"><svg viewBox="0 0 24 24"><path d="M12.206.793c.99 0 4.347.276 5.93 3.821.529 1.193.403 3.219.299 4.847l-.003.06c-.012.18-.022.345-.03.51.075.045.203.09.401.09.3-.016.659-.12 1.033-.301.165-.088.344-.104.464-.104.182 0 .272.074.331.15.06.075.104.163.104.266 0 .137-.067.297-.226.45-.317.304-.927.627-1.756.884-.401.123-1.004.287-1.48.452-.146.764-.583 2.191 1.674 3.899.656.496 1.85 1.145 3.316 1.377.36.057.669.211.867.412.164.168.262.385.262.616 0 .602-.45 1.156-1.367 1.484-.795.285-1.53.437-2.272.553-.157.371-.29.823-.326 1.198-.045.465-.012.96.074 1.35.029.135-.166.457-.78.457-.36 0-.88-.135-1.555-.3-.809-.196-1.71-.416-2.809-.416-.5 0-1.036.062-1.572.237-.314.104-.956.433-2.06.433-.978 0-1.645-.328-2.016-.433-.596-.194-1.132-.237-1.611-.237-1.09 0-1.981.22-2.72.416-.704.165-1.309.3-1.714.3-.36 0-.555-.136-.615-.223-.09-.131-.119-.518-.03-1.063.09-.545.337-1.155.42-1.423-.75-.116-1.493-.268-2.296-.553-1.008-.36-1.463-.956-1.463-1.5 0-.308.148-.58.374-.762.227-.193.523-.328.84-.375.719-.09 1.705-.185 2.556-.902l.015-.015.71-.577c.57-.463 1.145-1.109 1.145-2.009 0-.971-.764-1.495-1.322-1.747-.456-.207-.868-.328-1.227-.441-.692-.218-1.479-.559-1.794-.862-.138-.134-.211-.281-.211-.431 0-.164.09-.289.208-.364a.646.646 0 01.38-.118c.199 0 .412.052.608.145.39.181.844.303 1.215.316l.163.009c.272.009.491-.105.576-.25l-.002-.028c-.006-.007-.006-.014-.006-.03l-.114-.664-.048-.266c-.237-1.378-.43-3.534.17-4.897.15-.342.86-1.751 2.512-2.578C8.954.984 10.812.793 12.206.793z"/></svg></button>
  <button type="button" aria-pressed="false" class="sz-btn" data-zone="pinterest" title="Pinterest safe zones"><svg viewBox="0 0 24 24"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.08 3.16 9.43 7.63 11.17-.11-.9-.2-2.29.04-3.28.22-.94 1.42-6.02 1.42-6.02s-.36-.73-.36-1.8c0-1.69.98-2.95 2.2-2.95 1.04 0 1.54.78 1.54 1.71 0 1.04-.66 2.6-1.01 4.05-.29 1.21.61 2.2 1.8 2.2 2.16 0 3.82-2.28 3.82-5.57 0-2.91-2.09-4.95-5.09-4.95-3.47 0-5.5 2.6-5.5 5.29 0 1.05.4 2.17.91 2.78.1.12.11.23.08.35l-.33 1.36c-.05.22-.18.27-.4.16-1.51-.7-2.45-2.9-2.45-4.68 0-3.81 2.77-7.31 7.98-7.31 4.19 0 7.45 2.99 7.45 6.98 0 4.17-2.63 7.52-6.28 7.52-1.23 0-2.38-.64-2.77-1.39l-.75 2.87c-.27 1.05-1 2.36-1.5 3.16.95.29 1.95.45 2.99.45 6.63 0 12-5.37 12-12S18.63 0 12 0z"/></svg></button>
  <button type="button" aria-pressed="false" class="sz-btn" data-zone="linkedin" title="LinkedIn safe zones"><svg viewBox="0 0 24 24"><path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.36V9h3.41v1.56h.05c.47-.9 1.63-1.85 3.36-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.72v20.55C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.72C24 .77 23.2 0 22.22 0z"/></svg></button>
</div>
        </div>
        <div class="preview-top"><div><p class="eyebrow">Preview</p><h2 id="summary"></h2></div><span id="length"></span></div>
        <input id="scrub" type="range" min="0" max="1000" value="0">
        <div id="arrange-tools" class="hidden">
            <div class="field"><span>Element</span><select id="el-select"><option value="km">Kilometre counter</option><option value="sub">Info line</option><option value="title">Title</option><option value="tripTo">TRIP TO line</option><option value="endCard">End card</option></select></div>
            <div class="field"><span>Color</span><input type="color" id="el-color"></div>
            <div class="field" id="el-scale-field"><span>Size</span><input type="range" id="el-scale" min="0.5" max="2" step="0.05" value="1"></div>
            <div class="field hidden" id="el-width-field"><span>Width</span><input type="range" id="el-scalew" min="0.6" max="1.4" step="0.02" value="1"></div>
            <div class="field hidden" id="el-height-field"><span>Height</span><input type="range" id="el-scaleh" min="0.6" max="1.6" step="0.02" value="1"></div>
            <div class="field"><span>Safe zones</span><select id="safe-zones"><option value="">Off</option><option value="instagram">Instagram Reels</option><option value="tiktok">TikTok</option><option value="youtube">YouTube Shorts</option><option value="facebook">Facebook Reels</option><option value="snapchat">Snapchat Spotlight</option><option value="pinterest">Pinterest</option><option value="linkedin">LinkedIn</option></select></div>
            <div class="field"><span>Layout presets</span><select id="preset-select"><option value="">—</option></select></div>
            <div class="row preset-actions">
              <button type="button" class="soft" id="preset-save">Save</button>
              <button type="button" class="ghost" id="preset-export">Export</button>
              <button type="button" class="ghost" id="preset-import">Import</button>
              <button type="button" class="ghost" id="preset-delete">Delete</button>
            </div>
            <div class="row hidden" id="preset-save-row">
              <input id="preset-name" maxlength="40" placeholder="Name for this layout">
              <button type="button" class="soft" id="preset-save-confirm">Save</button>
            </div>
            <input type="file" id="preset-file" accept=".json,application/json" hidden>
          </div>

        <div class="export-row">
          <div><b id="export-format">MP4 · 1080 × 1920 · 9:16</b><small id="export-note">No sound, ready for Reels and Stories</small></div>
          <button class="primary" id="download">Create video</button>
        </div>
        <div class="progress hidden" id="progress"><i></i><span>Creating video …</span></div>
        <p class="attribution-note hidden" id="attribution-note"></p>
      </section>
    </section>
  </main>`;

const $ = (s) => document.querySelector(s);

// Versioned layout store: positions survive sessions and project resets,
// presets are named layouts the user saves in the browser.
function cleanPositions(src) {
  const out = {};
  for (const [id, pos] of Object.entries(src || {})) {
    if (!(id in OVERLAY_DEFAULTS)) continue;
    if (typeof pos?.x !== 'number' || typeof pos?.y !== 'number') continue;
    const clean = { x: Math.max(0.02, Math.min(0.98, pos.x)), y: Math.max(0.01, Math.min(0.99, pos.y)) };
    if (typeof pos.scale === 'number') clean.scale = Math.max(0.4, Math.min(2.5, pos.scale));
    if (typeof pos.scaleW === 'number') clean.scaleW = Math.max(0.5, Math.min(1.6, pos.scaleW));
    if (typeof pos.scaleH === 'number') clean.scaleH = Math.max(0.5, Math.min(1.6, pos.scaleH));
    if (typeof pos.color === 'string' && /^#[0-9a-f]{6}$/i.test(pos.color)) clean.color = pos.color;
    out[id] = clean;
  }
  return out;
}

function loadStore() {
  const fallback = { version: 1, current: {}, presets: {} };
  try {
    const data = JSON.parse(localStorage.getItem('ttv-overlays'));
    if (!data || typeof data !== 'object') return fallback;
    const presets = {};
    for (const [name, preset] of Object.entries(data.presets || {})) {
      const overlays = cleanPositions(preset?.overlays);
      if (Object.keys(overlays).length) presets[name] = { version: 1, format: preset.format || 'portrait', overlays };
    }
    return { version: 1, current: cleanPositions(data.current), presets };
  } catch {
    return fallback;
  }
}

const layoutStore = loadStore();
const saveLayoutStore = () => localStorage.setItem('ttv-overlays', JSON.stringify(layoutStore));
// Replaces the layout contents in place: renderer and editor hold this object by reference.
function applyPositions(src) {
  for (const key of Object.keys(layoutStore.current)) delete layoutStore.current[key];
  Object.assign(layoutStore.current, src);
}

// Undo for overlay arrangement: snapshots are taken before each change begins.
const undoStack = [];
const redoStack = [];
function pushUndo() {
  undoStack.push(JSON.stringify(layoutStore.current));
  if (undoStack.length > 30) undoStack.shift();
  redoStack.length = 0;
  updateUndoButtons();
}
function updateUndoButtons() {
  $('#arrange-undo')?.classList.toggle('hidden', !undoStack.length);
  $('#arrange-redo')?.classList.toggle('hidden', !redoStack.length);
}
function undoLayout() {
  const snap = undoStack.pop();
  if (snap === undefined) return;
  redoStack.push(JSON.stringify(layoutStore.current));
  applyPositions(JSON.parse(snap));
  saveLayoutStore();
  updateUndoButtons();
  overlayEditor?.refresh();
}
function redoLayout() {
  const snap = redoStack.pop();
  if (snap === undefined) return;
  undoStack.push(JSON.stringify(layoutStore.current));
  applyPositions(JSON.parse(snap));
  saveLayoutStore();
  updateUndoButtons();
  overlayEditor?.refresh();
}
const state = {
  files: [], plan: new Map(), choice: {}, confirmed: {}, places: [], namer: null,
  home: null, homeRadius: 1.5, homeName: '', chunks: [], edits: { own: {}, hidden: {}, name: {}, color: {}, mode: {}, join: {}, labels: {}, placeName: {}, placeHidden: {} },
  trips: [], title: null, map: 'satellite', playing: false, customDates: false, openPlaces: {}, demo: false,
};

let renderer;
let overlayEditor;
// Set by bind(), picked up when the overlay editor is created later.
let onEditorSelect = null;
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
  state.homeName = home ? (next !== 'de' && home[5]) || home[0] : tr('My home');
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
  const syncArrange = () => {
    const on = $('#arrange').checked;
    $('#arrange-hint').classList.toggle('hidden', !on);
    $('#arrange-tools').classList.toggle('hidden', !on);
    $('#edit-overlays').classList.toggle('active', on);
  $('#edit-overlays').setAttribute('aria-pressed', on);
    $('#safezone-dock').classList.toggle('hidden', !on);
    if (overlayEditor) {
      if (on) overlayEditor.enable();
      else overlayEditor.disable();
    }
  };
  $('#arrange').onchange = () => { setPlaying(false); syncArrange(); };
  $('#edit-overlays').onclick = () => {
    $('#arrange').checked = !$('#arrange').checked;
    setPlaying(false);
    syncArrange();
  };
  $('#arrange-reset').onclick = () => {
    pushUndo();
    applyPositions({});
    $('#preset-select').value = '';
    saveLayoutStore();
    scheduleRender();
  };
  $('#arrange-undo').onclick = undoLayout;
  $('#arrange-redo').onclick = redoLayout;
  // Ctrl+Z undoes arrangement steps while the arrange mode is active.
  document.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || !$('#arrange').checked || /^(input|select|textarea)$/i.test(e.target.tagName)) return;
    const key = e.key.toLowerCase();
    if (key === 'z' && !e.shiftKey) { e.preventDefault(); undoLayout(); }
    if ((key === 'z' && e.shiftKey) || key === 'y') { e.preventDefault(); redoLayout(); }
  });

  // Layout presets: save, apply, delete, export and import named layouts.
  const presetSelect = $('#preset-select');
  const renderPresetSelect = () => {
    const current = presetSelect.value;
    presetSelect.innerHTML = '<option value="">—</option>' + Object.keys(layoutStore.presets).sort()
      .map((name) => `<option value="${esc(name)}"${name === current ? ' selected' : ''}>${esc(name)}</option>`).join('');
  };
  renderPresetSelect();
  presetSelect.onchange = () => {
    const preset = layoutStore.presets[presetSelect.value];
    if (!preset) return;
    applyPositions(preset.overlays);
    saveLayoutStore();
    scheduleRender();
  };
  $('#preset-save').onclick = () => {
    $('#preset-save-row').classList.toggle('hidden');
    $('#preset-name').value = presetSelect.value;
    $('#preset-name').focus();
  };
  const savePreset = () => {
    const name = $('#preset-name').value.trim();
    if (!name || !Object.keys(layoutStore.current).length) return;
    layoutStore.presets[name] = { version: 1, format: $('#format').value, overlays: { ...layoutStore.current } };
    saveLayoutStore();
    renderPresetSelect();
    presetSelect.value = name;
    $('#preset-save-row').classList.add('hidden');
  };
  $('#preset-save-confirm').onclick = savePreset;
  $('#preset-name').onkeydown = (e) => { if (e.key === 'Enter') savePreset(); };
  $('#preset-delete').onclick = () => {
    const name = presetSelect.value;
    if (!name || !layoutStore.presets[name]) return;
    if (!confirm(`${tr('Really delete this preset?')} ${name}`)) return;
    delete layoutStore.presets[name];
    saveLayoutStore();
    renderPresetSelect();
  };
  $('#preset-export').onclick = () => {
    const data = {
      type: 'travel-timeline-layout', version: 1, format: $('#format').value,
      name: presetSelect.value || '', overlays: { ...layoutStore.current },
    };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
    a.download = 'travel-timeline-layout.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };
  $('#preset-import').onclick = () => $('#preset-file').click();
  $('#preset-file').onchange = async () => {
    const file = $('#preset-file').files[0];
    $('#preset-file').value = '';
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const overlays = cleanPositions(data.overlays || data.current || data);
      if (!Object.keys(overlays).length) throw new Error('empty');
      applyPositions(overlays);
      const name = (data.name || file.name.replace(/\.json$/i, '')).trim();
      if (name) {
        layoutStore.presets[name] = { version: 1, format: data.format || 'portrait', overlays: { ...overlays } };
        renderPresetSelect();
        presetSelect.value = name;
      }
      saveLayoutStore();
      scheduleRender();
    } catch {
      alert(tr('This file is not a valid layout preset.'));
    }
  };

  // Per-element colour, size and platform safe-zone controls.
  const EL_DEFAULT_COLORS = { km: '#ffd166', sub: '#ffffff', title: '#ffffff', tripTo: '#ffffff', endCard: '#ffd166' };
  const elSelect = $('#el-select'), elColor = $('#el-color'), elScale = $('#el-scale');
  const elScaleW = $('#el-scalew'), elScaleH = $('#el-scaleh');
  const isCardEl = () => elSelect.value === 'endCard';
  const ensurePos = (id) => {
    if (!layoutStore.current[id]) layoutStore.current[id] = { ...OVERLAY_DEFAULTS[id] };
    return layoutStore.current[id];
  };
  const syncElControls = () => {
    const pos = layoutStore.current[elSelect.value];
    elColor.value = pos?.color || EL_DEFAULT_COLORS[elSelect.value];
    $('#el-scale-field').classList.toggle('hidden', isCardEl());
    $('#el-width-field').classList.toggle('hidden', !isCardEl());
    $('#el-height-field').classList.toggle('hidden', !isCardEl());
    elScale.value = pos?.scale ?? 1;
    elScaleW.value = pos?.scaleW ?? 1;
    elScaleH.value = pos?.scaleH ?? 1;
  };
  const applyElStyle = (key, value) => {
    ensurePos(elSelect.value)[key] = value;
    saveLayoutStore();
    overlayEditor?.refresh();
    syncElControls();
  };
  elSelect.addEventListener('change', () => {
    if (overlayEditor) overlayEditor.selected = elSelect.value;
    syncElControls();
    overlayEditor?.refresh();
  });
  onEditorSelect = (id) => {
    elSelect.value = id;
    syncElControls();
  };
  if (overlayEditor) overlayEditor.onSelect = onEditorSelect;
  elColor.addEventListener('input', () => applyElStyle('color', elColor.value));
  elScale.addEventListener('input', () => applyElStyle('scale', Number(elScale.value)));
  elScaleW.addEventListener('input', () => applyElStyle('scaleW', Number(elScaleW.value)));
  elScaleH.addEventListener('input', () => applyElStyle('scaleH', Number(elScaleH.value)));
  const syncZoneUI = (zone) => {
    $('#safe-zones').value = zone || '';
    for (const btn of document.querySelectorAll('.sz-btn[data-zone]')) {
    const on = btn.dataset.zone === zone;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-pressed', on);
  }
  };
  const setSafeZone = (zone) => {
    syncZoneUI(zone);
    if (overlayEditor) {
      overlayEditor.safeZones = zone || null;
      overlayEditor.refresh();
    }
  };
  $('#safe-zones').addEventListener('change', (e) => setSafeZone(e.target.value || null));
  for (const btn of document.querySelectorAll('.sz-btn[data-zone]')) {
    btn.onclick = () => setSafeZone(btn.classList.contains('active') ? null : btn.dataset.zone);
  }
  syncElControls();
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
  $('#drop strong').textContent = tr('Reading files …');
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
  clearProject();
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
    title: `${tr('My Travel Timeline')} 2026`, home, duration: '30', camera: 1,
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
  state.homeName = city?.name || tr('My home');
  $('#home').value = state.homeName;
  setupPeriod();
  $('#demo-note').classList.toggle('hidden', !state.demo);
  $('#stage').prepend($('#phone'));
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
  $('#file-count').textContent = `${state.files.length} ${tr(state.files.length === 1 ? 'file' : 'files')}`;
  $('#trip-count').textContent = `${state.trips.filter((t) => !t.hidden).length} ${tr('detected')}`;
  await updateRenderer();
  scheduleSave();
}

// Project auto-save: everything needed to restore the session is written to
// IndexedDB, debounced because rebuilds can come in bursts.
let saveTimer = 0;
function scheduleSave() {
  if (state.demo) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const options = {};
    for (const id of ['title', 'to-label', 'font', 'font-all', 'format', 'marker', 'camera', 'zoom', 'duration', 'labels', 'privacy', 'mode-summary', 'year', 'language', 'home']) {
      const el = $('#' + id);
      if (el) options[id] = el.type === 'checkbox' ? el.checked : el.value;
    }
    saveProject({
      version: 1,
      files: state.files,
      edits: state.edits,
      choice: state.choice,
      confirmed: state.confirmed,
      homeName: state.homeName,
      customDates: state.customDates,
      map: state.map,
      options,
    });
  }, 800);
}

function renderMonths(from, to) {
  const y = from.slice(0, 4);
  const months = Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, '0')}`);
  $('#months').innerHTML = months.map((m) => {
    const days = [...state.plan].filter(([d]) => d.startsWith(m));
    const conflict = days.some(([d, x]) => x.conflict && !state.confirmed[d]);
    return `<span class="${days.length ? 'has' : ''} ${conflict ? 'bad' : ''}" title="${days.length ? `${days.length} ${tr('days available')}` : tr('No data')}">${new Date(m + '-02').toLocaleDateString(locale(), { month: 'narrow' })}</span>`;
  }).join('');
}

function renderConflicts(from, to) {
  const conflicts = [...state.plan].filter(([d, p]) => d >= from && d <= to && p.conflict);
  $('#conflict-section').classList.toggle('hidden', !conflicts.length);
  $('#menu-open').classList.toggle('alert', unresolvedConflicts());
  const open = conflicts.filter(([d]) => !state.confirmed[d]).length;
  $('#conflict-count').textContent = open ? `${open} ${tr('open')}` : tr('resolved');
  $('#conflicts').innerHTML = conflicts.map(([d, p]) => `
    <div class="conflict ${state.confirmed[d] ? 'resolved' : ''}">
      <b>${new Date(d + 'T12:00:00').toLocaleDateString(locale(), { weekday: 'short', day: '2-digit', month: '2-digit' })}</b>
      <select data-conflict="${d}">${p.files.map((x) => `<option value="${x.i}"${(state.choice[d] ?? p.pick) === x.i ? ' selected' : ''}>${esc(state.files[x.i].name)} · ${Math.round(x.km)} km</option>`).join('')}</select>
      <button data-confirm="${d}">${state.confirmed[d] ? '✓' : tr('Confirm')}</button>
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
          <select data-mode="${t.id}"><option value="">${tr('Transport: automatic')}</option>${modeOptions(t.mode)}</select>
          ${i ? `<button data-join="${t.id}" data-target="${state.trips[i - 1].id}">${tr('Merge with previous')}</button>` : ''}
        </div>
        <details class="place-names" data-places="${t.id}" ${state.openPlaces[t.id] ? 'open' : ''}><summary>${tr('Place names')}</summary>
          <select data-labels="${t.id}">${labelOptions(t.labels)}</select>
          ${t.places.map((p) => `<div><input type="checkbox" aria-label="${esc(p.name)} ${tr('show')}" data-place-show="${esc(p.name)}" ${p.hidden ? '' : 'checked'}><input aria-label="${tr('Name for')} ${esc(p.name)}" value="${esc(p.text)}" data-place-name="${esc(p.name)}"></div>`).join('')}
        </details>
      </div>
      <label class="switch"><input type="checkbox" data-visible="${t.id}" ${t.hidden ? '' : 'checked'}><i></i></label>
    </article>`).join('');
  const side = state.chunks.filter((c) => c.side);
  if (side.length) $('#trips').insertAdjacentHTML('beforeend', `<details class="side-trips"><summary>${side.length} ${tr('excursions to check')}</summary>${side.map((c) => `
    <label><input type="checkbox" data-own="${c.id}" ${(state.edits.own[c.id] ?? c.own) ? 'checked' : ''}><span>${c.dest.name} · ${Math.round(c.acts.reduce((s, a) => s + a.km, 0))} km ${c.nights ? `· ${c.nights} ${tr(c.nights === 1 ? 'night' : 'nights')}` : `· ${tr('day trip')}`}</span></label>`).join('')}</details>`);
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
  if (state.title === null) $('#title').value = `${tr('My Travel Timeline')} ${period()[0].slice(0, 4)}`;
  renderer.configure(trips, {
    title: state.title ?? $('#title').value, titleFont, textFont,
    home: state.home, marker: $('#marker').value, camera, toLabel: $('#to-label').value.trim(), format: $('#format').value,
    zoom: +$('#zoom').value * camera, duration: $('#duration').value,
    privacy: $('#privacy').checked, modes: $('#mode-summary').checked,
    labels: $('#labels').value, attribution: $('#attribution').value,
    overlays: layoutStore.current,
  });
  if (!overlayEditor) {
    overlayEditor = new OverlayEditor($('#canvas'), renderer, () => layoutStore.current, () => draw((+$('#scrub').value / 1000) * renderer.duration), () => setPlaying(false), saveLayoutStore);
  overlayEditor.beforeChange = pushUndo;
    overlayEditor.onSelect = onEditorSelect;
    if ($('#arrange').checked) overlayEditor.enable();
  }
  const landscape = $('#format').value === 'landscape';
  $('#phone').classList.toggle('landscape', landscape);
  $('#export-format').textContent = landscape ? 'MP4 · 1920 × 1080 · 16:9' : 'MP4 · 1080 × 1920 · 9:16';
  $('#length').textContent = `${Math.round(renderer.duration)} ${tr('seconds')}`;
  $('#summary').textContent = `${trips.length} ${tr(trips.length === 1 ? 'Trip' : 'Trips')} · ${Math.round(trips.reduce((s, t) => s + t.km, 0)).toLocaleString(locale())} km`;
  $('#download').disabled = !trips.length || unresolvedConflicts();
  $('#export-note').textContent = tr(unresolvedConflicts() ? 'Please confirm the red conflicts first'
    : landscape ? 'No sound, ready for YouTube' : 'No sound, ready for Reels and Stories');
  const attr = MAPS[state.map].attribution;
  $('#attribution-note').classList.toggle('hidden', !attr);
  $('#attribution-note').textContent = attr
    ? ($('#attribution').value === 'description' ? `${tr('Copy into your post description:')} ${attr}` : `${tr('Map credit on the end card:')} ${attr}`)
    : tr('This map does not require a credit.');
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
  overlayEditor?.decorate();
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
  const lock = (on) => { for (const el of locked) el.inert = on; };
  let cancel = false;
  const originalLabel = button.textContent;
  // The export button becomes the cancel button while it runs.
  button.textContent = tr('Cancel');
  button.onclick = () => { cancel = true; };
  // Guard against losing a long export to an accidental tab close.
  const guard = (e) => { e.preventDefault(); e.returnValue = ''; };
  window.addEventListener('beforeunload', guard);
  lock(true);
  bar.classList.remove('hidden');
  try {
    clearTimeout(rebuildTimer);
    await updateRenderer();
    const blob = await exportMp4(renderer, 30, (p) => {
      bar.querySelector('i').style.width = `${p * 100}%`;
      bar.setAttribute('aria-valuenow', Math.round(p * 100));
      bar.querySelector('span').textContent = `${tr('Creating video …')} ${Math.round(p * 100)} %`;
    }, () => cancel);
    const name = `${tr('Travel Timeline').replace(' ', '-')}-${period()[0].slice(0, 4)}.mp4`;
    const file = new File([blob], name, { type: 'video/mp4' });
    // On phones the share sheet is the reliable path (Save Video / Files);
    // anchor downloads are unreliable or missing there.
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
      } catch (shareError) {
        if (shareError.name !== 'AbortError') throw shareError;
      }
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    }
  } catch (error) {
    if (!(error instanceof ExportCancelled)) alert(error.message);
  } finally {
    window.removeEventListener('beforeunload', guard);
    button.textContent = originalLabel;
    button.onclick = download;
    lock(false);
    setTimeout(() => bar.classList.add('hidden'), 1500);
  }
}

function unresolvedConflicts() {
  const [from, to] = period();
  return [...state.plan].some(([d, p]) => d >= from && d <= to && p.conflict && !state.confirmed[d]);
}

function modeOptions(selected) {
  const modes = { car: 'Car', motorcycle: 'Motorcycle', bike: 'Bicycle', walk: 'Walking', bus: 'Bus', tram: 'Tram', train: 'Train', ship: 'Ship', plane: 'Plane' };
  return Object.entries(modes).map(([k, v]) => `<option value="${k}"${selected === k ? ' selected' : ''}>${tr(v)}</option>`).join('');
}

function labelOptions(selected) {
  const labels = { '': 'Same as whole video', end: 'Start and destination', important: 'Important stops', all: 'All detected places', none: 'Off' };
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
restoreProject();

// Brings back the auto-saved project after a reload, with all edits and settings.
async function restoreProject() {
  const saved = await loadProject();
  if (!saved?.files?.length) return;
  try {
    Object.assign(state.edits, saved.edits || {});
    state.choice = saved.choice || {};
    state.confirmed = saved.confirmed || {};
    state.customDates = !!saved.customDates;
    state.map = saved.map || state.map;
    await openStudio(saved.files);
    // Apply the saved control values now that the studio exists.
    for (const [id, value] of Object.entries(saved.options || {})) {
      const el = $('#' + id);
      if (!el) continue;
      if (el.type === 'checkbox') el.checked = !!value;
      else el.value = value;
    }
    if (saved.homeName) { state.homeName = saved.homeName; $('#home').value = saved.homeName; }
    $('#dates').classList.toggle('hidden', !state.customDates);
    await rebuild();
  } catch (error) {
    console.warn('Could not restore the saved project:', error);
  }
}
