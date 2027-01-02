# Das Expertengremium — Protokoll der Debatte

**Format:** Sechs Spezialisten haben die App unabhängig voneinander vollständig analysiert
(Runde 1, Gutachten), dann die kontroversen Positionen der anderen vorgelegt bekommen und
miteinander darum gestritten (Runde 2, Debatte). Dieses Dokument zeigt den Austausch —
die Runde-2-Beiträge sind **wörtlich** übernommen.

**Die Runde:**

| Spezialist | Fokus |
|---|---|
| UI/UX | Bedienkonzept, Discoverability, Konsistenz, Workflow |
| Visual Design | Typografie, Farbe, Komposition, Motion Design |
| Video-Produktion | Storytelling, Pacing, Social-Media-Tauglichkeit |
| Mobile/Accessibility | Touch, Tastatur, Screenreader, WCAG |
| Engineering | Performance, Architektur, Aufwand/Machbarkeit |
| i18n/Produkt | Übersetzungen, Locale-Formate, Marktpositionierung |

---

# Teil 1: Die Gutachten (Runde 1) — Kernaussagen

Jedes Gutachten enthielt 25–50 Punkte pro Kategorie (positiv/negativ/diskussionswürdig),
alle mit Code-Zeilen-Referenzen. Hier die Schlussurteile der Spezialisten im Originalton:

**Video-Produktion:** „Produktionstechnisch überraschend gereift — Safe-Zones, Overlay-Editor,
Kamera-Pacing und Attribution-Handling sind auf Profi-Niveau durchdacht. Die drei größten
produktiven Lücken: kein Audio-Konzept (auch keine Stumm-Spur/Beat-Sync), keine Hook-Struktur
in den ersten 2 Sekunden und eine datenstarke, aber emotions-/CTA-arme Endcard ohne
Stats-Payoff oder Handle. Wer diese drei Punkte schließt, hat ein ernstzunehmendes Tool
für Travel-Creator."

**UI/UX:** Lob für Ghost-Boxen, Element-zu-Element-Snapping mit Profi-Priorität, differenzierte
Guides, Konflikt-UX, `inert`-Export-Lock. Kernkritik: keine Projekt-Persistenz (Stunden Arbeit
weg bei Reload), kein Undo, Merge irreversibel, Formatwechsel überschreibt Layout-Positionen,
Export nicht abbrechbar, Touch-Hitboxen, zwei Namen für ein Feature.

**Visual Design:** Lob für Smootherstep-Easing, exponentielle Zoom-Interpolation, reservierte
Textzonen systemisch verankert, Gold-System, Zweischicht-Routen. Kernkritik: keine tabellarischen
Ziffern (Counter wackelt), weiße Texte unsichtbar auf „Streets light", Font-Gewichte evtl. tot,
Defaults kollidieren mit den Safe Zones der App selbst.

**Mobile/Accessibility:** „Die App ist in den Grundlagen überraschend solide. Die drei kritischsten
Baustellen: (1) Upload-Dropzone ist tastaturunzugänglich, (2) vollständiges Fehlen eigener
Fokus-Stile + Fokusverlust durch innerHTML-Rebuilds, (3) Touch-Hitboxen in Canvas-Pixeln statt
CSS-Pixeln — auf dem Phone praktisch nicht treffbar."

**Engineering:** „Privacy claim is mostly true but overstated — map tiles fetch remote, leaking
IP + rough region." Kernkritik: 12-fps-Preview-Deckel, GPU→CPU-Readback pro Frame, Export
Echtzeit+, Zeitzone-Bug in `wall()`, places.json 3,3 MB eager, keine Tests für Renderer/Exporter.

**i18n/Produkt:** „Positionierung als 'das ehrliche Relive' ist ein starkes Narrativ."
Kernkritik: KRITISCH — kein CJK/Indic-Font im Video (Tofu für 7 von 13 Sprachen), russische
Pluralformen falsch, Ortsnamen nur de/en, Places-Hardcodes deutschspezifisch.

---

# Teil 2: Die Debatte (Runde 2) — wörtliche Positionsbeiträge

In Runde 2 bekam jeder Spezialist die kontroversen Punkte der anderen fünf vorgelegt —
mit dem Auftrag: zustimmen, verstärken, oder explizit widersprechen. Keine Harmonisierung.

---

## 2.1 Video-Produktion

> **Privacy ist ein Produktversprechen, keine Fußnote.** Wenn „everything stays on your device"
> kommuniziert wird, ist das nicht nur Haarspalterei: IP, Zeitpunkt und grob angesuchte Regionen
> wandern zu einem Drittanbieter. **Atlas muss Default werden.** Satellit darf Premium-Optik
> bleiben — aber als aktive Wahl: „Beste Optik, online" vs. „Privat, offline".

> **Export ohne Cancel ist ein Release-Blocker.** Ein 60-Sekunden-Video kann reale Minuten
> dauern — ohne Abbruch. Niemand wartet blind 10 Minuten auf einen Share-Export.

> **PWA ist nicht automatisch der Product-Market-Fit-Hebel.** Mobile Erstellung scheitert weniger
> am „Installierbar"-Button als an Datenimport, Canvas-Editor und Touch-Handling. PWA löst
> Distribution, nicht Produktionsgefühl.

> **60fps sind Produktions-Politur, nicht Prio 1.** Die Route zieht Aufmerksamkeit durch Kamera,
> Kontrast, Sound und Timing — nicht dadurch, dass 60fps die Renderzeit verdoppeln.

> **Eine Statistik-Endcard allein rettet die Endcard nicht.** Länderzahl ist gut, aber erst mit
> Hook-Callout („47 Tage · 9 Länder · 18.420 km"), Punch-in und Sound wird sie sharebar.

Seine Top-5: 1. Audio-Layer (Musik-Upload/Trim/Duck) — 2. Export-Verlässlichkeit —
3. Hook + Stats-Endcard — 4. Projekt-Persistenz + Undo — 5. Broadcast-Safe-Basics.

## 2.2 UI/UX

> **Safe-Zonen-Widerspruch — das ist P1, nicht P2.** Die App zeigt die Gefahr an UND platziert
> ihre eigenen Elemente dort. Das ist eine Erwartungsverletzung des schlimmsten Typs: Nutzer
> vertrauen den Defaults — und bekommen Videos, auf denen die „TRIP TO"-Zeile von TikTok-UI
> verdeckt wird. Das entdeckt man erst *nach* dem Posten.

> **Musik ist NICHT Prio 1.** ~90 % der Creator legen den Sound in TikTok/Reels drüber —
> hochgeladene Musik wird dort ohnehin ersetzt. Aber: Die stumme Audiospur ist trotzdem Pflicht,
> manche Plattformen behandeln MP4s ohne Audio-Track buggy. Das ist ein 20-Zeilen-Fix,
> keine Feature-Debatte. Also: stumme Spur = P2, Musik-Upload = P4/nice-to-have.

> **Noto-Bundles sind die falsche Default-Lösung.** +10–20 MB Font-Payload in einer
> Client-Side-App, um ein Tofu-Risiko abzudecken, das viele Nutzer nie triggert? System-Font-Fallback
> als Default — wer in Hindi rendert, hat Devanagari-Fonts lokal. Lazy-Load, nicht Bundle.

> **Undo: Ich bleibe bei HOCH, aber präzisiere.** Nicht „volles Undo" — Ctrl+Z nur für
> Overlay-Drag (ein Positions-Snapshot-Stack, ~30 Zeilen) deckt 80 % des Schmerzes.

Zu Privacy vs. Optik: „Satellit bleibt Default, aber der Claim wird ehrlich differenziert:
'Your timeline data never leaves your device — map imagery loads from public tile servers'.
Der Claim war nie wörtlich gemeint — er meint die Timeline-Daten. Formulierung fixen statt
Default opfern."

## 2.3 Visual Design

> **Hook — ja, aber als Nummer-Count-up, nicht als generisches Intro.** Wer einen Hook baut,
> muss zuerst Tabular-Nums aktivieren: Beim Hochzählen springt die Layout-Breite bei jeder
> Ziffer. Hook ohne Tabular-Nums = wackelnder Counter in Übergröße.

> **Gegen Prio von Audio vor Kontrast-Fixes.** Weiße Texte auf `streets light` bleiben unlesbar —
> mit Musik wird das Video nicht besser, sondern lauter unlesbar. Reihenfolge:
> Lesbarkeit → Hook → Endcard → dann Sound.

> **Gegen Themes — jetzt noch nicht.** Themes multiplizieren jeden bestehenden Fehler dreifach:
> drei Themes mit je kaputten Kontrasten, je eigenem Font-Fallback-Problem, je eigenem
> Safe-Zone-Chaos. Erst das Token-System sauber machen, *dann* sind Themes eine
> Konfigurationsfrage, kein Feature.

> **Endcard: die „1-3-1-Regel".** Eine dominante Zahl (Gesamt-km, groß, Gold, tnum), darunter
> drei Sekundär-Stats gleicher Größe (Trips · Länder · Tage), darunter dezenter Handle.
> Der Fehler aktuell ist, dass alles gleich laut ist — Overload entsteht durch fehlende
> Hierarchie, nicht durch viele Zahlen.

> **Wasserzeichen elegant — drei Regeln.** (1) Nie im Safe-Zone-Konflikt, (2) Text-only,
> Caption-Größe, 40–50 % Opazität — es soll aussehen wie ein Signet, nicht wie ein Aufkleber,
> (3) die Dezent ist das Verkaufsargument: „unser Wasserzeichen stört nicht, aber du willst
> es trotzdem weg".

## 2.4 Mobile/Accessibility

> **Performance ist mein stärkster Verbündeter.** Echtzeit-Export ohne Cancel ist auf Mobile
> ein *Accessibility*-Problem, nicht nur Komfort: 60+ Sekunden blockierter Screenreader-Fokus,
> kein Fluchtweg. Auf Low-End-Androids: thermische Drosselung, Tab-Kill, User verliert alles
> wegen fehlender Persistenz.

> **CJK/Indic-Tofu ist primär Funktions-Defekt.** Ein Video mit □□□ ist kein „reduziert
> zugängliches" Video, es ist kaputt. Prio hoch, aber als *Bug*, nicht als A11y-Epic.

> **PWA ohne funktionierenden Export-Pfad ist ein Hebel ohne Drehpunkt.** Auf iOS nutzt auch
> Chrome WKWebView — die Empfehlung „use Chrome or Edge" hilft dem Mobilnutzer nicht. Erst
> dreistufig: Encoder-Fallback-Kaskade, Web Share API (damit das Video auf iOS überhaupt in
> Fotos landet), erst dann PWA.

> **RTL: nicht jetzt — aber CSS schon heute mit logischen Properties schreiben** (`inline-start`
> statt `left`), dann kostet RTL später 20 % statt 100 %. Premature RTL wäre Feature-Arbeit
> auf Fundament-Schulden.

> **Bottom-Sheet, klar.** Floating-Panels verdecken auf 390-px-Viewports das Preview,
> Kontext-Toolbar allein reicht nicht. Bottom-Sheet ist das etablierte Mobile-Muster, liegt
> in der Daumenzone — und löst die Drawer-Roundtrips mit, weil es kontextuell am selektierten
> Element öffnet. Auf Desktop bleibt der Drawer.

## 2.5 Engineering

> **Safe-Zone-Warnung aktiv: wirklich billig.** `decorate()` rendert Zonen schon; pro Box ein
> Intersection-Test und `strokeStyle` rot statt weiß — ~15 Zeilen. Günstigster Feature-Gewinn
> der gesamten Liste.

> **Zeitzonen-Fix konkret:** Der Bug ist `getTimezoneOffset()` — die Browser-TZ des *Users*.
> Korrekt ist der im ISO-String kodierte Offset: „2023-07-01T10:00:00+09:00" heißt 10:00 lokal
> *dort*, nicht hier. Quick-Win S, korrigiert genau den dokumentierten Bug.

> **Stumme Audiospur = S (2–4 h).** Musik-Upload = M. Beat-Sync = L und unnötig — BPM-Detection
> ist ein eigenes Projekt; stattdessen „Dauer an Musik anpassen?"-Checkbox als 80 %-Lösung.

> **Gegen Lit/Web Components.** Der 787-Zeilen-God-File ist ein *Struktur*problem, kein
> Framework-Problem: app.js in 4 Module zerlegen, null Dependency-Risiko. Lit hilft erst,
> wenn der State den Vanilla-Sync sprengt — noch nicht so weit.

> **Hitboxen: A11y hat inhaltlich recht, aber der Fix ist so klein, dass die Prio-Debatte
> akademisch ist** — Pad auf CSS-Pixel normieren = 5 Zeilen, `pointercancel` + `isPrimary`-Guard
> = 10 Zeilen. Einfach mit einpacken.

> **Architektur: incremental.** Alles Hohe sind isolierte Patches. Einziger echter
> Umbau-Kandidat ist der Export-Worker — erst nötig, wenn der Encoder-Loop trotz Optimierung
> über Echtzeit bleibt. Kein Big-Rewrite rechtfertigt sich bei ~4k LOC.

## 2.6 i18n/Produkt

> **Performance ist i18n-Blocker Nr. 0.** Indien, Südostasien, Lateinamerika — dort sind
> Mobilnetz und Midrange-Android der Normalfall. Eine perfekt übersetzte Hindi-UI, die am
> Export hängt, ist wertlos. Die App scheitert exakt bei den Nutzern, die das Produkt viral
> machen würden.

> **Zeitzonen-Bug unterbewertet!** Eine Reise Japan→USA, die an der Datumsgrenze falsch sortiert
> wird, zerstört die Kernaussage des Videos. Wer Grenzen überquert — die gesamte Zielgruppe —
> triggert diesen Bug systematisch.

> **Audio: Position gefestigt.** TikTok/Reels-Nutzer fügen Musik in der Zielplattform hinzu —
> dort liegt der lizenzierte Musikkatalog vor. In-App-Musik bedeutet Lizenzierung,
> Territorienrechte, Content-ID-Strikes. Kompromiss: stumme Audiospur ja, Musikpicker nein.

> **RTL — ich relativiere mich selbst.** ar/he-Nutzer konsumieren englische Apps massiv, und
> RTL-Layout-Umbau ist der teuerste Einzelposten der Liste
> RTL-Layout-Umbau ist der teuerste Einzelposten der Liste. Nach Font-Fix und Performance.

> **Wasserzeichen — ich halte dagegen, differenziert:** Kein *permanentes* Wasserzeichen.
> Aber: Endcard-CTA „Made with Travel Timeline" ist das Wasserzeichen — nur besser platziert.
> Optional abwählbar = freundlich statt erpresserisch.

> **Zielgruppe zuerst: Casual 1×/Jahr, unmissverständlich.** Creator-Serie braucht Audio,
> Presets, Feinkontrolle — alles Baustellen. Casual-Nutzer brauchen: funktioniert auf dem
> Phone, Video sieht gut aus, fertig. Creator-Nachfrage entsteht *durch* Casual-Reichweite,
> nicht umgekehrt.

---

# Teil 3: Die Streitmatrix — wer stand wo?

## 3.1 Musik ins Video?

| Spezialist | Position |
|---|---|
| Video-Produktion | **PRO — Prio 1.** „Musik ist DER virale Treiber auf Reels/TikTok." |
| UI/UX | **CONTRA als Feature, PRO als Fix.** „90 % legen Sound in der Plattform drüber. Stumme Spur = 20-Zeilen-Fix, Musik-Upload = P4." |
| i18n/Produkt | **CONTRA.** „Lizenzierung, Territorienrechte, Content-ID-Strikes — Scope-Creep." |
| Visual Design | **SPÄTER.** „Mit Musik wird das Video nicht besser, sondern lauter unlesbar — erst Kontrast." |
| Engineering | **Aufwandsrealismus.** „Stumme Spur S, Upload M, Beat-Sync L und unnötig — 'Dauer an Musik anpassen' als 80-%-Lösung." |

**Mehrheit 5:1 gegen Musik-Feature.** Konsens: stumme Audiospur muxen (billig, verhindert
Plattform-Bugs), Musik-Upload frühestens später, Beat-Sync gar nicht.

## 3.2 Karten-Default: Satellit (Optik) vs. Atlas (Privacy)

| Spezialist | Position |
|---|---|
| Video-Produktion | **Atlas Default.** „Privacy ist ein Produktversprechen, keine Fußnote." |
| i18n/Produkt | **Atlas Default.** „Privacy-by-default *ist* hier Marketing-Argument (EU-Markt)." |
| Engineering | **Ehrlichkeit.** „Der Claim ist übertrieben — IP und Kartenausschnitte verlassen das Gerät." |
| UI/UX | **Satellit behalten.** „Optik gewinnt im First-Run — Formulierung fixen statt Default opfern." |
| Visual Design | **Satellit + intelligentes Fallback.** „Atlas nicht 'ehrlicher Default', sondern Auto-Downgrade bei saveData." |

**Kein Konsens — Produktinhaber-Entscheidung.** Minimalkonsens: Claim ehrlich formulieren +
Auto-Downgrade bei saveData/schwacher Verbindung.

## 3.3 Wasserzeichen?

| Spezialist | Position |
|---|---|
| i18n/Produkt | **Nur Endcard-CTA**, optional abwählbar — „freundlich statt erpresserisch". |
| UX | **Opt-out, Default an**, dezent in Safe Zone. |
| Visual Design | **Elegant oder gar nicht** — drei Regeln (kein Safe-Zone-Konflikt, Text-only 40–50 %, Dezent als Verkaufsargument). |
| Video-Produktion | **Opt-out mit „Powered by"** für Free-Export; Pro entfernt es. |

**Ungelöst.** Alle einig nur in: nie zwangsweise, nie hässlich. Roadmap: frühestens bei
vorhandener Reichweite entscheiden.

## 3.4 PWA als Product-Market-Fit-Hebel?

| Spezialist | Position |
|---|---|
| i18n/Produkt | **Ursprünglich PRO — nach Debatte relativiert.** „Mein Marktargument ist hohl, solange die App auf Phones unbenutzbar ist." |
| Mobile/A11y | **CONTRA als erste Priorität.** „PWA ohne funktionierenden Export-Pfad ist ein Hebel ohne Drehpunkt" — erst Encoder-Kaskade + Web Share. |
| Video-Produktion | **CONTRA.** „PWA löst Distribution, nicht Produktionsgefühl." |
| Engineering | **Bedingte Zustimmung.** „Manifest+SW = S, aber illusorisch solange iOS canEncodeVideo false liefert." |

**Konsens: PWA ja, aber erst nach Export-Fixes.** Die Debatte hat die Priorität verschoben —
ein echtes Ergebnis des Austauschs.

## 3.5 Hitbox-Priorität: Engineering vs. A11y

Der einzige technische Rangstreit: Engineering stufte `pointercancel`-Fehlen als NIEDRIG ein,
A11y als MED/HOCH. **Debatten-Ergebnis:** „Der Fix ist so klein (5+10 Zeilen), dass die
Prio-Debatte akademisch ist — einfach mit einpacken." So geschehen in Tier 1 der Roadmap.

## 3.6 Themes und Motion-Polish?

Visual Design (ausgerechnet der Ästhet!) bremste am stärksten: „Themes multiplizieren jeden
bestehenden Fehler dreifach — erst Token-System sauber." Und: „Hook ohne Tabular-Nums =
wackelnder Counter in Übergröße." i18n ergänzte: „Hook-Intro erst nach Font-Fix — sonst
produzieren wir kaputte Hooks in Serie." **Konsens: Reihenfolge statt Ja/Nein.**

---

# Teil 4: Die Quintessenz

## Was die Debatte wirklich verändert hat

1. **Audio degradiert, Korrektheit befördert.** Der Video-Produzent kam mit „Audio ist Prio 1"
   in die Runde — und ging mit einer 5:1-Niederlage. Was blieb: die stumme Audiospur als
   20-Zeilen-Fix. Die Runde einigte sich stattdessen auf: Ein stummes, korrektes, verlässliches
   Video schlägt ein lautes, kaputtes.

2. **Mobile wurde zum roten Faden.** Drei Spezialisten (i18n, A11y, Produktion) rückten in der
   Debatte unabhängig voneinander auf dieselbe Linie: Das Kernversprechen („Timeline vom Handy
   wird Video") scheitert am mobilen Export-Pfad. i18n korrigierte sich öffentlich selbst.
   Ergebnis: Export-Resilienz ist Tier-1-Punkt 4.

3. **Die Reihenfolge ist das eigentliche Ergebnis.** Kaum ein Feature wurde rundweg abgelehnt —
   aber die Debatte erzwang Abhängigkeiten: Kontrast vor Hook, Font-Fix vor Hook, Token-System
   vor Themes, Export-Fix vor PWA, Fundament vor Features. Die Roadmap ist deshalb keine
   Wunschliste, sondern ein Abhängigkeitsgraph.

4. **Zwei Fragen blieben absichtlich offen** — Satellit-vs.-Atlas-Default und Wasserzeichen.
   Beide sind keine technischen Fragen, sondern Produktpositionierung — und damit
   Eigentümer-Entscheidungen. Die Matrix in Teil 3 liefert alle Positionen dafür.

## Das Urteil der Runde in einem Satz

> Die App ist technisch und gestalterisch weiter, als ihre Reife vermuten lässt — aber sie
> verspricht an vier Stellen mehr, als sie hält: korrekte Tage (Zeitzonen), lesbare Schrift
> (Kontrast + CJK), nutzbare Bedienung auf dem Gerät, auf dem die Daten entstehen (Mobile),
> und behaltener Arbeit (Persistenz). Wer zuerst repariert und dann erzählt (Endcard-Stats),
> hat ein Tool, das sich von selbst verbreitet.

## Zahlen der Runde

- 6 Spezialisten, 2 Runden, >300 konkrete Befunde mit Code-Referenzen
- Größte Einzelmeinungen: Video-Produktion 45+/50-/40 Diskussion; UX 40/50/30; A11y 50/50/40;
  Engineering 35/45/30; i18n 32/26/25; Visual Design 48/33/25
- Verifizierte Fakten durch den Gastgeber: `Inter.ttf` variabel aber ohne Devanagari/CJK-Glyphen
  (Tofu real); `Poppins-Bold.ttf` statisch aber als 100–900 deklariert (font-face-Bug)
- Umsetzung: `ROADMAP.md` — 24 Punkte in 3 Tiers mit Aufwandsschätzungen
