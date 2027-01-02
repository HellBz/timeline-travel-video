# Roadmap — Expertengremium Dezember 2024

Ergebnis einer sechsköpfigen Expertenrunde (UI/UX, Visual Design/Typografie, Video-Produktion,
Mobile/Accessibility, Engineering/Performance, i18n/Produktstrategie) mit zwei Runden:
unabhängige Gutachten, dann gegenseitige Debatte. Über 300 Einzelpunkte, hier verdichtet.

Verifizierte Fakten aus der Runde:
- `Inter.ttf` ist variabel (Gewichte 450–750 funktionieren), enthält aber **keine** Devanagari-,
  Bengali-, Telugu-, CJK- oder Kana-Glyphen → Tofu-Risiko im Video für 7 von 13 Sprachen.
- `Poppins-Bold.ttf` ist statisch, wird aber als `font-weight: 100 900` deklariert (font-face-Bug).
- Safe-Zone-Zahlen sind organisch gemessene Werte (organische Posts, keine Ad-Specs).

---

## Tier 1 — Korrektheit und Vertrauen (zuerst)

Diese Punkte sind keine Features, sondern Reparaturen an Versprechen, die die App bereits macht.

1. **Timezone-Bug in `wall()` (core.js:15–21)** — Zeiten werden in der Zeitzone des *Betrachters*
   interpretiert statt der des Reiseorts. Tagesgrenzen verschieben sich um Stunden, Trips gruppieren
   falsch. Betrifft jeden, der Zeitzonen überquert — also die Kernzielgruppe.
   *Aufwand S (Z-Fall direkt aus dem ISO-String parsen). Engineering, i18n, UX übereinstimmend.*
2. **Safe-Zone-Widerspruch auflösen** — Die Default-Positionen (`tripTo` y≈0.89, km y≈0.09) liegen
   mitten in den Safe Zones, die die App selbst einblendet. Defaults in sichere Bereiche +
   aktive (sanfte) Warnung: Element in Gefahrenzone → Amber-Outline + Hinweis.
   *Intersection-Test ~15 Zeilen. „Günstigster Feature-Gewinn der Liste" (Engineering).*
3. **Touch-Hitboxen** — Hit-Padding wird in Canvas-Design-Pixeln gerechnet = 2–3 CSS-Pixel auf dem
   Phone. Auf CSS-Pixel normieren (5 Zeilen) + `pointercancel`-Handler + `isPrimary`-Guard
   (10 Zeilen). Sonst ist der Editor faktisch Desktop-only.
4. **Export-Resilienz** — Cancel-Button, Encoder-Fallback-Kaskade (niedrigere Auflösung statt
   hartem Fehler), Web Share API für iOS (`a.download` unzuverlässig), Hinweis „Tab sichtbar lassen".
   *Mobile/A11y Prio 1: „Ohne das ist alles andere Deko."*
5. **Projekt-Persistenz + Undo-light** — Edits (Namen, Farben, Merges, Konflikt-Entscheidungen)
   gehen bei Reload/Tab-Kill verloren. localStorage-Autosave + Undo nur für Overlay-Positionen
   (Snapshot-Stack, ~30 Zeilen, deckt 80 % des Schmerzes).
6. **Font-Fallback für CJK/Indic** — Konsens *gegen* Noto-Bundles (+10–20 MB). Stattdessen:
   Font-Stack `Inter, system-ui` mit System-Fallback für nicht-lateinische Scripts +
   explizite „System font"-Option. Zahlen bleiben Inter.
   *Als Bug behandeln, nicht als Feature: „Ein Video mit □□□ ist kaputt" (A11y).*
7. **A11y-Grundlagen** — Dropzone tastatur-erreichbar (display:none-Input + unfokussierbares Label),
   globale `:focus-visible`-Styles (eine Zeile: goldener Ring), Fokus-Retention bei innerHTML-Rebuilds,
   Labels für Scrub/Year/Dates/Slider, `aria-pressed` auf Toggles, `role="progressbar"` beim Export.

## Tier 2 — Der Share-Loop (danach)

8. **Endcard-Redesign mit Stats-Payoff** — „1-3-1-Regel" (Visual Design): eine dominante Zahl
   (Gesamt-km, groß, Gold, tabellarische Ziffern), drei Sekundär-Stats (`Trips · Länder · Tage`),
   dezentes optionales @handle-Feld. `borders.json` für Länderzählung liegt bereits vor.
   Kontur 3u→1.5u, Fade-Maske am Credits-Rand, Grautöne #bfc7d6/#c1cad7 vereinheitlichen.
   *Konsens aller sechs Experten — „der viralste Share-Trigger wird verschenkt".*
9. **Kontrast-System** — weiße Texte sind auf „Streets light" unlesbar (Dim greift nur für
   Satellit/NASA). Kartenstil-abhängige Scrims oder dunkle Pills wie bei Place-Chips.
   Tabellarische Ziffern für den km-Counter (wackelt beim Hochzählen).
10. **Stumme Audiospur ins MP4** — manche Plattformen behandeln videos ohne Audio-Track buggy.
    *Konsens: ja (S, 2–4 h). Musik-Upload dagegen NICHT jetzt — 5 von 6 Experten dagegen oder
    später: Creator legen Musik in der Plattform drüber, Lizenzierung ist Scope-Creep.*
11. **Plattform-Dauer-Presets** — Auto-Dauer kann 75 s erreichen, Shorts-Limit ist 60 s (silent
    failure). Presets 15/30/60 s mit Plattform-Hinweisen.
12. **Performance-Paket** — Preview-Deckel heben (12 fps → 30), Parse/places.json in Worker + lazy
    fetch (3,3 MB eager blockieren den Start), Tile-Prefetch entlang des Kamera-Pfads vor Export
    („Preparing map…"), mediabunny + i18n-Dateien lazy laden (Bundle), planCamera memoieren.
    *i18n/Produkt: „Performance ist i18n-Blocker Nr. 0 — Indien/SEA/LatAm laufen auf Midrange-Android."*
13. **Hook-Intro** — animiertes Count-up („9 Trips · 42.318 km") in den ersten 1,5 s.
    *Erst nach Kontrast + Tabular-Nums, sonst wackelt der Hook in Übergröße (Visual Design).*
14. **Kleinigkeiten mit hohem Hebel** — Meilen-Option (US-Markt, eine Zeile), Intl.PluralRules
    (Russisch falsch: „2 файлов" statt „2 файла"), Export-Dateiname `replace(' ')` → `replaceAll`,
    Copy-Button für Attribution, „Fertig"-Zustand am Edit-Button, Esc verlässt Arrange-Modus.

## Tier 3 — Wachstum (später, teils kontrovers)

15. **PWA** — Manifest + Service Worker. *Aber bedingt: erst nach iOS-Encoder-Kaskade + Web Share,
    sonst „Hebel ohne Drehpunkt" (A11y). Tile-Cache im SW stützt dann den Privacy-Claim.*
16. **Privacy-Ehrlichkeit** — *Kontroverse, kein Konsens:* Engineering/i18n/Produktion wollen
    „atlas" als Default; Visual/UX wollen Satellit behalten. Minimalkonsens: Claim formulieren als
    „Timeline-Daten verlassen nie dein Gerät" + Auto-Downgrade auf Atlas bei saveData.
17. **Landscape natives Layout** — Minimal-Fix billig (Textspalte links bei 16:9), echtes
    Querformat-Storytelling erst nach Stabilisierung von Portrait.
18. **RTL-Sprachen (ar/he/ur)** — 500 Mio. Sprecher, aber echter Umbau. Jetzt schon logische
    CSS-Properties verwenden (kostet später 20 % statt 100 %).
19. **Themes (Minimal/Bold/Editorial)** — erst nach Token-Konsolidierung, sonst „multipliziert man
    jeden Fehler dreifach" (Visual Design).
20. **Wasserzeichen** — *Kontroverse ohne Konsens:* Opt-in-Endcard-CTA „Made with Travel Timeline"
    (i18n) vs. dezentes opt-out-Signet (UX/Visual) vs. freiwillig (Produktion). Frühestens wenn
    Reichweite existiert.
21. **Ortsnamen-i18n** — places.json hat nur de/en-Namen; Japaner sehen „Munich" statt ミュンヘン.
    GeoNames-Alternatenames pro Sprache.
22. **Foto-Overlays an Stopps** — echter Creator-Need, aber L-Aufwand (EXIF-Mapping, Decode im
    Render-Loop). Klar zurückgestellt.
23. **Weitere Datenquellen** — GPX/Strava/OwnTracks öffnen Rad-/Wander-/Drohnen-Creator.
24. **Community-Übersetzungen (Crowdin/GitLocalize)** — erst nach sauberer Plural-/String-Architektur.

## Bewusst nicht verfolgt

- **Musik-Upload/Bibliothek** — Lizenzierung, Territorien, Creator nutzen Plattform-Sounds.
  Alternative: „Dauer an Musik anpassen"-Hinweis. (5:1-Mehrheit der Runde)
- **Beat-Sync** — eigene Projektgröße, BPM-Detection.
- **X/Twitter, Triller, Kwai, Likee Safe Zones** — keine verlässlichen Zahlen bzw. irrelevante
  Plattformen für die Zielgruppe.
- **60 fps als Default** — verdoppelt Renderzeit; optional denkbar, nie Standard.
- **Framework-Migration (Lit o. ä.)** — „Strukturproblem, kein Framework-Problem" (Engineering);
  app.js stattdessen in Module zerlegen.

## Offene strategische Frage ans Produkt

**Zielgruppe zuerst: Casual-Nutzer (1×/Jahr) — Konsens der Debatte.** Creator-Serie braucht Audio,
Presets, Feinkontrolle (alles Baustellen). Casuals brauchen: funktioniert auf dem Phone, Video
sieht gut aus. Tier 1+2 bedienen genau das; Creator-Nachfrage entsteht durch Casual-Reichweite.
