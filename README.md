# Travel Timeline

Creates a vertical travel video (9:16, MP4) from Google Maps Timeline exports, right in the browser.
The interface and video are available in German and English and default to the browser language (texts in `src/i18n.js`).
The location file stays on the device; only map tiles are loaded from the internet.

Online: https://hellbz.github.io/timeline-travel-video/

The home page plays a demo with invented trips (`src/demo.js`). "Show demo" opens it in the editor.

## Run locally

```
npm install
npm run dev
```

Then open http://localhost:5173 in a current version of Chrome or Edge.

Tests: `npm test`, production build: `npm run build`

## Maps

- Sentinel-2 cloudless 2016, EOX IT Services GmbH, s2maps.eu, CC BY 4.0
- NASA Blue Marble (GIBS)
- OpenFreeMap, OpenMapTiles, data: OpenStreetMap
- Natural Earth (borders, land, lakes)

Place names: GeoNames (geonames.org), CC BY 4.0
