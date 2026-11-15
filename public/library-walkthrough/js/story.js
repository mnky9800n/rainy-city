"use strict";
// What happens. Two acts: Lisa's missing Record of the Rain, and then the
// Followers of Baal, who were in Rainy City the week the rain started and are
// back now. The rain started on Wednesday 16 November 1994; today, 15
// November 2026, is day 11,688 and the anniversary of the last dry day.

const flag = (k) => { if (!S[k]) { S[k] = true; save(); setInv(); } };

// ---------------------------------------------------------------------------
// Lisa.

const leave = () => go("lobby", "n", "quiet");

async function talkLisa() {
  await go("lisa", null, "quiet");
  if (!S.talked) return intro1();
  if (S.book && !S.done) return ending1();
  if (S.blackbook && !S.finale) return finale1();
  if (S.news && !S.a2talk) return act2_1();
  if (S.fiche21 && S.a2talk && !S.key) return key1();
  dialog(hint(), [["Remind me what I'm after", remind], ["Thanks", leave]]);
}

const intro1 = () => dialog("You're dripping on my floor. That's fine, everyone does on a night like this.", [["Hello, Lisa", intro2]]);
const intro2 = () => dialog("I need a favour, and I don't ask for a lot of them. The Record of the Rain has gone missing from the reading room upstairs.", [["What is it?", intro3]]);
const intro3 = () => dialog("It's a logbook. Somebody has written one line in it every single day since the rain started, and that is a lot of days, and not one of them got skipped.",
  [["Why don't you look yourself?", introWhy], ["Where do I start?", intro4]]);
const introWhy = () => dialog("I have a desk to keep. And honestly, I want to see what you're made of.", [["Where do I start?", intro4]]);
const intro4 = () => dialog("Start where I would start, at the card catalog on my left. It's all still on paper, because when the city offered to digitise it I said no.", [["I'll find it", intro5]]);
const intro5 = () => dialog("Bring it back to this desk when you find it. And don't fold the pages.", [["Leave", () => { flag("talked"); leave(); }]]);

function remind() {
  if (S.finale) return dialog("Jennifer. The tower. Tomorrow. I don't know how to say it any plainer than that.", [["Thanks", leave]]);
  if (S.done) return dialog("The Followers of Baal. They were here the week the rain started, and they're back. I want to know what they left behind.", [["Thanks", leave]]);
  dialog("The Record of the Rain. A logbook, one line a day since the rain started. It was on its stand in the reading room, and now it isn't.", [["Thanks", leave]]);
}

function hint() {
  if (!S.card) return "Go to the catalog and open drawer R. Every book in this building has a card, even the ones that aren't where they belong.";
  if (!S.ledger) return "The card tells you where it was kept. The stairs are in the hall past the catalog, along the glass.";
  if (!S.found) return S.login
    ? "You got into the terminal, so ask it. Type FIND and then what you're looking for."
    : "Yes, I read the ledger, and I know the handwriting too. Think about what the city wanted to do to my catalog.";
  if (!S.open) return "You read the clipping, so you know what the weather did that first morning. It happened in an order, and the order matters.";
  if (!S.book) return "You found the room. Good. The case is shelved like everything else in here, by its number.";
  if (!S.news) return "Have you seen today's Gazette? It's with the newspapers, at the far end of the great hall.";
  if (!S.fiche21) return "Microfiche, down at the far end of the great hall. Start with the week the rain began, and focus it properly or you'll read nothing.";
  if (!S.memo) return "H. was careful about everything except where she kept her notes. She used the staff terminal like a diary. Try DIR.";
  if (!S.blackbook) return "The safe is in my office, on the west wall. H. always called it the last dry day, like it was a holiday.";
  return "Go and find Jennifer.";
}

// Act one ends here.
const ending1 = () => dialog("You found it.", [["It was behind the oak case", ending2]]);
const ending2 = () => dialog("I know. I put it there.", [["You what?", ending3]]);
const ending3 = () => dialog("The city wanted to scan it a page at a time and put it on a server somewhere. So I moved it to the one place in this building where nobody with a scanner would think to look.", [["And the note? The clipping?", ending4]]);
const ending4 = () => dialog("I wrote the note and I left the clipping. I just wanted to know if anyone else cared enough to go looking for it. And you did.", [["Can I read it?", ending5]]);
const ending5 = () => { flag("done"); sfx.chime(); readRecord(ending6); };
const ending6 = () => dialog("Thank you. Before you go back out in the rain, have a look at today's Gazette, at the far end of the great hall. Then come and tell me what you think.",
  [["I'll look at the Gazette", leave], ["Fill in a reader card", () => { leave(); openSurvey(); }]]);

// Act two.
const act2_1 = () => dialog("You've been reading the Gazette. Jennifer, on the front page.", [["She saved her girlfriend?", act2_2]]);
const act2_2 = () => dialog("She did. She went down into the caverns under Bridge Street with her fists and came back up with her girlfriend. She still wouldn't give the paper her name.", [["The police say the cult is new", act2_3]]);
const act2_3 = () => dialog("The police are wrong. The Followers of Baal were here before. I was working here the week they first came, and it was the same week the rain started.", [["When was that?", act2_4]]);
const act2_4 = () => dialog(S.done
    ? "You've read the Record, so you know day one. Go and look at the microfiche for that week. The reader is at the far end of the great hall."
    : "The Record of the Rain knows the date. Find it first, and then go and look at the microfiche for that week.",
  [["I'll look", () => { flag("a2talk"); leave(); }]]);

const key1 = () => dialog("You found the black book on the microfiche. Somebody left it in our return slot, five days into the rain.", [["What happened to it?", key2]]);
const key2 = () => dialog("H. was head librarian then. She catalogued it and locked it in her safe, and as far as I know nobody has opened it since. The safe is in my office now.", [["Can I see it?", key3]]);
const key3 = () => dialog("Here's the key. H. never told anyone the combination, but she wrote everything down somewhere. And don't touch my records.",
  [["Thank you", () => { flag("key"); sfx.keys(); leave(); caption("Lisa's office key. The office is off the stair hall, the door marked STAFF."); }]]);

const finale1 = () => dialog("You opened H.'s safe.", [["There's a map, and a second sacrifice", finale2]]);
const finale2 = () => dialog("Read me the last page again.", [["“The second comes from the tower when the rain is thirty-two.”", finale3]]);
const finale3 = () => dialog("The rain turns thirty-two tomorrow. And there's only one tower in this city anyone would mean.", [["The radio tower", finale4]]);
const finale4 = () => dialog("Jennifer's tower. Somebody has to tell her, and I don't think it's going to be me. I have a desk to keep.", [["I'll go", finale5]]);
const finale5 = () => dialog("Take an umbrella. And come back and fill in a card for me when it's over.",
  [["To be continued", () => { flag("finale"); setInv(); sfx.minor(); leave(); setTimeout(toBeContinued, 700); }]]);

function toBeContinued() {
  closeup(`<div class="tbc">
    <div class="tbc-big">TO BE CONTINUED</div>
    <p>The rain turns thirty-two tomorrow. Jennifer is on the air tonight.</p>
    <p><a class="os9-link light" href="https://rcade.dev/games/streets-of-rainy-city" target="_blank" rel="noopener">Play Streets of Rainy City &rarr;</a></p>
    <p><span class="default-ring"><button class="os9-button" id="tbc-survey">Fill in a reader card</button></span></p>
  </div>`);
  stage.querySelector("#tbc-survey").onclick = () => { closeAll(); openSurvey(); };
}

// ---------------------------------------------------------------------------
// Things you carry.

const ITEMS = [
  { name: "The Record of the Rain", icon: "book-icon", has: () => S.book && !S.done, use: () => readRecord() },
  { name: "Office key", icon: "key-icon", has: () => S.key, use: () => caption("Lisa's office key, on a ring with a tiny brass umbrella.") },
  { name: "The black book", icon: "black-icon", has: () => S.blackbook && !S.finale, use: () => readBlackBook() },
];

// ---------------------------------------------------------------------------
// Act one: the Record of the Rain.

const CARDS = {
  A: ["818.6<br>AIK", "Selected Works &rsquo;26, vol.&nbsp;1", "Aiken, John M. Poetry, life stories, journals. Rainy City Publishing.", "On shelf. Not for loan."],
  B: ["551.447<br>CAV", "Caverns of Bridge Street, The", "A survey of the old storm drains and the caves they run into. With maps.", "Missing since 1994."],
  F: ["551.63<br>FRA", "Forecasts", "Frank. A thousand evenings of the same band of rain, each one described differently.", "Checked out by Frank."],
  G: ["599.5<br>GEO", "George and Gracie: An Incomplete Translation", "Notes on the whales west of the city, and what they might be saying.", "Missing pages 2 to 400."],
  J: ["791.44<br>JEN", "Trip Hop Until the Small Hours", "Jennifer. A log of the overnight stream on 99.7FM.", "On shelf."],
  K: ["796.815<br>KUN", "Kung Fu for Beginners", "Stances, strikes and how to fall down without getting hurt.", "Checked out by Jennifer. Renewed 14 times."],
  R: ["551.57<br>REC", "Record of the Rain, The", "Logbook. One line a day, begun the first day of the rain. Kept on its stand in the Reading Room, upper floor. See the reading room ledger.", "Not on shelf. Not for loan."],
  W: ["551.6<br>WEA", "Weather of Rainy City, The", "One page. It says &lsquo;rain.&rsquo;", "On shelf."],
};
const EMPTY = ["Every card in this drawer is in order. None of them is the one you want.",
  "Dust, and cards for books nobody has asked about since 1987.",
  "Somebody has filed a bus ticket in here. Lisa will not be pleased."];

function openDrawers() {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
  const cells = letters.map((l) => `<div class="drawer" data-l="${l}"><span class="label">${l}</span><span class="pull"></span></div>`).join("")
    + `<div class="drawer blank"><span class="pull"></span></div>`.repeat(4);
  const el = closeup(`<div class="drawers">${cells}</div>`);
  el.querySelectorAll(".drawer[data-l]").forEach((d) => (d.onclick = () => openCard(d.dataset.l)));
}
function openCard(l) {
  sfx.drawer();
  const c = CARDS[l];
  const body = c
    ? `<div class="call">${c[0]}</div><h3>${c[1]}</h3><p>${c[2]}</p><p class="red">Status: ${c[3]}</p>`
    : `<div class="call">${l}</div><h3>Drawer ${l}</h3><p>${EMPTY[l.charCodeAt(0) % EMPTY.length]}</p>`;
  closeup(`<div class="catalog-card">${body}<span class="hole"></span></div>`, openDrawers);
  if (l === "R" && !S.card) { flag("card"); caption("551.57 REC. That number is worth remembering."); }
}

function openLedger() {
  sfx.page();
  closeup(`<div class="paper">
    <div class="head">READING ROOM. PLEASE SIGN IN.</div>
    <p>Mon. Left my umbrella by the radiator. Is it still there? (M.)</p>
    <p>Tue. Fell asleep at table 3. Sorry. (J.)</p>
    <p>Wed. Lamp on table 5 flickers. Lisa says it has always flickered. (F.)</p>
    <p>Thu. The Record was on its stand at closing.</p>
    <p>Fri. Record moved for safekeeping. Staff: it's in the catalog on the terminal, just FIND it. The password is the thing I would not let the city do to my catalog.</p>
  </div>`);
  flag("ledger");
}

const SPINES = [["SNOW", "#5a6a78"], ["FOG", "#6d6a5c"], ["HAIL", "#4d5a3a"], ["MIST", "#7a7363"], ["DRIZZLE", "#3f5d6e"],
                ["SLEET", "#5b4a6b"], ["STORM", "#3b3550"], ["THUNDER", "#6b2f22"], ["RAIN", "#24405f"]];
const ORDER = ["FOG", "DRIZZLE", "STORM", "RAIN"];
function openShelf() {
  const books = SPINES.map(([w, c]) => `<div class="spine" data-w="${w}" style="background:linear-gradient(90deg, ${c}, ${c}cc 60%, #000a)"><span>${w}</span></div>`).join("");
  const el = closeup(`<div class="shelf">${books}</div>`);
  const pulled = [];
  el.querySelectorAll(".spine").forEach((s) => (s.onclick = () => {
    if (s.classList.contains("out")) return;
    s.classList.add("out");
    sfx.slide();
    pulled.push(s.dataset.w);
    const ok = ORDER.slice(0, pulled.length).every((w, i) => w === pulled[i]);
    if (!ok) {
      setTimeout(() => { el.querySelectorAll(".spine").forEach((x) => x.classList.remove("out")); sfx.thud(); }, 550);
      pulled.length = 0;
    } else if (pulled.length === ORDER.length) {
      flag("open");
      setTimeout(() => { el.remove(); sfx.creak(); setTimeout(() => redraw("slow"), 500); }, 600);
    }
  }));
}

// A row of number dials, for the lectern case and the office safe.
function dialLock(plate, code, onOpen) {
  const digits = code.split("").map(() => 0);
  const dials = digits.map((_, i) => `<div class="dial"><button data-i="${i}" data-d="1">&#9650;</button><div class="num" id="d${i}">0</div><button data-i="${i}" data-d="-1">&#9660;</button></div>`).join("");
  const el = closeup(`<div class="lock"><div class="plate">${plate}</div><div class="dials">${dials}</div></div>`);
  el.querySelectorAll(".dial button").forEach((b) => (b.onclick = () => {
    const i = +b.dataset.i;
    digits[i] = (digits[i] + +b.dataset.d + 10) % 10;
    el.querySelector("#d" + i).textContent = digits[i];
    sfx.click();
    if (digits.join("") === code) { sfx.unlock(); setTimeout(onOpen, 500); }
  }));
}

function openLectern() {
  if (S.book) return caption("The case is empty. You have the Record.");
  dialLock("SHELVED UNDER ITS NUMBER", "55157", () => {
    closeup(`<div class="paper" style="text-align:center">
      <div class="head">THE CASE IS OPEN</div>
      <p>A thick logbook in worn leather, warm from the lamp. The spine says nothing at all.</p>
      <p><span class="default-ring"><button class="os9-button" id="take">Take the Record</button></span></p></div>`);
    stage.querySelector("#take").onclick = () => {
      flag("book"); closeAll(); sfx.thud();
      caption("You have the Record of the Rain. Lisa will want it back.", 6000);
    };
  });
}

function readRecord(then) {
  sfx.page();
  const last = S.done ? `<p>Day 11,688. Rain. Somebody came looking for this book.</p>` : "";
  closeup(`<div class="spread">
    <div class="paper"><div class="head">THE RECORD OF THE RAIN</div>
      <p>Day 1. Wednesday 16 November 1994. Fog, then drizzle, then a storm. Then rain.</p>
      <p>Day 2. Rain.</p>
      <p>Day 3. Rain. Bought an umbrella.</p>
      <p>Day 40. Rain. The fountain overflowed.</p>
      <p>Day 365. One year. Rain.</p></div>
    <div class="paper"><div class="head">&nbsp;</div>
      <p>Day 4,018. Rain. The whales came in close.</p>
      <p>Day 7,306. Twenty years. Rain.</p>
      <p>Day 11,687. Rain. The city asked to scan this book.</p>${last}</div>
  </div>`, then);
}

// ---------------------------------------------------------------------------
// The staff terminal: a command-line catalog, H.'s old files, and the RainNet
// BBS archive.

const CATALOG = [
  { call: "551.57 REC", title: "Record of the Rain, The", author: "", tags: "RECORD RAIN LOGBOOK WEATHER",
    status: "NOT SHELVED", on: () => flag("found"),
    note: `LOCATION Behind the oak case, end of the stacks.

NOTE     The case answers to the weather of the
         first morning, taken down in the order
         it came. Clipping scanned below.
         (Only this one page. Don't tell L.)

-- Rainy City Gazette, 16 Nov 1994 -----------
"Fog at dawn. By eight, a drizzle. A storm by
 noon. Then rain, and it has not stopped."` },
  { call: "133.4 FOL", title: "[Untitled black book]", author: "", tags: "BAAL FOLLOWERS CULT SACRIFICE BLACK SATAN OCCULT",
    status: "NOT FOR LOAN. NOT FOR ANYONE.", on: () => flag("catbaal"),
    note: `DONOR    None. Left in the after-hours return
         slot, weekend of 19 Nov 1994.
LOCATION DIRECTOR'S SAFE (office)
NOTE     Catalogued by H. Do not request.` },
  { call: "551.447 CAV", title: "Caverns of Bridge Street, The", author: "", tags: "CAVERNS CAVES BRIDGE STREET DRAINS MAPS",
    status: "MISSING SINCE 1994", note: "NOTE     Last seen on the reading room map case." },
  { call: "818.6 AIK", title: "Selected Works '26, vol. 1", author: "Aiken, John M.", tags: "POETRY JOURNALS AIKEN SELECTED WORKS",
    status: "ON SHELF. NOT FOR LOAN.", note: "NOTE     The library copy stays at the desk." },
  { call: "551.63 FRA", title: "Forecasts", author: "Frank", tags: "WEATHER FORECAST FRANK",
    status: "CHECKED OUT (Frank)", note: "NOTE     Overdue since 2019. Frank says he's still using it." },
  { call: "796.815 KUN", title: "Kung Fu for Beginners", author: "", tags: "KUNG FU MARTIAL ARTS FIGHTING JENNIFER",
    status: "CHECKED OUT (Jennifer)", note: "NOTE     Renewed 14 times." },
  { call: "791.44 JEN", title: "Trip Hop Until the Small Hours", author: "Jennifer", tags: "RADIO MUSIC TRIP HOP JENNIFER 99.7",
    status: "ON SHELF", note: "" },
  { call: "599.5 GEO", title: "George and Gracie: An Incomplete Translation", author: "", tags: "WHALES GEORGE GRACIE",
    status: "MISSING PAGES 2-400", note: "" },
  { call: "391.44 UMB", title: "Umbrellas: A History", author: "", tags: "UMBRELLAS",
    status: "ON SHELF", note: "NOTE     The most borrowed book in the library." },
];
const FILES = {
  "README.TXT": "Staff terminal. Be kind to it, it's older than most of you.\nFIND to search, SHOW for a record, DIR and TYPE for files.\nL.",
  "HOURS.TXT": "Open every day, 9 till late.\nLate means when I say so.\nL.",
  "MEMO_94.TXT": `22 Nov 1994. To all staff.

The black book from the return slot is catalogued
at 133.4 FOL. It is in my safe and it is staying
there. Please don't ask me to open it.

I set the combination to the last dry day, because
I don't intend to ever forget it. Day, month, year,
two digits each.

H.`,
};
const BBS = [
  ["14 Nov 94", "SYSOP", "Welcome to RainNet. Two lines, 2400 baud. Be nice to each other."],
  ["15 Nov 94", "DRIZZLE_KID", "five weeks and no rain. my mom says they switched the fountain off. did anyone else hear singing under bridge st last night??"],
  ["15 Nov 94", "B4AL", "you will all get your rain."],
  ["16 Nov 94", "DRIZZLE_KID", "ok its raining. who is b4al"],
  ["17 Nov 94", "SYSOP", "B4AL's account was opened from the public terminal at the library. I've closed it. Please don't feed the weirdos."],
  ["21 Nov 94", "LIBRARIAN_H", "If anybody knows who returned a black book through our slot this weekend, please tell me. Nobody is in trouble. I just want to know."],
  ["30 Oct 26", "B4AL", "the rain turns 32. the second comes from the tower.\n\n[ This board was archived in 1997. This message has no business being here. ]"],
];

function openTerminal() {
  sfx.crt();
  const el = closeup(`<div class="crt"><div class="screen cli" id="scr"><pre id="out"></pre><form id="line"><span id="prompt"></span><input id="cmd" type="text" name="rcpl-command" autocomplete="off" autocapitalize="off" spellcheck="false" data-1p-ignore data-lpignore="true" data-form-type="other"></form></div></div>`);
  const out = el.querySelector("#out"), input = el.querySelector("#cmd"), prompt = el.querySelector("#prompt"), scr = el.querySelector("#scr");
  let mode = S.login ? "cmd" : "login";
  const print = (t) => { out.textContent += t + "\n"; scr.scrollTop = scr.scrollHeight; };
  const setPrompt = () => { prompt.textContent = { login: "Password: ", cmd: "RCPL> ", bbs: "RAINNET> " }[mode]; input.classList.toggle("masked", mode === "login"); };
  print("RCPL Staff Catalog 2.1\n(c) 1993 Rainy City Public Library\n");
  if (S.login) print("Logged in as STAFF. Type HELP for commands.\n");
  setPrompt();
  setTimeout(() => input.focus(), 50);
  scr.onclick = () => input.focus();
  input.addEventListener("keydown", () => sfx.key());

  const show = (r) => {
    print(`\nRECORD   ${r.call}\nTITLE    ${r.title}${r.author ? "\nAUTHOR   " + r.author : ""}\nSTATUS   ${r.status}${r.note ? "\n" + r.note : ""}\n`);
    r.on && r.on();
  };
  let last = [];
  const run = (raw) => {
    const line = raw.trim(), [cmd, ...rest] = line.toUpperCase().split(/\s+/), arg = rest.join(" ");
    if (mode === "login") {
      const v = line.toUpperCase().replace(/[^A-Z]/g, "");
      if (["DIGITISE", "DIGITIZE", "DIGITISEIT", "DIGITIZEIT"].includes(v)) {
        flag("login"); sfx.ok(); mode = "cmd";
        print("Password: ********\n\nWelcome back. Type HELP for commands.\n");
      } else {
        sfx.beep();
        print("Password: ****\nIncorrect password." + (S.ledger ? "" : " (Staff note: see the reading room ledger.)") + "\n");
      }
      return;
    }
    print((mode === "bbs" ? "RAINNET> " : "RCPL> ") + line);
    if (!cmd) return;
    if (mode === "bbs") {
      if (cmd === "LIST") print(BBS.map((m, i) => `${String(i + 1).padStart(2)}  ${m[0]}  ${m[1]}`).join("\n") + "\n");
      else if (cmd === "READ" && BBS[+arg - 1]) { const m = BBS[+arg - 1]; print(`\nFrom: ${m[1]}   ${m[0]}\n\n${m[2]}\n`); if (+arg === BBS.length) { flag("bbs"); sfx.choir(); } }
      else if (cmd === "BYE" || cmd === "EXIT" || cmd === "QUIT") { mode = "cmd"; print("NO CARRIER\n"); }
      else print("LIST, READ <n> or BYE.\n");
      return;
    }
    if (cmd === "HELP" || cmd === "?") print(`
FIND <words>   search the catalog
SHOW <n>       show a record from the last search
DIR            list staff files
TYPE <file>    print a file
BBS            dial the RainNet archive
CLEAR          clear the screen
LOGOUT         log out
`);
    else if (cmd === "FIND") {
      const words = rest.filter((w) => !["THE", "OF", "A", "AN"].includes(w));
      if (!words.length) return print("FIND what? Try FIND RAIN.\n");
      last = CATALOG.filter((r) => words.every((w) => (r.call + " " + r.title + " " + r.author + " " + r.tags).toUpperCase().includes(w)));
      if (!last.length) print("No matches. Try fewer words.\n");
      else if (last.length === 1) show(last[0]);
      else print(last.map((r, i) => `${i + 1}. ${r.call.padEnd(12)} ${r.title}`).join("\n") + "\n\nSHOW <n> for the full record.\n");
    }
    else if (cmd === "SHOW") { const r = last[+arg - 1]; r ? show(r) : print("Nothing to show. FIND something first.\n"); }
    else if (cmd === "DIR") print(Object.keys(FILES).map((f) => `  ${f.padEnd(14)} ${String(FILES[f].length).padStart(5)} bytes`).join("\n") + "\n");
    else if (cmd === "TYPE") {
      const f = FILES[arg] || FILES[arg + ".TXT"];
      if (!f) return print("File not found.\n");
      print("\n" + f + "\n");
      if (arg.startsWith("MEMO")) flag("memo");
    }
    else if (cmd === "BBS") {
      print("ATDT 555-0142\n...\nCONNECT 2400\n\nRAINNET BBS (archive, read only)\nLIST, READ <n>, BYE\n");
      sfx.modem(); mode = "bbs";
    }
    else if (cmd === "CLEAR" || cmd === "CLS") out.textContent = "";
    else if (cmd === "LOGOUT" || cmd === "EXIT" || cmd === "QUIT") { closeAll(); return; }
    else print("?SYNTAX ERROR. Type HELP.\n");
  };
  el.querySelector("#line").onsubmit = (e) => { e.preventDefault(); run(input.value); input.value = ""; setPrompt(); };
}

// ---------------------------------------------------------------------------
// Act two: the Followers of Baal.

function openGazette() {
  sfx.page();
  closeup(`<div class="gazette">
    <div class="masthead">The Rainy City Gazette</div>
    <div class="dateline"><span>Sunday 15 November 2026</span><span>Day 11,688 of the rain</span><span>Weather (Frank): Rain</span></div>
    <h2>RADIO HOST TAKES ON CULT, BRINGS GIRLFRIEND HOME</h2>
    <div class="cols">
      <figure><img src="img/news_photo.png" alt="Jennifer on a wet street at night, arms crossed"><figcaption>Jennifer, outside the 99.7FM tower on Friday night.</figcaption></figure>
      <p>Jennifer, the overnight voice of Rainy City Radio, went down into the caverns under Bridge Street on Thursday night and came back out with her girlfriend, who had been taken from their apartment while Jennifer was out buying a pizza.</p>
      <p>The kidnappers call themselves the Followers of Baal. People on Bridge Street describe hooded figures and skeletons on delivery bikes, and some of them describe something with wings over the river. Police have not commented on the wings.</p>
      <p>Jennifer fought her way down with her hands. &ldquo;I just wanted to get back before the pizza got cold,&rdquo; she said. She did not give her girlfriend&rsquo;s name and asked us not to go looking for it.</p>
      <p>A police spokesman called the Followers &ldquo;a new gang, with no history in this city.&rdquo;</p>
    </div>
  </div>`, null, "scroll");
  flag("news");
}

// The microfiche: pick a year, a month, then wind to the day and focus.
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const FOCUS = 63;
const NOV94 = {
  15: { h: "DRY SPELL GOES INTO A FIFTH WEEK", b: "The fountain in the library plaza has been switched off to save water. “It'll come back on when it rains,” a city spokesman said." },
  16: { h: "HOODED GROUP SEEN AT BRIDGE STREET DRAIN", photo: true, b: "People on Bridge Street saw a group of hooded figures carrying candles into the big storm drain under the bridge late on Tuesday. Several of them heard singing. By dawn it had started to rain, the first rain in five weeks.", flag: "fiche16" },
  17: { h: "LEAFLETS ON BRIDGE STREET", b: "Leaflets signed “the Followers of Baal” were found pasted to lamp posts on Thursday morning. They read: “The rain will fall until the Final Sacrifice is made.” Police called it a prank." },
  18: { h: "RAIN, DAY THREE", b: "The fountain in the library plaza is running again. The city says nobody switched it on." },
  21: { h: "BLACK BOOK LEFT AT LIBRARY", b: "Staff at the Rainy City Public Library found an unmarked black book in the after-hours return slot on Monday morning. The head librarian said it had been catalogued and locked away. “And that's the end of it,” she said.", flag: "fiche21" },
  22: { h: "SEVENTH DAY OF RAIN", b: "Umbrella sales are at a record. The weather office says it will clear by the weekend." },
};
const FILLER = [
  { h: "COUNCIL ARGUES OVER FOUNTAIN", b: "A long meeting about the plaza fountain ended without a vote." },
  { h: "CLASSIFIEDS", b: "Used piano, free to a good home. Lost dog near the bus shelter. Boat for sale, one careful owner." },
  { h: "HIGH SCHOOL WINS AT HOME", b: "A late goal settled it, in front of a thin crowd." },
  { h: "NEW BUS ROUTE ANNOUNCED", b: "Route 7 will stop at the library plaza every twelve minutes." },
];
function openFiche(year, month) {
  sfx.drawer();
  if (year == null) {
    const years = [1990, 1991, 1992, 1993, 1994, 1995, 1996];
    const el = closeup(`<div class="fiche-cab"><div class="head">GAZETTE ON MICROFICHE</div>${years.map((y) => `<div class="fdrawer" data-y="${y}"><span class="label">${y}</span><span class="pull"></span></div>`).join("")}</div>`);
    el.querySelectorAll(".fdrawer").forEach((d) => (d.onclick = () => openFiche(+d.dataset.y)));
    return;
  }
  if (month == null) {
    const el = closeup(`<div class="fiche-cab"><div class="head">${year}</div><div class="cards">${MONTHS.map((m, i) => `<button class="fcard" data-m="${i}">${m} ${year}</button>`).join("")}</div></div>`, () => openFiche());
    el.querySelectorAll(".fcard").forEach((b) => (b.onclick = () => openFiche(year, +b.dataset.m)));
    return;
  }
  const days = new Date(year, month + 1, 0).getDate();
  let day = 1, focus = 20;
  const el = closeup(`<div class="reader">
    <div class="rscreen"><div class="page" id="pg"></div></div>
    <div class="rctl">
      <button class="os9-button" id="prev">&#9664; Wind back</button>
      <span id="when"></span>
      <button class="os9-button" id="next">Wind on &#9654;</button>
      <label>Focus <input type="range" id="focus" min="0" max="100" value="20"></label>
    </div></div>`, () => openFiche(year));
  const pg = el.querySelector("#pg");
  const render = () => {
    const d = new Date(year, month, day);
    const label = d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    el.querySelector("#when").textContent = `${day} ${MONTHS[month]} ${year}`;
    let p = year === 1994 && month === 10 && NOV94[day];
    if (!p) {
      const dry = year === 1994 && month === 10 && day < 15;
      p = dry ? { h: "STILL NO RAIN", b: "The weather office says the dry spell will break any day now." }
        : year > 1994 || (year === 1994 && month > 10) || (year === 1994 && month === 10 && day > 15)
          ? { h: "RAIN CONTINUES", b: FILLER[(day + month) % FILLER.length].b }
          : FILLER[(day * 7 + month + year) % FILLER.length];
    }
    pg.innerHTML = `<div class="pmast">THE RAINY CITY GAZETTE &middot; ${label}</div><h3>${p.h}</h3>${p.photo ? `<img src="img/fiche_photo.png" alt="Hooded figures with candles walking into a storm drain">` : ""}<p>${p.b}</p>`;
    const blur = Math.abs(focus - FOCUS) / 6;
    pg.style.filter = `blur(${blur.toFixed(1)}px)`;
    if (blur < 1 && p.flag && !S[p.flag]) { flag(p.flag); sfx.ok(); if (p.flag === "fiche21") caption("A black book, in the library's own return slot. Lisa will want to hear that you found this."); }
  };
  el.querySelector("#prev").onclick = () => { day = day > 1 ? day - 1 : days; sfx.click(); render(); };
  el.querySelector("#next").onclick = () => { day = day < days ? day + 1 : 1; sfx.click(); render(); };
  el.querySelector("#focus").oninput = (e) => { focus = +e.target.value; render(); };
  render();
}

function officeDoor() {
  if (!S.key) { sfx.thud(0.4); caption("Locked. A little brass plate on the frosted glass says STAFF."); return; }
  if (busy) return;
  sfx.door();
  go("office", "s");
}

function openCorkboard() {
  closeup(`<div class="cork">
    <div class="pin" style="left:4%;top:6%;transform:rotate(-3deg)"><b>Gazette, 16 Nov 1994</b><br>HOODED GROUP SEEN AT BRIDGE STREET DRAIN</div>
    <div class="pin photo" style="left:38%;top:4%;transform:rotate(2deg)"><img src="img/fiche_photo.png" alt=""></div>
    <div class="pin" style="left:70%;top:8%;transform:rotate(4deg)"><b>Gazette, 3 Oct 2026</b><br>Skeletons on delivery bikes on Bridge Street? Riders say it's a costume.</div>
    <div class="pin" style="left:6%;top:52%;transform:rotate(2deg)"><b>Gazette, 21 Oct 2026</b><br>Hooded figures seen at the radio tower fence.</div>
    <div class="pin" style="left:68%;top:50%;transform:rotate(-4deg)"><b>Gazette, 30 Oct 2026</b><br>Ferry crew report &ldquo;something with wings&rdquo; over the river.</div>
    <div class="pin card" style="left:36%;top:62%;transform:rotate(-1deg)">They came back three weeks before Jennifer's girlfriend was taken. Same leaflets, same drain. Same week of the year. L.</div>
    <svg class="string" viewBox="0 0 100 100" preserveAspectRatio="none">
      <path d="M18 14 L46 14 L80 18 M46 14 L20 58 M46 14 L50 66 M80 18 L80 58 M20 58 L50 66"/></svg>
  </div>`);
  flag("board");
}

function openSafe() {
  if (S.blackbook) return caption("The safe is open, and empty now.");
  dialLock("H.", "151194", () => {
    closeup(`<div class="paper dark" style="text-align:center">
      <div class="head">THE SAFE IS OPEN</div>
      <p>One black book, no title, no author. It's cold to the touch, colder than the room.</p>
      <p><span class="default-ring"><button class="os9-button" id="take">Take the black book</button></span></p></div>`);
    stage.querySelector("#take").onclick = () => { flag("blackbook"); closeAll(); sfx.thud(); readBlackBook(); };
  });
}

function readBlackBook() {
  sfx.page();
  closeup(`<div class="spread">
    <div class="paper dark"><div class="head">THE BOOK OF THE FINAL SACRIFICE</div>
      <p>We called the rain and the rain came.</p>
      <p>It will fall on Rainy City until the Final Sacrifice is made in the caverns under Bridge Street.</p>
      <svg viewBox="0 0 100 60" class="bmap"><path d="M0 40 C30 30 60 50 100 38" class="river"/><path d="M42 5 L48 55" class="street"/>
        <path d="M48 42 C55 46 62 52 70 56 M48 42 C40 48 30 50 22 58" class="cave"/><text x="66" y="52">&#10005;</text><text x="50" y="12" class="lbl">BRIDGE ST</text></svg></div>
    <div class="paper dark"><div class="head">&nbsp;</div>
      <p>If the first is taken from us, we will wait.</p>
      <p>The second comes from the tower when the rain is thirty-two.</p>
      <p style="margin-top:24px;font-size:13px;opacity:.7">(Someone has written underneath, in pencil: <i>Not while I'm here. H.</i>)</p></div>
  </div>`);
}

// ---------------------------------------------------------------------------
// Things that have nothing to do with either story.

const BOOKS = [
  ["How to Dry a Book", "Lund, P.", "Never use a hairdryer. Everyone uses a hairdryer."],
  ["The Patient Gardener", "Okafor, R.", "Moss is a lawn that has made its peace with the weather."],
  ["Lighthouses of the North Coast", "Barr, E.", "Every one of them is somewhere you can't get to in winter."],
  ["Cooking for One", "Mendes, A.", "Start with soup. Soup forgives you."],
  ["The Long Commute", "Haig, T.", "The bus was twelve minutes away, and it stayed twelve minutes away."],
  ["A Field Guide to Puddles", "Ito, K.", "No two are alike, though most of them are the same."],
  ["Knots", "Ferreira, J.", "A good knot holds when you need it and lets go when you ask it to."],
  ["The Quiet Year", "Nakamura, S.", "Nothing happened that year, which was the point of it."],
  ["Radio for Beginners", "Doyle, M.", "Every station is a person in a room somewhere, talking to the dark."],
  ["Whale Watching From Shore", "Andersen, L.", "Bring a thermos. They come when they come."],
  ["The Umbrella Thief", "Sato, Y.", "Nobody steals an umbrella in Rainy City. They borrow it forever."],
  ["Teach Yourself Card Catalogs", "Holm, H.", "Alphabetical order is a promise. Keep it."],
];
const MAGS = [
  ["RAINY CITY MONTHLY", "March 1994", "THE BEST PLACES TO SIT INSIDE"],
  ["DESKTOP", "Fall 1994", "IS THE CD-ROM HERE TO STAY?"],
  ["MODERN LIBRARIAN", "Spring 1995", "THE CARD CATALOG: OBSOLETE? (NO)"],
  ["HOME & DRY", "Winter 1996", "TEN WAYS TO STOP A LEAK"],
  ["AIRWAVES", "Summer 1998", "LATE NIGHT RADIO AND THE PEOPLE WHO MAKE IT"],
  ["THE COAST", "Autumn 1995", "WHERE HAVE ALL THE WHALES GONE? (WEST)"],
];
const LEDGER_LINES = ["Rain.", "Rain. Heavy all afternoon.", "Rain. Somebody left the fountain on. It was already on.",
  "Rain. A boy asked if it rains anywhere else.", "Rain. Quiet day.", "Rain, and wind off the water.",
  "Rain. The bus was late.", "Rain. Frank said it might clear. It didn't.", "Rain. The whales were singing again."];

function randomOf(a) { return a[(Math.random() * a.length) | 0]; }

// The floor directory by the front doors. Once you've seen it, the Map
// button works.
function openDirectory() {
  flag("map");
  sfx.page();
  openMap();
  caption("You study the floor directory. Now you know where everything is. (The Map button works from here on.)", 7000);
}

const ACTIONS = {
  directory: openDirectory,
  lisa: () => { if (!stage.querySelector(".dialog")) talkLisa(); },
  drawers: openDrawers,
  terminal: openTerminal,
  ledger: openLedger,
  shelf: openShelf,
  lectern: openLectern,
  gazette: openGazette,
  fiche: () => openFiche(),
  officeDoor,
  corkboard: openCorkboard,
  safe: openSafe,

  fountain: () => { sfx.coin(); caption("You toss a coin in and make a wish. It keeps raining."); },
  bench: () => { sfx.splash(); caption("You sit for a minute. The bench is soaked, and now so are you."); },
  returnSlot: () => { sfx.thud(0.6); caption(S.fiche21 ? "The return slot. Somebody pushed a black book through here in November 1994." : "You push the flap. Somewhere inside, a book slides down a chute and lands in a bin."); },
  stamp: () => { sfx.stamp(1); caption("The date stamp. It's set to today: 15 NOV 2026."); },
  drink: () => { sfx.sip(); caption("The water is cold and tastes a little like pennies."); },
  typewriter: () => { sfx.typewriter(); setTimeout(sfx.typewriter, 140); setTimeout(sfx.ding, 380); caption("You type two letters. Lisa will know."); },
  copier: () => { sfx.copier(); caption("It warms up, whirs, and copies nothing. A warm blank page slides out."); },
  spinner: () => { sfx.spin(); caption("Paperback thrillers. Every one has a man in a raincoat on the cover."); },
  globe: () => { sfx.globe(); caption("You spin the globe. Somebody has drawn a little umbrella over Rainy City in biro."); },
  mapCase: () => caption("Old maps under glass. One shows the storm drains under Bridge Street, with a small X in pencil where the big drain meets the river."),
  armchair: () => { sfx.creakChair(1); caption("A good chair for reading. Somebody has worn a dent in it the exact shape of a person."); },
  radio: () => {
    if (A.music && A.music.kind === "radio") { stopMusic(); caption("You turn the radio off."); return; }
    startMusic("radio"); caption("99.7FM, low, the way Lisa keeps it. Jennifer is playing trip hop and not saying much.");
  },
  record: () => {
    if (A.music && A.music.kind === "record") { stopMusic(); caption("You lift the needle."); return; }
    startMusic("record"); caption("There's a record already on the platter. You drop the needle.");
  },
  randomBook: () => {
    const [t, a, l] = randomOf(BOOKS);
    sfx.slide();
    closeup(`<div class="paper"><div class="head">YOU PULL OUT A BOOK</div><p style="font-family:var(--card-font)"><b>${t}</b><br>${a}</p><p>&ldquo;${l}&rdquo;</p></div>`);
  },
  magazine: () => {
    const [n, d, h] = randomOf(MAGS);
    sfx.page();
    closeup(`<div class="mag"><div class="mname">${n}</div><div class="mdate">${d}</div><div class="mhead">${h}</div></div>`);
  },
  ledgers: () => {
    const day = 1 + ((Math.random() * 11687) | 0);
    const d = new Date(1994, 10, 15 + day);
    sfx.page();
    closeup(`<div class="paper"><div class="head">LEDGER ${d.getFullYear()}</div><p>Day ${day.toLocaleString("en-GB")}. ${d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.</p><p>${randomOf(LEDGER_LINES)}</p></div>`);
  },
  photo: () => {
    closeup(`<div class="paper" style="text-align:center"><div class="head">A PHOTOGRAPH ON THE DESK</div>
      <p>Two women on the library steps, squinting into the sun. The plaza behind them is bone dry and the fountain is off.</p>
      <p>On the back, in pencil: <i>H. and L. The last dry afternoon. 15.11.94</i></p>
      <p style="font-size:13px;opacity:.75">The younger one looks a lot like Lisa. She looks exactly like Lisa.</p></div>`);
    flag("photo");
  },
  noticeBoard: () => {
    closeup(`<div class="cork">
      <div class="pin" style="left:4%;top:6%;transform:rotate(-2deg)"><b>BOOK CLUB</b><br>Thursdays at 7. This month: anything with weather in it.</div>
      <div class="pin" style="left:37%;top:4%;transform:rotate(3deg)"><b>STORYTIME WITH LISA</b><br>Tuesdays at 10. Bring a towel.</div>
      <div class="pin" style="left:70%;top:7%;transform:rotate(-4deg)"><b>LOST: GREY CAT</b><br>Answers to Dewey. Probably in the stacks.</div>
      <div class="pin" style="left:5%;top:52%;transform:rotate(2deg)"><b>RAINY CITY RADIO 99.7FM</b><br>Jennifer, weeknights, till late.</div>
      <div class="pin copy" style="left:37%;top:48%;transform:rotate(-6deg)"><b>HAVE YOU SEEN HOODED FIGURES NEAR BRIDGE STREET?</b><br>Call 555-0199</div>
      <div class="pin" style="left:70%;top:55%;transform:rotate(3deg)"><b>HOURS</b><br>Every day, 9 till late.<br>Late means when Lisa says.</div>
    </div>`);
  },
  newBooks: () => {
    const covers = [
      ["Selected Works &rsquo;26, vol. 1", "John M. Aiken", "#2d3e50", "/publishing"],
      ["Ninety-Nine Point Seven", "A history of local radio", "#7a2d2d"],
      ["The Weather, Again", "Frank", "#3d5a3d"],
      ["Whale Song, Transcribed", "Anonymous", "#24405f"],
      ["How to Dry a Book", "P. Lund", "#6b5a2d"],
    ];
    closeup(`<div class="newbooks"><div class="head">NEW ON THE SHELF</div><div class="covers">${covers.map(([t, a, c, href]) =>
      `<${href ? `a href="${href}" target="_blank" rel="noopener"` : "div"} class="cover" style="background:${c}"><b>${t}</b><span>${a}</span></${href ? "a" : "div"}>`).join("")}</div>
      <p>The first one is new from Rainy City Publishing. The library copy stays at the desk.</p></div>`);
  },
  payphone: () => {
    sfx.dialtone(1.5);
    let num = "";
    const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"];
    const el = closeup(`<div class="phone"><div class="pdisp" id="pd">&nbsp;</div><div class="pkeys">${keys.map((k) => `<button data-k="${k}">${k}</button>`).join("")}</div><div class="pnote">25&cent; LOCAL CALLS</div></div>`);
    el.querySelectorAll(".pkeys button").forEach((b) => (b.onclick = () => {
      if (num.length >= 7) return;
      num += b.dataset.k;
      sfx.dtmf(b.dataset.k);
      el.querySelector("#pd").textContent = num.length > 3 ? num.slice(0, 3) + "-" + num.slice(3) : num;
      if (num.length === 7) setTimeout(() => dial(num), 500);
    }));
  },
};

function dial(n) {
  const said = {
    "5550199": () => { sfx.ring(1); setTimeout(sfx.choir, 2600); return ["It rings once. Somebody picks up and says nothing.", "Under the hiss, far away, people are singing. Then the line goes dead."]; },
    "5550997": () => { sfx.ring(2); setTimeout(sfx.sit, 6200); return ["It rings twice.", "“Rainy City Radio. Jennifer's on the air and can't come to the phone. Leave a request after the tone.”"]; },
    "5550142": () => { sfx.modem(); return ["A modem screams down the line at you.", "Somebody's computer still answers this number."]; },
  }[n];
  const lines = said ? said() : (sfx.sit(), ["The number you have dialled is not in service.", "Please check the number and dial again."]);
  caption(lines[0], 4000);
  setTimeout(() => caption(lines[1], 6000), said ? 3000 : 1000);
}

// ---------------------------------------------------------------------------
// The reader survey.

const SURVEY_INTRO = "Thanks for visiting so late. Fill in this card and leave it at the desk, because Lisa reads every one of them.";
const SURVEY = [
  { id: "reached", type: "radio", q: "How far did you get?", opts: ["Told Lisa about the tower (the end)", "Opened H.'s safe", "Read the Gazette and the microfiche", "Gave the Record back to Lisa", "Got partway and stopped"] },
  { id: "stuck", type: "text", q: "Where did you get stuck, if anywhere?" },
  { id: "hardest", type: "radio", q: "Which puzzle was hardest?", opts: ["The card catalog", "The ledger and the password", "Using the command line", "The weather books on the shelf", "The lectern dials", "The microfiche", "The office safe", "None of them"] },
  { id: "difficulty", type: "scale", q: "Overall difficulty", lo: "Too easy", hi: "Too hard" },
  { id: "era", type: "scale", q: "How much does it feel like a 1993 CD-ROM?", lo: "Not at all", hi: "A Quadra in a dark room" },
  { id: "turning", type: "radio", q: "Turning on the spot:", opts: ["Works well", "Too slow", "The views don't line up", "I'd rather drag to pan"] },
  { id: "plan", type: "radio", q: "Did the building make sense as a place?", opts: ["Yes, I always knew where I was", "Mostly, the map helped", "No, I got lost"] },
  { id: "lisa", type: "radio", q: "Does Lisa read as Lisa now?", opts: ["Yes", "Mostly", "No"] },
  { id: "lisa_change", type: "text", q: "What should change about her?" },
  { id: "sounds", type: "check", q: "Which sounds should stay?", opts: ["Rain", "Thunder", "Fountain", "Ventilation hum", "Fluorescent buzz", "Computer whine", "Page turns", "Distant footsteps", "Bookcase creak", "Lisa's typing blips", "The radio", "The record player", "The payphone"] },
  { id: "sound_notes", type: "text", q: "Which sound bothered you, and what's missing?" },
  { id: "story", type: "text", q: "The Followers of Baal: what should happen at the tower?" },
  { id: "next_room", type: "text", q: "What should the next room be?" },
  { id: "other", type: "text", q: "Anything else for Lisa?" },
];
