// German texts are the keys. To add a language, add a block here.
const TEXTS = {
  en: {
    locale: 'en-GB',
    'Reise-Timeline': 'Travel Timeline',
    'Deine Wege. Dein Film.': 'Your routes. Your film.',
    'Alles bleibt auf diesem Gerät': 'Everything stays on this device',
    '☰ Menü': '☰ Menu',
    'Sprache': 'Language',
    'Google Maps Timeline → Reisevideo': 'Google Maps Timeline → travel video',
    'Ein Jahr unterwegs.': 'A year on the move.',
    'In einem Film.': 'In one film.',
    'Ziehe deine Zeitachsen-Dateien hier hinein. Das Tool erkennt Reisen, Kilometer und Verkehrsmittel automatisch.': 'Drop your Timeline files here. The tool detects trips, kilometres and means of transport automatically.',
    'Zeitachsen-Dateien auswählen': 'Choose Timeline files',
    '▶ Demo ansehen': '▶ Show demo',
    'Beispiel mit erfundenen Reisen': 'Example with invented trips',
    'Du siehst eine Demo mit erfundenen Reisen.': 'You are viewing a demo with invented trips.',
    'Eigene Zeitachse laden': 'Load your own Timeline',
    'Dateien werden gelesen …': 'Reading files …',
    'Mehrere Handys erlaubt · JSON · bleibt lokal': 'Multiple phones allowed · JSON · stays local',
    'Wo finde ich die Datei?': 'Where do I find the file?',
    'Auf den Computer:': 'To your computer:',
    'Handy-Einstellungen → Standort → Standortdienste → Zeitachse → Zeitachsendaten exportieren. Du erhältst eine Datei namens Timeline.json.': 'Phone Settings → Location → Location services → Timeline → Export Timeline data. You get a file named Timeline.json.',
    'Google Maps → Profilbild → Deine Zeitachse → ⋯ → Standort- & Datenschutzeinstellungen → Zeitachsendaten exportieren. Die Datei heißt location-history.json.': 'Google Maps → profile picture → Your Timeline → ⋯ → Location & privacy settings → Export Timeline data. The file is named location-history.json.',
    'Per E-Mail, AirDrop, Google Drive oder USB-Kabel übertragen – dann hier ablegen. Die Datei bleibt auf deinem Gerät.': 'Transfer it by email, AirDrop, Google Drive or USB cable – then drop it here. The file stays on your device.',
    'Dein Reisejahr': 'Your travel year',
    '+ Datei': '+ File',
    'Menü schließen': 'Close menu',
    'Zeitraum': 'Period',
    'Von–Bis': 'From–to',
    'bis': 'to',
    'Heimatort': 'Home town',
    'Stadt eingeben': 'Enter a city',
    'Von hier aus erkennt das Tool deine Reisen.': 'The tool detects your trips from here.',
    'Kollisionen': 'Conflicts',
    'Zwei Handys zeigen dich am selben Tag an verschiedenen Orten. Wähle eine Timeline.': 'Two phones show you in different places on the same day. Choose one timeline.',
    'Alle Vorschläge bestätigen': 'Confirm all suggestions',
    'Reisen': 'Trips',
    'Reise': 'Trip',
    'Titel im Video': 'Title in the video',
    'Ohne Titel': 'No title',
    'Schriftart': 'Font',
    'Schriftart für alle Texte im Video': 'Use this font for all text in the video',
    'Klassisch (Serif)': 'Classic (Serif)',
    'Modern (Inter)': 'Modern (Inter)',
    'Rund & fett (Poppins)': 'Round & bold (Poppins)',
    'Plakat (Bebas Neue)': 'Poster (Bebas Neue)',
    'Handschrift (Pacifico)': 'Handwriting (Pacifico)',
    'Kartenstil': 'Map style',
    'Satellit': 'Satellite',
    'gemeinfrei': 'public domain',
    'lokal & gemeinfrei': 'local & public domain',
    'Straßen hell': 'Streets light',
    'Straßen dunkel': 'Streets dark',
    'Animation': 'Animation',
    'Format': 'Format',
    'Hochformat 9:16': 'Portrait 9:16',
    'Querformat 16:9': 'Landscape 16:9',
    'Zeile über dem Reiseziel': 'Line above the destination',
    'Verkehrsmittel ohne Kreis': 'Transport without circle',
    'Ohne Ton, bereit für YouTube': 'No sound, ready for YouTube',
    'Marker': 'Marker',
    'Punkt': 'Dot',
    'Verkehrsmittel': 'Means of transport',
    'Bewegung': 'Camera movement',
    'Ruhig': 'Calm',
    'Normal': 'Normal',
    'Dynamisch': 'Dynamic',
    'Zoomstärke': 'Zoom strength',
    'Videolänge': 'Video length',
    'Normales Tempo': 'Normal speed',
    'Ortsnamen': 'Place names',
    'Start und Ziel': 'Start and destination',
    'Wichtige Zwischenorte': 'Important stops',
    'Alle erkannten Orte': 'All detected places',
    'Aus': 'Off',
    'Wie im ganzen Video': 'Same as whole video',
    'Kartenhinweis': 'Map credit',
    'Auf der Schlusskarte': 'On the end card',
    'In der Postbeschreibung': 'In the post description',
    'Wohn- und Übernachtungsorte verschleiern': 'Obscure home and overnight locations',
    'Kilometer nach Verkehrsmittel zeigen': 'Show kilometres by means of transport',
    'Vorschau': 'Preview',
    'Vorschau wird geladen …': 'Loading preview …',
    'Vorschau abspielen': 'Play preview',
    'Ohne Ton, bereit für Reels und Stories': 'No sound, ready for Reels and Stories',
    'Bitte zuerst die roten Kollisionen bestätigen': 'Please confirm the red conflicts first',
    'Video erstellen': 'Create video',
    'Video wird erstellt …': 'Creating video …',
    'Mein Zuhause': 'My home',
    'Datei': 'file',
    'Dateien': 'files',
    'erkannt': 'detected',
    'Tage vorhanden': 'days available',
    'Keine Daten': 'No data',
    'offen': 'open',
    'gelöst': 'resolved',
    'Bestätigen': 'Confirm',
    'Verkehrsmittel automatisch': 'Transport: automatic',
    'Mit vorheriger verbinden': 'Merge with previous',
    'anzeigen': 'show',
    'Name für': 'Name for',
    'Ausflüge prüfen': 'excursions to check',
    'Nacht': 'night',
    'Nächte': 'nights',
    'Tagesausflug': 'day trip',
    'Sekunden': 'seconds',
    'Meine Reise-Timeline': 'My Travel Timeline',
    'Für die Postbeschreibung kopieren:': 'Copy into your post description:',
    'Kartenhinweis auf der Schlusskarte:': 'Map credit on the end card:',
    'Diese Karte braucht keinen verpflichtenden Kartenhinweis.': 'This map does not require a credit.',
    'REISE NACH': 'TRIP TO',
    'Auto': 'Car', 'Motorrad': 'Motorcycle', 'Fahrrad': 'Bicycle', 'Rad': 'Bike', 'Zu Fuß': 'Walking', 'Bus': 'Bus',
    'Straßenbahn': 'Tram', 'Tram': 'Tram', 'Bahn': 'Train', 'Schiff': 'Ship', 'Flugzeug': 'Plane', 'Flug': 'Flight',
    'Sonstiges': 'Other',
    'Unterwegs': 'On the road',
    'Das ist kein Google-Zeitachsen-Export. Erwartet wird Zeitachse.json, Timeline.json oder location-history.json.': 'This is not a Google Timeline export. Expected: Timeline.json, Zeitachse.json or location-history.json.',
    'Die Datei enthält keine Besuche oder Wege.': 'The file contains no visits or trips.',
    'Dieser Browser kann MP4 nicht direkt erstellen. Bitte nutze aktuelles Chrome oder Edge.': 'This browser cannot create MP4 files. Please use a current version of Chrome or Edge.',
  },
};

export const LANGUAGES = { de: 'Deutsch', en: 'English' };

export function pickLanguage(saved, preferred = []) {
  if (LANGUAGES[saved]) return saved;
  return preferred.map((l) => l.slice(0, 2).toLowerCase()).find((l) => LANGUAGES[l]) || 'en';
}

let lang = 'de';
export const language = () => lang;
export const locale = () => TEXTS[lang]?.locale || 'de-DE';
export const tr = (text) => TEXTS[lang]?.[text] ?? text;

const nodes = [];

// Remembers the German originals of the static UI so the language can change without a reload.
export function collect(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode, text = node.data.trim();
    if (/\p{L}/u.test(text)) nodes.push([text, (v) => { node.data = node.data.replace(node.data.trim(), () => v); }]);
  }
  for (const name of ['placeholder', 'aria-label']) {
    for (const el of root.querySelectorAll(`[${name}]`)) nodes.push([el.getAttribute(name), (v) => el.setAttribute(name, v)]);
  }
}

export function setLanguage(next) {
  lang = next;
  document.documentElement.lang = next;
  document.title = tr('Reise-Timeline');
  for (const [text, apply] of nodes) apply(tr(text));
}
