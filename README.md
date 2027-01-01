# Reise-Timeline

Erstellt aus Google-Maps-Zeitachsen ein vertikales Reisevideo (9:16, MP4) direkt im Browser.
Oberfläche und Video gibt es auf Deutsch und Englisch, Standard ist die Browsersprache (Texte in `src/i18n.js`).
Die Standortdatei bleibt auf dem Gerät, nur Kartenkacheln kommen aus dem Internet.

Online: https://hellbz.github.io/timeline-travel-video/

## Lokal starten

```
npm install
npm run dev
```

Danach http://localhost:5173 in aktuellem Chrome oder Edge öffnen.

Tests: `npm test`, Produktions-Build: `npm run build`

## Karten

- Sentinel-2 cloudless 2016, EOX IT Services GmbH, s2maps.eu, CC BY 4.0
- NASA Blue Marble (GIBS)
- OpenFreeMap, OpenMapTiles, Daten: OpenStreetMap
- Natural Earth (Grenzen, Land, Seen)

Ortsnamen: GeoNames (geonames.org), CC BY 4.0
