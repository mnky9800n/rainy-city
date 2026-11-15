"use strict";
// The building. Every still is rendered from one 3D model of the library
// (tools/library-scene/plan.js), four views per spot at 90 degrees each, and
// hotspots.js holds where each clickable thing landed in each view. This file
// says what those things do, and what you're told when you arrive.

const SPOTS = {
  plaza:    { mix: "outside" },
  porch:    { mix: "porch" },
  lobby:    { mix: "lobby" },
  lisa:     { mix: "lobby", fixed: true, leave: ["lobby", "n"], mapAs: "lobby" },
  hall:     { mix: "hall" },
  office:   { mix: "office" },
  stacks:   { mix: "stacks" },
  bookcase: { mix: "stacks", fixed: true, leave: ["stacks", "n"], mapAs: "stacks", back: ["stacks", "s"] },
  secret:   { mix: "secret" },
  news:     { mix: "news" },
  reading:  { mix: "reading" },
};

// What you're told when you arrive at a view.
const SAY = {
  plaza_n: () => S.finale ? "The library. Lisa is still in there, and she'll be in there tomorrow too." : "The Rainy City Public Library, lit up in the rain. It stays open late.",
  plaza_e: "Lamp posts down the side of the plaza. One car parked on the street, and nobody in it.",
  plaza_s: "The street back into the city. Out past the roofs, the radio tower blinks red.",
  plaza_w: "The bus shelter and the trees. Nobody is waiting for the bus.",
  porch_n: "The front doors. There's an OPEN sign hanging on the glass.",
  porch_e: "The timber wall beside the doors, and the after-hours book return.",
  porch_s: "Back down the steps to the plaza and the fountain.",
  porch_w: "The glass front of the library, lit up like a fish tank.",
  lobby_n: () => S.finale ? "Lisa is at the desk, writing today's line in the Record." : "The circulation desk. Lisa is behind it, like she's been expecting you.",
  lobby_w: "The card catalog, and past it the stair hall. The catalog is all on paper, because Lisa said no.",
  lobby_e: "The staff terminal, and the way through to the great hall. Books on every wall in there, all the way up.",
  lobby_s: "The front doors, the notice board, and a framed floor directory by the door.",
  hall_n: "The stairs go up along the glass to the reading room.",
  hall_w: "The new books, face out against the glass so people walking past can see them.",
  hall_s: "A payphone, a drinking fountain, the restroom, and a door marked STAFF.",
  hall_e: () => S.finale ? "Back into the lobby. Lisa is writing in the Record." : "Back into the lobby. Lisa is at the desk, keeping an eye on you.",
  office_s: "Lisa's desk, under the window. It's tidier than you'd think.",
  office_e: "A cork board covered in clippings and red string. Lisa has been busy.",
  office_w: "A bookshelf with a record player on it, and a steel safe set in among the books.",
  office_n: "The door back out to the stair hall, and the coat rack.",
  stacks_n: () => S.open ? "At the far end of the aisle, the old oak bookcase is standing open." : "The great hall. At the end of the aisle there's an old oak bookcase that doesn't match anything else in here.",
  stacks_e: "Reading tables under the skylight, and the newspapers at the far end of the hall.",
  stacks_s: "Shelves to the ceiling, and a cart of returns nobody has put back yet.",
  stacks_w: "Back through to the lobby. The reading room balcony looks down from up above it.",
  bookcase: () => S.open ? "The oak bookcase has swung out on hidden hinges. There's a lamp on in the room behind it." : "The oak bookcase. One shelf of plain leather books at eye level, each with a single word on the spine.",
  secret_n: "A small room nobody was meant to find. There's a glass case on a lectern, and the lamp is on.",
  secret_e: "Ledgers, floor to ceiling, every one labelled by hand.",
  secret_s: "The way back out, through the gap where the bookcase was.",
  secret_w: "A writing desk under a little window. The candle has burned down a long way.",
  news_e: "Today's papers on their poles, and the magazines. The Gazette is on top.",
  news_n: "The microfiche reader. It hums when you get close to it.",
  news_s: "The photocopier and the returns. It smells like warm toner in here.",
  news_w: "Back down the great hall to the stacks. Rain is drumming on the skylight the whole way.",
  reading_n: "The top of the stairs. Rain on the glass, all the way down.",
  reading_e: "The reading room. Green lamps on every table, and a ledger open on the nearest one. Past the balcony, rain is drumming on the great hall's skylight.",
  reading_s: "The plaza, one floor down. The fountain looks small from here.",
  reading_w: "An old globe and a map case against the glass.",
};

// The still for a view, where it depends on the story.
const IMG = {
  stacks_n: () => (S.open ? "stacks_n_open" : "stacks_n"),
  bookcase: () => (S.open ? "bookcase_open" : "bookcase"),
};

// What each thing in the model does. `only` limits it to some spots, so the
// fountain seen from upstairs doesn't take your coin.
const OUTSIDE = ["plaza", "porch"];
const OBJECTS = {
  "go:porch:n": { go: ["porch", "n"] },
  "go:plaza:s": { go: ["plaza", "s"], c: "back" },
  "go:lobby:n": { go: ["lobby", "n"] },
  "go:porch:s": { go: ["porch", "s"] },
  "go:hall:w": { go: ["hall", "w"] },
  "go:lobby:e": { go: ["lobby", "e"] },
  "go:stacks:e": { go: ["stacks", "e"] },
  "go:lobby:w": { go: ["lobby", "w"] },
  "go:news:e": { go: ["news", "e"] },
  "go:stacks:w": { go: ["stacks", "w"] },
  "go:reading:e": { go: ["reading", "e"] },
  "go:hall:n": { go: ["hall", "n"] },
  "go:office:s": { act: "officeDoor", c: "fwd" },
  "go:bookcase": { go: ["bookcase"] },
  "go:secret:n": { go: ["secret", "n"] },
  "go:stacks:s": { go: ["stacks", "s"] },
  stairs: { go: ["reading", "e"], only: ["hall"] },
  railing: { go: ["hall", "e"], c: "back", only: ["reading"] },

  fountain: { act: "fountain", only: OUTSIDE, else: "The fountain, out on the plaza. It's running, like it always is." },
  lamppost: { say: "The lamp buzzes. There'd be moths, if it ever stopped raining.", only: OUTSIDE },
  bench: { act: "bench", only: OUTSIDE },
  tree: { say: "A round tree in a planter, clipped into a ball. It's the greenest thing in the city.", only: OUTSIDE },
  busstop: { say: "Route 7. The timetable says the next bus is in twelve minutes. It has said that since 1994.", only: OUTSIDE },
  car: { say: "An old sedan. The windows are fogged up on the inside.", only: OUTSIDE },
  tower: { say: "The radio tower, 99.7FM. Jennifer is up there most nights, on the air until late." },
  returnslot: { act: "returnSlot", only: ["porch"] },
  skylight: { say: "Rain on the skylight, way up over the shelves. You hear every drop of it.", only: ["stacks", "news", "reading"] },

  lisa: { act: "lisa", c: "hand" },
  desk: { act: "stamp", only: ["lobby"] },
  stamp: { act: "stamp", only: ["lobby"] },
  deskmac: { say: "The circulation system. The list of overdue books on it is very long.", only: ["lobby"] },
  catalog: { act: "drawers", only: ["lobby"] },
  terminal: { act: "terminal", only: ["lobby"] },
  directory: { act: "directory", only: ["lobby"] },
  notice: { act: "noticeBoard", only: ["lobby"] },
  umbrellas: { say: "Four umbrellas. Nobody has come back for any of them, and nobody ever will. It's that kind of city.", only: ["lobby"] },
  radioposter: { say: "Rainy City Radio, 99.7FM. Jennifer, weeknights, till late. Somebody has drawn a little lightning bolt on it in biro.", only: ["lobby"] },
  cinemaposter: { say: "The Star Cinema. Midnight double bill. It doesn't say what's showing. It never does.", only: ["lobby"] },

  newbooks: { act: "newBooks", only: ["hall"] },
  oldphoto: { say: "The library in an old photograph, from before the fountain. It's raining in the picture too.", only: ["hall"] },
  payphone: { act: "payphone", only: ["hall"] },
  drink: { act: "drink", only: ["hall"] },
  wc: { say: "Locked. Lisa locks the restroom at nine, and she doesn't make exceptions.", only: ["hall"] },

  officedesk: { say: "Lisa's desk. A blotter, a pen, and a list in her handwriting that just says “things.”", only: ["office"] },
  lisamac: { say: "Lisa's own computer. It's switched off, and you get the feeling it should stay that way.", only: ["office"] },
  radio: { act: "radio", only: ["office"] },
  typewriter: { act: "typewriter", only: ["office"] },
  mug: { say: "Cold tea, with the bag still in it.", only: ["office"] },
  corkboard: { act: "corkboard", only: ["office"] },
  filing: { say: "Locked. The label on the top drawer says 1994, in Lisa's handwriting.", only: ["office"] },
  safe: { act: "safe", only: ["office"] },
  record: { act: "record", only: ["office"] },
  coatrack: { say: "Lisa's cardigan and a big black umbrella. Both still dripping from this morning.", only: ["office"] },

  shelves: { act: "randomBook", only: ["stacks", "bookcase"] },
  cart: { act: "randomBook", only: ["stacks"] },
  oakcase: { act: "shelf", only: ["bookcase"] },
  lectern: { act: "lectern", only: ["secret"] },
  seclamp: { say: "A brass lamp. Somebody has been keeping it on.", only: ["secret"] },
  ledgers: { act: "ledgers", only: ["secret"] },
  photo: { act: "photo", only: ["secret"] },
  candle: { say: "The candle is cold. It went out a long time ago.", only: ["secret"] },

  gazette: { act: "gazette", only: ["news"] },
  magazines: { act: "magazine", only: ["news"] },
  fiche: { act: "fiche", only: ["news"] },
  copier: { act: "copier", only: ["news"] },
  magcart: { say: "Magazines waiting to go back out. Most of them are about other places.", only: ["news"] },
  spinner: { act: "spinner", only: ["news"] },
  bucket: { say: "A bucket under the skylight, half full. Plink. Lisa empties it twice a day and says she likes the sound.", only: ["stacks", "news"] },
  cat: { say: "A grey cat, asleep on the reading table. The flyer in the lobby says Dewey is lost. Dewey does not look lost.", only: ["stacks", "news"] },
  newsclock: { say: "The clock in here is five minutes fast. Lisa says it's to get people out on time.", only: ["news"] },

  ledger: { act: "ledger", only: ["reading"] },
  clock: { say: "A quarter past closing time, if there were one. Nobody winds it, and it keeps good time anyway.", only: ["reading"] },
  lamps: { say: "The lamp on table 5 flickers. Lisa says it always has.", only: ["reading"] },
  globe: { act: "globe", only: ["reading"] },
  mapcase: { act: "mapCase", only: ["reading"] },
  framedmap: { say: "A map of Rainy City from before the rain. The river is drawn a lot thinner.", only: ["reading"] },
  armchair: { act: "armchair", only: ["reading"] },
};

// The floor directory, drawn from the model's own plan (metres).
const MAP = {
  rooms: [
    { floor: "ground", name: "Stair hall", x: 0, y: 0, w: 6.6, h: 7.8 },
    { floor: "ground", name: "Office", x: 0, y: 7.8, w: 4.6, h: 4.2 },
    { floor: "ground", name: "WC", x: 4.6, y: 7.8, w: 2, h: 4.2 },
    { floor: "ground", name: "Lobby", x: 6.6, y: 0, w: 7.8, h: 12 },
    { floor: "ground", name: "Great hall", x: 14.4, y: 0, w: 15.6, h: 12 },
    { floor: "ground", name: "?", x: 16.4, y: -4.6, w: 3.8, h: 4.6, hidden: () => S.open },
    { floor: "ground", name: "Porch", x: 8.4, y: 12, w: 4.2, h: 2.4, outside: true },
    { floor: "ground", name: "Plaza", x: 2, y: 15, w: 17, h: 4, outside: true },
    { floor: "up", name: "Reading room", x: 0, y: 0, w: 14.4, h: 12 },
    { floor: "up", name: "Great hall (below)", x: 14.4, y: 0, w: 15.6, h: 12, outside: true },
  ],
  dots: {
    plaza: { x: 10.5, y: 17 }, porch: { x: 10.5, y: 13.4 }, lobby: { x: 10.5, y: 8.6 }, hall: { x: 3.6, y: 4.6 },
    office: { x: 2.3, y: 9.9 }, stacks: { x: 18.3, y: 6 }, secret: { x: 18.3, y: -1.5 },
    news: { x: 26, y: 6 }, reading: { x: 4, y: 3.6, floor: "up" },
  },
  view: "-1 -6 32 26",
};

// Hotspots for the view you're looking at, from the model plus OBJECTS.
function hotFor(key) {
  // Close-ups you walked up to have a strip along the bottom to step back.
  const back = SPOTS[S.spot] && SPOTS[S.spot].back ? [{ r: [0, 88, 100, 100], go: SPOTS[S.spot].back, c: "back" }] : [];
  return back.concat((HOTSPOTS[val(IMG[key] || key)] || []).map(([id, r]) => {
    if (key === "lisa") return { r: [0, 0, 100, 100], act: "lisa", c: "hand" };
    const o = OBJECTS[id];
    if (!o) return null;
    if (o.only && !o.only.includes(S.spot)) return o.else ? { r, say: o.else } : null;
    return Object.assign({ r }, o);
  }).filter(Boolean));
}

const VIEWS = new Proxy({}, {
  get: (_, key) => (HOTSPOTS[key] || IMG[key] ? { img: () => val(IMG[key] || key), say: SAY[key], hot: () => hotFor(key) } : undefined),
});
