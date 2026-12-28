// Alle festen Spieldaten: Stadtplan, Linien, Busse, Lackierungen, Texte.

// Knoten des Straßennetzes: [x, z, Ampel]. x = Osten, z = Süden, Meter.
export const NODES = {
  A1: [-470, -130], A2: [-320, -150, 1], A3: [-490, 40], A4: [-320, 15], A5: [-450, 190], A6: [-310, 180],
  C1: [-160, -150, 1], C2: [0, -150, 1], C3: [160, -150, 1],
  C4: [-160, 15, 1], C5: [0, 15, 1], C6: [160, 15, 1],
  C7: [-160, 180, 1], C8: [0, 180, 1], C9: [160, 180, 1],
  W1: [-430, -320], W2: [-250, -330], W3: [-60, -320, 1], W4: [140, -330, 1],
  W5: [-380, -500], W6: [-190, -510], W7: [20, -500],
  H1: [-310, 350], H2: [-130, 350, 1], H3: [50, 350], H4: [250, 345],
  L2: [340, 15], L3: [560, -340], L4: [880, -140], L5: [850, 180], L6: [540, 270],
};
// Straßen: [von, nach, Tempolimit, Belag, Zwischenpunkte]. Belag: s = Stadt, k = Kopfstein, l = Landstraße
export const EDGES = [
  ['A1', 'A2', 30, 'k', [[-395, -148]]], ['A2', 'C1', 50, 's'], ['A1', 'A3', 30, 'k', [[-487, -45]]],
  ['A3', 'A4', 30, 'k', [[-405, 36]]], ['A4', 'C4', 30, 'k'], ['A2', 'A4', 30, 'k'], ['A3', 'A5', 30, 'k', [[-478, 115]]],
  ['A5', 'A6', 30, 'k'], ['A4', 'A6', 30, 'k'], ['A6', 'C7', 50, 's'],
  ['C1', 'C2', 50, 's'], ['C2', 'C3', 50, 's'], ['C4', 'C5', 50, 's'], ['C5', 'C6', 50, 's'], ['C7', 'C8', 50, 's'], ['C8', 'C9', 50, 's'],
  ['C1', 'C4', 50, 's'], ['C4', 'C7', 50, 's'], ['C2', 'C5', 50, 's'], ['C5', 'C8', 50, 's'], ['C3', 'C6', 50, 's'], ['C6', 'C9', 50, 's'],
  ['A1', 'W1', 50, 's'], ['W1', 'W2', 30, 's', [[-340, -332]]], ['W2', 'W3', 30, 's', [[-155, -318]]], ['W3', 'W4', 50, 's'],
  ['W2', 'A2', 50, 's'], ['W4', 'C3', 50, 's'], ['W3', 'C2', 50, 's'], ['W1', 'W5', 30, 's', [[-418, -415]]],
  ['W5', 'W6', 30, 's', [[-285, -514]]], ['W6', 'W7', 30, 's', [[-85, -500]]], ['W7', 'W4', 30, 's', [[95, -430]]], ['W6', 'W3', 30, 's', [[-184, -452], [-98, -398]]],
  ['A5', 'H1', 50, 's', [[-420, 300]]], ['A6', 'H1', 50, 's'], ['H1', 'H2', 50, 's'], ['H2', 'H3', 50, 's'], ['H3', 'H4', 50, 's'],
  ['C7', 'H2', 50, 's'], ['C8', 'H3', 50, 's'], ['C9', 'H4', 50, 's', [[228, 268]]],
  ['C6', 'L2', 50, 's'], ['W4', 'L3', 80, 'l', [[270, -372], [420, -385]]], ['L3', 'L4', 80, 'l', [[710, -330], [835, -255]]],
  ['L4', 'L5', 60, 'l', [[925, 20]]], ['L5', 'L6', 80, 'l', [[700, 262]]], ['L6', 'L2', 80, 'l', [[425, 185]]],
  ['L3', 'L2', 80, 'l', [[495, -210], [395, -110]]], ['L6', 'H4', 60, 'l', [[395, 338]]],
];
// Haltestellen: Name, Fahrtrichtung von → nach, Lage auf der Straße (0..1)
export const STOPS = {
  birken: ['Birkenweg', 'W1', 'W5', .55], rosen: ['Rosengarten', 'W5', 'W6', .55], park: ['Stadtpark', 'W3', 'C2', .58],
  turm: ['Kranichturm', 'C2', 'C5', .58], kontor: ['Kontorplatz', 'C5', 'C8', .58],
  messe: ['Messeplatz', 'C3', 'C2', .58], tor: ['Altes Tor', 'C1', 'A2', .58], markt: ['Marktplatz', 'A2', 'A4', .58],
  mauer: ['Stadtmauer', 'A3', 'A5', .58], brunnen: ['Brunnengasse', 'A5', 'A6', .62],
  oper: ['Opernhaus', 'C4', 'C5', .58], zoll: ['Zollamt', 'C6', 'C9', .58], cont: ['Containerterminal', 'H4', 'H3', .55],
  fisch: ['Fischmarkt', 'H3', 'H2', .55], leucht: ['Leuchtturm', 'H2', 'H1', .55], speicher: ['Speicherstadt', 'H1', 'A6', .6],
  ost: ['Zentrum Ost', 'C5', 'C6', .58], wald: ['Waldrand', 'L2', 'L3', .5], muehle: ['Mühlenhof', 'L3', 'L4', .45],
  dorf: ['Unterkranich', 'L4', 'L5', .5], wind: ['Windpark', 'L5', 'L6', .5], meister: ['Hafenmeisterei', 'L6', 'H4', .55],
  faehre: ['Fähranleger', 'H1', 'H2', .55], theater: ['Theater', 'C7', 'C4', .58], dom: ['Domgasse', 'C4', 'A4', .55],
  markt2: ['Marktplatz', 'A4', 'A2', .58], linde: ['Lindenallee', 'W2', 'W3', .55], garten: ['Kleingärten', 'W4', 'L3', .4],
  wald2: ['Waldrand', 'L3', 'L2', .5], turm2: ['Kranichturm', 'C6', 'C5', .58], bahnhof: ['Hauptbahnhof', 'C5', 'C2', .58],
};
export const LINES = [
  { id: 1, no: '1', name: 'Gartenlinie', color: '#2f9e5b', diff: 1, stops: ['birken', 'rosen', 'park', 'turm', 'kontor'], hour: 9.2, rain: 0, traffic: .55, pace: .5, base: 120, unlock: 0,
    text: 'Ruhige Straßen, breite Kurven, wenig Verkehr. Ideal zum Einfahren.' },
  { id: 2, no: '2', name: 'Altstadtlinie', color: '#c9622a', diff: 2, stops: ['messe', 'tor', 'markt', 'mauer', 'brunnen'], hour: 14.5, rain: 0, traffic: .7, pace: .52, base: 170, unlock: 2,
    text: 'Kopfsteinpflaster, enge Ecken und fast überall Tempo 30.' },
  { id: 4, no: '4', name: 'Hafenlinie', color: '#1c7fb5', diff: 3, stops: ['oper', 'zoll', 'cont', 'fisch', 'leucht', 'speicher'], hour: 18.6, rain: .7, traffic: .85, pace: .55, base: 240, unlock: 6,
    text: 'Feierabend am Hafen. Die Sonne geht unter, und es regnet.' },
  { id: 5, no: '5', name: 'Landlinie', color: '#8a6fc2', diff: 4, stops: ['ost', 'wald', 'muehle', 'dorf', 'wind', 'meister'], hour: 6.1, rain: 0, traffic: .8, pace: .6, base: 310, unlock: 9,
    text: 'Früh am Morgen mit Tempo 80 über Land. Wer zu spät bremst, fährt vorbei.' },
  { id: 7, no: '7', name: 'Große Nachtlinie', color: '#d7263d', diff: 5, stops: ['faehre', 'theater', 'dom', 'markt2', 'linde', 'garten', 'wald2', 'turm2', 'bahnhof'], hour: 21.4, rain: 1, traffic: 1, pace: .62, base: 480, unlock: 13,
    text: 'Einmal durch alles: Hafen, Altstadt, Land und Zentrum. Bei Nacht, Regen und engem Fahrplan.' },
];
export const BUSES = {
  klein: { name: 'Kolibri', kind: 'Kleinbus', price: 0, L: 7.6, W: 2.25, H: 2.85, wb: 4.4, fo: 1.35, floor: .5, vmax: 100, acc: 2.0, brake: 4.6, sway: .8, steer: .72, rake: .3, cap: 14, crowd: .6, mass: 6,
    text: 'Kurz, wendig und gutmütig.' },
  stadt: { name: 'Kranich 12', kind: 'Stadtbus', price: 1200, L: 12, W: 2.55, H: 3.1, wb: 5.9, fo: 2.7, floor: .38, vmax: 85, acc: 1.55, brake: 4.2, sway: 1, steer: .8, rake: .1, cap: 34, crowd: 1, mass: 12,
    text: 'Der Klassiker. Schwenkt vorn und hinten spürbar aus.' },
  gelenk: { name: 'Kranich 18', kind: 'Gelenkbus', price: 3200, L: 10.4, W: 2.55, H: 3.1, wb: 5.6, fo: 2.7, floor: .38, vmax: 80, acc: 1.3, brake: 4, sway: 1.1, steer: .82, rake: .1, cap: 52, crowd: 1.45, mass: 18,
    trailer: { L: 7.0, axle: 4.4 }, text: '18 Meter mit Gelenk. Der Nachläufer schneidet die Kurve.' },
  doppel: { name: 'Albatros', kind: 'Doppeldecker', price: 5500, L: 11.2, W: 2.55, H: 4.2, wb: 5.7, fo: 2.6, floor: .38, vmax: 80, acc: 1.3, brake: 4, sway: 1.7, steer: .8, rake: .08, cap: 60, crowd: 1.6, mass: 17, decks: 2,
    text: 'Beste Aussicht der Stadt. Neigt sich in Kurven kräftig.' },
};
export const LIVERIES = {
  linie: { name: 'Linienrot', price: 0, base: '#f3efe6', accent: '#d7263d', pat: 'skirt' },
  hafen: { name: 'Hafenblau', price: 250, base: '#1c6fa3', accent: '#f4f7f8', pat: 'wave' },
  senf: { name: 'Senfgelb', price: 250, base: '#f0b323', accent: '#2a2a2e', pat: 'skirt' },
  retro: { name: 'Retro 1962', price: 400, base: '#efe0bd', accent: '#1f6b4f', pat: 'retro' },
  blume: { name: 'Blumenwiese', price: 600, base: '#7cc7a2', accent: '#ff7aa2', pat: 'dots' },
  nacht: { name: 'Sternennacht', price: 800, base: '#1d2146', accent: '#ffd45e', pat: 'stars' },
  streif: { name: 'Regenbogen', price: 1000, base: '#ffffff', accent: '#e4572e', pat: 'rainbow' },
};
export const UPGRADES = {
  motor: { name: 'Motor', text: 'Zieht kräftiger an.', prices: [300, 700, 1400] },
  bremse: { name: 'Bremsen', text: 'Kürzerer Bremsweg, auch im Regen.', prices: [300, 700, 1400] },
  feder: { name: 'Luftfederung', text: 'Fahrgäste verzeihen mehr Ruckeln.', prices: [350, 800, 1500] },
  karte: { name: 'Kartenleser', text: 'Mehr Fahrgäste haben schon ein Ticket.', prices: [200, 500, 1000] },
  sitz: { name: 'Polstersitze', text: 'Bessere Laune und mehr Trinkgeld.', prices: [250, 600, 1200] },
};
export const TICKETS = [
  { id: 'kurz', name: 'Kurzstrecke', price: 1.8, asks: ['Einmal Kurzstrecke, bitte.', 'Nur zwei Haltestellen, Kurzstrecke bitte.', 'Kurzstrecke. Meine Knie wollen nicht mehr.'] },
  { id: 'einzel', name: 'Einzelfahrt', price: 3.2, asks: ['Eine Einzelfahrt, bitte.', 'Einmal einfach, bitte.', 'Einzelfahrt. Zurück nehme ich den Esel.'] },
  { id: 'tag', name: 'Tageskarte', price: 7.5, asks: ['Eine Tageskarte, bitte.', 'Ich fahre heute den ganzen Tag. Tageskarte!', 'Tageskarte, ich erkunde die Stadt.'] },
  { id: 'kind', name: 'Kinderticket', price: 1.5, asks: ['Ein Kinderticket, bitte.', 'Einmal Kind. Ich bin fast sechs!', 'Kinderticket für mich und den Teddy.'] },
];
export const NAMES = ['Frau Petersen', 'Herr Yılmaz', 'Oma Hilde', 'Kapitän Jansen', 'Lina', 'Herr Krause', 'Mehmet', 'Frau Dr. Voss', 'Jonas', 'Tante Gerda', 'Aylin', 'Herr Nowak', 'Studentin Mia', 'Opa Kurt', 'Frau Schröder', 'Ben', 'Herr Lindqvist', 'Zoe'];
export const TALK = {
  brake: ['Mein Kaffee ist jetzt vorne bei Ihnen.', 'War das ein Bremstest oder ein Mordversuch?', 'Meine Brille sitzt jetzt auf dem Vordermann.', 'Ich wollte sitzen, nicht fliegen!', 'Meine Eier! Zwölf Stück, frisch vom Markt!', 'Anschnallen wäre schön gewesen. Wenn es Gurte gäbe.'],
  accel: ['Ist hier irgendwo eine Rakete gestartet?', 'Mein Toupet ist hinten eingestiegen.', 'Langsam! Der Fahrplan ist nicht die Formel 1.', 'Ich habe gerade kurz die Zukunft gesehen.'],
  curve: ['Ich kenne meinen Sitznachbarn jetzt sehr gut.', 'Links, rechts, mir ist schlecht.', 'Auf dem Jahrmarkt kostet so was fünf Euro.', 'Meine Einkäufe sind umgestiegen.'],
  speed: ['Fliegen wir gleich ab?', 'Das Schild sagte langsamer. Ich habe es noch gelesen, knapp.', 'Mein Hund hat gerade gebetet.', 'Haben Sie es eilig, oder ist das Ihr Charakter?'],
  curb: ['Der Bordstein war vorher auch schon da.', 'Hoppla. War das ein Gehweg?', 'Meine Bandscheibe lässt grüßen.'],
  crash: ['Das zahlt aber die Versicherung, oder?', 'Ich steige beim nächsten Mal wieder aufs Rad um.', 'So lernt man Leute kennen.', 'War das ein Parkversuch?'],
  red: ['Rot ist auch nur eine Meinung, was?', 'Die Ampel war so rot wie mein Kopf gerade.'],
  late: ['Ich bin in der Zwischenzeit gealtert.', 'Meine Kinder sind inzwischen ausgezogen.', 'Pünktlich wie die Maurer. Nur anders.'],
  good: ['Butterweich. Ich wäre fast eingeschlafen.', 'So fährt nur, wer Busse liebt.', 'Ich fahre gleich noch eine Runde mit.', 'Mein Kaffee ist noch in der Tasse. Respekt!', 'Zehn von zehn Sitzpolstern!'],
  stopgood: ['Auf den Zentimeter! Haben Sie ein Lineal dabei?', 'Perfekt gehalten. Direkt vor meinen Füßen.'],
  stopbad: ['Ist das noch die Haltestelle oder schon der Nachbarort?', 'Ein kleiner Schritt für den Bus, ein großer für mich.'],
  missed: ['Das war meine Haltestelle! Tschüss, Haltestelle.', 'Ich winke dann mal meiner Haustür.'],
  dark: ['Licht wäre schön. Ich sehe nur Schwarz.', 'Fahren wir nach Gehör?'],
  wiper: ['Sehen Sie überhaupt etwas? Scheibenwischer!', 'Die Scheibe ist nass. Nur so als Tipp.'],
  horn: ['Tröööt! Das weckt sogar meinen Mann.', 'Hupen Sie noch mal? Das war lustig.'],
  rain: ['Im Bus ist es wenigstens trocken.', 'Ich habe den Schirm natürlich zu Hause.'],
  ticketbad: ['Das ist nicht mein Ticket.', 'Knapp daneben. Ich wollte ein anderes.'],
  changebad: ['Moment, da stimmt was mit dem Wechselgeld nicht.', 'Rechnen war nicht Ihr Lieblingsfach, oder?'],
  doors: ['Sauna oder Kühlschrank? Die Tür ist noch offen.'],
  ped: ['Hey! Zebrastreifen sind keine Deko!'],
};
