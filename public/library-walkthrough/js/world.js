"use strict";
// The building. Each spot has four views, one per compass facing, except the
// fixed close-ups (Lisa at the desk, the oak bookcase). Hotspots are
// [x0, y0, x1, y1] in percent of the frame, measured off the stills. The
// outer 7% of a rotating view is kept clear for turning.
//
// A hotspot does one of: go: [spot, face] to walk; say: a caption; act: a
// function name in story.js. `if` hides it until it's true.

const SPOTS = {
  plaza:    { mix: "outside" },
  porch:    { mix: "porch" },
  lobby:    { mix: "lobby" },
  lisa:     { mix: "lobby", fixed: true, leave: ["lobby", "n"], mapAs: "lobby" },
  hall:     { mix: "hall" },
  office:   { mix: "office" },
  stacks:   { mix: "stacks" },
  bookcase: { mix: "stacks", fixed: true, leave: ["stacks", "n"] },
  secret:   { mix: "secret" },
  news:     { mix: "news" },
  reading:  { mix: "reading" },
};

const VIEWS = {
  // ---- Outside --------------------------------------------------------------
  plaza_n: { img: "plaza_n",
    say: () => S.finale ? "The library. Lisa is still in there, and she'll be in there tomorrow too." : "The Rainy City Public Library. Every light in it is on.",
    hot: [
      { r: [38, 50, 70, 86], act: "fountain" },
      { r: [28, 18, 74, 52], go: ["porch", "n"] },
      { r: [9, 28, 16, 70], say: "The lamp buzzes. There'd be moths, if it ever stopped raining." },
    ] },
  plaza_e: { img: "plaza_e", say: "Lamp posts down the side of the plaza. One car parked on the street, and nobody in it.",
    hot: [
      { r: [20, 40, 37, 52], say: "An old sedan. The windows are fogged up on the inside." },
      { r: [10, 5, 22, 72], say: "This one flickers. It has flickered for as long as anyone can remember." },
      { r: [73, 48, 93, 96], act: "bench" },
      { r: [62, 12, 82, 48], say: "A round tree in a planter, clipped into a ball. It's the greenest thing in the city." },
    ] },
  plaza_s: { img: "plaza_s", say: "The street back into the city. Out past the roofs, the radio tower blinks red.",
    hot: [
      { r: [43, 5, 53, 50], say: "The radio tower, 99.7FM. Jennifer is up there most nights, on the air until late." },
      { r: [30, 55, 70, 95], say: "The road home. It can wait." },
    ] },
  plaza_w: { img: "plaza_w", say: "The bus shelter and the trees. Nobody is waiting for the bus.",
    hot: [
      { r: [66, 38, 88, 57], say: "Route 7. The timetable says the next bus is in twelve minutes. It has said that since 1994." },
      { r: [9, 20, 18, 65], say: "Another lamp post, another puddle under it." },
    ] },

  porch_n: { img: "porch_n", say: "The front doors. Warm light inside, and a sign on the glass that says CLOSED.",
    hot: [
      { r: [52, 28, 61, 37], say: "CLOSED, says the sign. But the door isn't locked." },
      { r: [35, 20, 75, 82], go: ["lobby", "n"] },
    ] },
  porch_e: { img: "porch_e", say: "The timber wall, and the after-hours book return.",
    hot: [{ r: [50, 40, 64, 53], act: "returnSlot" }] },
  porch_s: { img: "porch_s", say: "Back down the steps to the plaza and the fountain. The city is out there somewhere behind the rain.",
    hot: [{ r: [20, 40, 80, 98], go: ["plaza", "s"] }] },
  porch_w: { img: "porch_w", say: "The glass front of the library, lit up like a fish tank.",
    hot: [{ r: [20, 15, 93, 70], say: "Through the glass you can see the stairs and the new books. Nobody is reading them." }] },

  // ---- Lobby -----------------------------------------------------------------
  lobby_n: { img: "lobby_n",
    say: () => S.finale ? "Lisa is at the desk, writing today's line in the Record." : "The circulation desk. Lisa is behind it, like she's been expecting you.",
    hot: [
      { r: [40, 26, 56, 62], act: "lisa" },
      { r: [62, 44, 76, 62], say: "The circulation system. The list of overdue books on it is very long." },
      { r: [14, 62, 93, 96], act: "stamp" },
    ] },
  lobby_w: { img: "lobby_w", say: "The card catalog. It's all on paper, because Lisa said no.",
    hot: [
      { r: [30, 8, 93, 100], act: "drawers" },
      { r: [7, 15, 29, 70], go: ["hall", "w"] },
    ] },
  lobby_e: { img: "lobby_e", say: "The staff terminal. Past it, the stacks.",
    hot: [
      { r: [41, 26, 60, 62], act: "terminal" },
      { r: [10, 6, 93, 26], go: ["stacks", "n"] },
      { r: [7, 26, 30, 70], go: ["stacks", "n"] },
      { r: [64, 26, 93, 50], go: ["stacks", "n"] },
    ] },
  lobby_s: { img: "lobby_s", say: "The doors you came in by. A notice board, and a door with frosted glass: Lisa's office.",
    hot: [
      { r: [66, 18, 81, 41], act: "noticeBoard" },
      { r: [81, 20, 93, 62], act: "officeDoor" },
      { r: [24, 14, 60, 60], go: ["porch", "s"] },
      { r: [7, 15, 22, 65], say: "Large print, and the local history shelf. Most of local history is about rain." },
    ] },
  lisa: { img: "lisa",
    hot: [{ r: [0, 0, 100, 100], act: "lisa" }] },

  // ---- Stair hall ------------------------------------------------------------
  hall_w: { img: "hall_w", say: "The stairs go up along the glass to the reading room.",
    hot: [
      { r: [60, 8, 93, 75], go: ["reading", "e"] },
      { r: [7, 10, 55, 72], say: "The plaza through the glass. The fountain looks lonely from in here." },
    ] },
  hall_n: { img: "hall_n", say: "A payphone, a drinking fountain and the restrooms. Every library has this corner.",
    hot: [
      { r: [17, 20, 27, 42], act: "payphone" },
      { r: [29, 38, 41, 63], act: "drink" },
      { r: [44, 16, 74, 50], say: "Both doors are locked. Lisa locks them at nine, and she doesn't make exceptions." },
      { r: [78, 44, 93, 56], say: "A bench for people waiting to be picked up. Nobody's coming for you." },
    ] },
  hall_s: { img: "hall_s", say: "The new books, face out by the window so people walking past can see them.",
    hot: [
      { r: [44, 38, 86, 68], act: "newBooks" },
      { r: [7, 10, 40, 72], say: "Rain on the glass, and the fountain going on the other side of it." },
    ] },
  hall_e: { img: "hall_e", say: "Back toward the lobby and the desk.",
    hot: [
      { r: [7, 22, 26, 85], say: "The backs of the catalog cabinets. Somebody stuck chewing gum here a long time ago." },
      { r: [26, 20, 93, 62], go: ["lobby", "e"] },
    ] },

  // ---- Lisa's office ---------------------------------------------------------
  office_s: { img: "office_s", say: "Lisa's desk. It's tidier than you'd think.",
    hot: [
      { r: [18, 40, 33, 63], say: "Lisa's own computer. It's switched off, and you get the feeling it should stay that way." },
      { r: [36, 44, 47, 56], act: "radio" },
      { r: [56, 46, 75, 59], act: "typewriter" },
      { r: [71, 59, 81, 71], say: "Cold tea, with the bag still in it." },
      { r: [35, 10, 75, 40], say: "The window looks out over the side of the plaza. Rain, and then more rain." },
    ] },
  office_e: { img: "office_e", say: "A cork board covered in clippings and red string. Lisa has been busy.",
    hot: [
      { r: [9, 8, 52, 62], act: "corkboard" },
      { r: [76, 25, 93, 95], say: "Locked. The label on the top drawer says 1994, in Lisa's handwriting." },
    ] },
  office_w: { img: "office_w", say: "A bookshelf with a record player on it, and a steel safe set into the wall between the books.",
    hot: [
      { r: [47, 26, 59, 49], act: "safe" },
      { r: [60, 32, 78, 49], act: "record" },
      { r: [7, 5, 30, 40], say: "Rain on the office window." },
    ] },
  office_n: { img: "office_n", say: "The office door. Lisa's cardigan is on the coat rack, still wet.",
    hot: [
      { r: [36, 12, 59, 82], go: ["lobby", "n"] },
      { r: [15, 12, 33, 88], say: "Lisa's cardigan and a big black umbrella. Both still dripping from this morning." },
      { r: [68, 21, 82, 39], say: "A lighthouse somewhere dry. Lisa has never said where." },
    ] },

  // ---- Stacks ----------------------------------------------------------------
  stacks_n: { img: "stacks_n",
    say: () => S.open ? "At the far end of the aisle, the old oak bookcase is standing open." : "The stacks. At the end of the aisle there's an old oak bookcase that doesn't match anything else in here.",
    hot: [
      { r: [40, 14, 62, 58], go: ["bookcase"] },
      { r: [7, 10, 38, 95], say: "Science, 500 to 599. The weather books are down at the end." },
      { r: [64, 10, 93, 95], say: "Technology, 600s. A whole shelf on waterproofing." },
    ] },
  stacks_s: { img: "stacks_s", say: "Back down the aisle to the lobby.",
    hot: [{ r: [33, 18, 67, 62], go: ["lobby", "s"] }] },
  stacks_e: { img: "stacks_e", say: "A doorway into the periodicals room. Newspapers on poles, and a microfiche reader in the corner.",
    hot: [{ r: [20, 12, 80, 72], go: ["news", "e"] }] },
  stacks_w: { img: "stacks_w", say: "Shelves, and a cart of returns nobody has put back yet.",
    hot: [
      { r: [18, 38, 48, 96], act: "randomBook" },
      { r: [50, 4, 93, 96], act: "randomBook" },
    ] },

  bookcase: { img: () => (S.open ? "bookcase_open" : "bookcase"),
    say: () => S.open ? "The oak bookcase has swung out on hidden hinges. There's a lamp on in the room behind it." : "The oak bookcase. One shelf of plain leather books at eye level, each with a single word on the spine.",
    hot: () => S.open
      ? [ { r: [55, 17, 69, 73], go: ["secret", "n"] },
          { r: [0, 86, 100, 100], go: ["stacks", "s"], c: "back" } ]
      : [ { r: [30, 14, 70, 72], act: "shelf" },
          { r: [0, 86, 100, 100], go: ["stacks", "s"], c: "back" } ] },

  // ---- The room behind the bookcase -----------------------------------------
  secret_n: { img: "secret_n", say: "A small room nobody was meant to find. There's a glass case on a lectern, and the lamp is on.",
    hot: [
      { r: [36, 30, 66, 82], act: "lectern" },
      { r: [67, 28, 80, 58], say: "A brass lamp. Somebody has been keeping it on." },
      { r: [40, 2, 72, 10], say: "A skylight, and rain on it. You must be right under the roof of the timber block." },
    ] },
  secret_e: { img: "secret_e", say: "Ledgers, floor to ceiling, every one labelled by hand.",
    hot: [{ r: [7, 4, 93, 96], act: "ledgers" }] },
  secret_s: { img: "secret_s", say: "The way back out, through the gap where the bookcase was.",
    hot: [{ r: [28, 8, 64, 82], go: ["stacks", "s"] }] },
  secret_w: { img: "secret_w", say: "A writing desk under a little window. The candle has burned down a long way.",
    hot: [
      { r: [54, 33, 69, 51], act: "photo" },
      { r: [21, 28, 33, 72], say: "The candle is cold. It went out a long time ago." },
      { r: [30, 0, 52, 13], say: "Rain on a tiny window. You can't tell what it looks out on." },
    ] },

  // ---- Periodicals -----------------------------------------------------------
  news_e: { img: "news_e", say: "Today's papers on their poles, and the magazines. The Gazette is on top.",
    hot: [
      { r: [7, 20, 31, 74], act: "gazette" },
      { r: [42, 62, 78, 86], act: "magazine" },
      { r: [58, 12, 93, 60], act: "magazine" },
    ] },
  news_n: { img: "news_n", say: "The microfiche reader. It hums when you get close to it.",
    hot: [
      { r: [25, 26, 61, 56], act: "fiche" },
      { r: [7, 5, 37, 47], say: "It's raining harder on this side of the building." },
    ] },
  news_s: { img: "news_s", say: "The photocopier and the returns. It smells like warm toner in here.",
    hot: [
      { r: [8, 30, 31, 66], act: "copier" },
      { r: [37, 34, 61, 56], say: "Magazines waiting to go back out. Most of them are about other places." },
      { r: [76, 28, 91, 64], act: "spinner" },
    ] },
  news_w: { img: "news_w", say: "The way back to the stacks.",
    hot: [
      { r: [31, 14, 63, 62], go: ["stacks", "w"] },
      { r: [71, 13, 80, 24], say: "The clock in here is five minutes fast. Lisa says it's to get people out on time." },
      { r: [7, 50, 30, 85], say: "A green banker's lamp, left on for nobody." },
    ] },

  // ---- Upstairs --------------------------------------------------------------
  reading_e: { img: "reading_e", say: "The reading room. Green lamps on every table, and a ledger open on the nearest one.",
    hot: [
      { r: [49, 64, 75, 88], act: "ledger" },
      { r: [70, 25, 78, 33], say: "A quarter past closing. Nobody winds it, and it keeps good time anyway." },
      { r: [50, 45, 60, 64], say: "The lamp on table 5 flickers. Lisa says it always has." },
      { r: [7, 10, 40, 50], say: "Rain on the skylight and down the glass. Up here you hear all of it." },
    ] },
  reading_w: { img: "reading_w", say: "The stairs back down.",
    hot: [{ r: [28, 45, 72, 98], go: ["hall", "e"] }] },
  reading_n: { img: "reading_n", say: "An old globe, a map case and a framed map of the city.",
    hot: [
      { r: [11, 14, 31, 62], act: "globe" },
      { r: [43, 40, 81, 63], act: "mapCase" },
      { r: [56, 4, 89, 36], say: "A map of Rainy City from before the rain. The river is drawn a lot thinner." },
    ] },
  reading_s: { img: "reading_s", say: "The plaza, one floor down. The fountain looks small from here.",
    hot: [
      { r: [7, 5, 77, 78], say: "From up here you can see the whole plaza. There's nobody out in it." },
      { r: [78, 48, 93, 92], act: "armchair" },
    ] },
};

// The floor directory. Ground floor and upper floor share a coordinate box.
const MAP = {
  rooms: [
    { floor: "ground", name: "Stair hall", x: 0, y: 0, w: 22, h: 26 },
    { floor: "ground", name: "Office", x: 0, y: 26, w: 22, h: 14 },
    { floor: "ground", name: "Lobby", x: 22, y: 0, w: 26, h: 40 },
    { floor: "ground", name: "Stacks", x: 48, y: 0, w: 26, h: 40 },
    { floor: "ground", name: "Periodicals", x: 74, y: 0, w: 26, h: 40 },
    { floor: "ground", name: "?", x: 55, y: -12, w: 12, h: 11, hidden: () => S.open },
    { floor: "ground", name: "Porch", x: 28, y: 40, w: 14, h: 6, outside: true },
    { floor: "ground", name: "Plaza", x: 14, y: 48, w: 42, h: 14, outside: true },
    { floor: "up", name: "Reading room", x: 0, y: 0, w: 48, h: 40 },
    { floor: "up", name: "(open to below)", x: 48, y: 0, w: 52, h: 40, outside: true },
  ],
  dots: {
    plaza: { x: 35, y: 55 }, porch: { x: 35, y: 43 }, lobby: { x: 35, y: 20 }, hall: { x: 11, y: 13 },
    office: { x: 11, y: 33 }, stacks: { x: 61, y: 22 }, bookcase: { x: 61, y: 4 }, secret: { x: 61, y: -6 },
    news: { x: 87, y: 20 }, reading: { x: 24, y: 20, floor: "up" },
  },
};
