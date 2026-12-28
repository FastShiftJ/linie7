# Linie 7

3D-Bus-Simulator für den Browser. Läuft auf PC, iPad und Handy. Three.js und die Schriften liegen lokal in `public/`, es wird nichts von einem CDN geladen. Es gibt keinen Build-Schritt.

## Starten

```bash
npm install
```

```bash
npm run dev
```

Danach im Browser `http://localhost:8787` öffnen.

## Auf Cloudflare veröffentlichen

```bash
npx wrangler login
```

```bash
npm run deploy
```

Der Name des Workers steht in `wrangler.jsonc`. Der Worker (`src/worker.js`) liefert die Dateien aus `public/` aus und setzt Sicherheits- und Cache-Kopfzeilen.

## Steuerung

| Taste | Funktion |
| --- | --- |
| W A S D oder Pfeile | Gas, lenken, bremsen. S im Stand: rückwärts |
| Leertaste | Haltebremse |
| T | Türen |
| Q, E | Blinker links, rechts |
| L, V | Licht, Scheibenwischer |
| H | Hupe |
| C | Kamera: Fahrersitz, außen, Fahrgastraum |
| 1 bis 4 | Ticket oder Wechselgeld wählen |
| Esc | Pause |

Auf Touchgeräten erscheinen Lenkrad, Pedale und Knöpfe. Je höher der Finger auf dem Pedal, desto stärker wirkt es.

## Bewertung

Pünktlichkeit 30 %, sanftes Fahren 25 %, Verkehrsregeln 25 %, genaues Halten 20 %. Liegt eine Note unter 60, zieht sie die ganze Fahrt zusätzlich herunter. Der Spielstand liegt im Browser (`localStorage`).

## Aufbau

| Datei in `public/js` | Inhalt |
| --- | --- |
| `data.js` | Linien, Haltestellen, Busse, Preise, Sprüche: hier lässt sich am leichtesten etwas ändern |
| `network.js` | Straßennetz, Spuren, Ampeln, Wegsuche |
| `world.js`, `builder.js`, `textures.js`, `sky.js` | Stadt, Texturen, Licht, Regen |
| `bus.js` | Fahrphysik, Busmodelle, Fahrerplatz, Spiegel |
| `traffic.js`, `people.js` | Autos, Fußgänger, Fahrgäste |
| `ride.js` | Ablauf einer Fahrt und Bewertung |
| `ui.js`, `input.js`, `main.js` | Menüs, Eingaben, Kameras, Spielschleife |

`npm run vendor` bündelt Three.js und die Schriften nach einem Update neu.

## Tests

Benötigt Playwright mit Chromium und einen laufenden Server (`npm run dev`).

```bash
node tests/full.mjs pc 1280 720
```

```bash
node tests/full.mjs touch 390 844
```

`full.mjs` fährt Linie 1 vom Menü bis zur Bewertung. `rides.sh "7 gelenk" "5 doppel"` fährt weitere Linien, `keys.mjs` prüft die Tasten, `menus.mjs`, `depot.mjs` und `hud.mjs` machen Bildschirmfotos nach `tests/out/`.

Three.js steht unter der MIT-Lizenz, die Schrift Barlow unter der SIL Open Font License.
