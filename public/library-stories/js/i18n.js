// Two languages. English is what the code is written in, so an English
// string is its own key: tr() looks it up in the Russian table and hands it
// back unchanged when the language is English or the line is missing. fmt()
// does the same for a line with {0}, {1} in it.

const KEY = "library-stories-lang";
let lang = "en";

const RU = {
  // title, menus, touch buttons
  "RAINY CITY LIBRARY STORIES": "ИСТОРИИ БИБЛИОТЕКИ ДОЖДЛИВОГО ГОРОДА",
  "After Hours": "После закрытия",
  "Rainy City Library Stories: After Hours": "Истории библиотеки Дождливого города: После закрытия",
  "Continue": "Продолжить", "New game": "Новая игра", "Saves": "Сохранения", "Quick Save": "Сохранить", "Save / Load": "Сохранения",
  "SAVED GAMES": "СОХРАНЁННЫЕ ИГРЫ", "Autosave": "Автосохранение", "Slot {0}": "Слот {0}", "Empty": "Пусто",
  "Save": "Сохранить", "Load": "Загрузить", "Delete": "Удалить", "Back": "Назад",
  "Export file": "Экспорт файла", "Import file": "Импорт файла", "Copy code": "Копировать код", "Paste code": "Вставить код", "Load code": "Загрузить код",
  "Saved.": "Сохранено.", "Save loaded.": "Сохранение загружено.", "Save imported.": "Сохранение импортировано.",
  "Slot cleared.": "Слот очищен.", "Progress saved.": "Прогресс сохранён.", "Save at lamp": "Сохранить у лампы",
  "Reading lamp lit. Progress saved.": "Настольная лампа зажжена. Прогресс сохранён.",
  "No save to export yet.": "Пока нет сохранения для экспорта.", "Save file downloaded.": "Файл сохранения скачан.",
  "Save code copied to clipboard.": "Код сохранения скопирован.", "Copy the code below.": "Скопируйте код ниже.",
  "Paste a save code and click Load code.": "Вставьте код и нажмите «Загрузить код».",
  "Cannot save right now.": "Сейчас нельзя сохранить.", "Invalid save data.": "Некорректное сохранение.",
  "Browser storage is unavailable.": "Хранилище браузера недоступно.", "Empty save code.": "Пустой код сохранения.",
  "Unrecognized save format.": "Неизвестный формат сохранения.", "Could not read that save code.": "Не удалось прочитать код сохранения.",
  "No file selected.": "Файл не выбран.", "Could not read that file.": "Не удалось прочитать файл.",
  "Turn your phone on its side.": "Поверните телефон набок.",
  "Enter to start · M mutes the sound": "Enter: начать · M: выключить звук",
  "← back to Rainy City": "← назад в Дождливый город",
  "Language": "Язык",
  "Enter": "Enter", "Enter: skip": "Enter: пропустить", "PAUSED": "ПАУЗА", "Back to it": "Вернуться", "Title screen": "В главное меню",
  "Esc: step back": "Esc: отойти", "R: turn it back": "R: повернуть время назад",
  "JUMP": "ПРЫЖОК", "HIT": "УДАР", "DASH": "РЫВОК", "CAST": "ЧАРЫ", "USE": "ВЗЯТЬ", "CLOAK": "ПЛАЩ", "BACK": "НАЗАД",
  "MEPHISTOPHELES": "МЕФИСТОФЕЛЬ",
  "Arrows / WASD": "Стрелки / WASD", "run": "бег",
  "Mouse / Q E": "Мышь / Q E", "look around (click the picture first)": "осмотреться (сначала щёлкните по картинке)",
  "Space / Z": "Пробел / Z",
  "jump, and again in the air. Jump at a ledge to catch it; jump again to climb up, pull back to let go":
    "прыжок, и ещё один в воздухе. Прыгните на уступ, чтобы ухватиться; ещё прыжок, чтобы забраться, назад, чтобы отпустить",
  "swing the book (three in a row hits harder)": "удар книгой (третий подряд сильнее)",
  "dash, and nothing can hit you while you do": "рывок, и пока он длится, вас не задеть",
  "cast: the spell book in your hand, or the magic missile": "чары: книга заклинаний в руке или волшебная стрела",
  "turn back three seconds, once you have the charm": "вернуть три секунды, когда амулет у вас",
  "the cloak of darkness, once you have it": "плащ тьмы, когда он у вас",
  "read, examine, go through a door, push a wall": "читать, осмотреть, войти в дверь, толкнуть стену",
  "THE HEX LIFTS": "ЗАКЛЯТИЕ СНЯТО",
  "Mephistopheles comes apart in the rain, and the wind takes what is left of him out over the harbour.":
    "Мефистофель распадается под дождём, и ветер уносит то, что от него осталось, за гавань.",
  "Downstairs the doors unseal one after another. The charm, the book and the cloak go back in the vault, and Lisa writes one line in the Record of the Rain.":
    "Внизу одна за другой открываются двери. Амулет, книга и плащ возвращаются в хранилище, а Лиза вписывает одну строку в Летопись дождя.",
  "Gilt bookmarks recovered: {0}.": "Найдено золочёных закладок: {0}.",
  "This needs WebGL, and your browser would not start it.": "Игре нужен WebGL, а ваш браузер не смог его запустить.",

  // the story
  "Rainy City Public Library, after closing. It is raining, the way it has been since the first day.":
    "Публичная библиотека Дождливого города, после закрытия. Идёт дождь, как идёт с самого первого дня.",
  "The Followers of Baal came back tonight, and brought what they pray to. They took the three things Lisa was sworn to keep.":
    "Сегодня ночью последователи Ваала вернулись и привели того, кому молятся. Они забрали три вещи, которые Лиза поклялась хранить.",
  "Lisa got one hex off before they reached the vault. Every way out is sealed. Nothing leaves, and that includes her.":
    "Лиза успела наложить одно заклятие, прежде чем они добрались до хранилища. Все выходы запечатаны. Никто не уйдёт, и она тоже.",
  "Her white Monsters are locked up behind her puzzles. She has a library book and good shoes. That will have to do.":
    "Её белые «Монстры» заперты за головоломками. У неё есть библиотечная книга и хорошие туфли. Придётся обойтись этим.",
  "The Followers of Baal came back tonight, and this time they brought what they pray to.\n\nThey took the three things Lisa was sworn to keep: the charm of the apocrypha, the book of magic spells and the cloak of darkness.":
    "Сегодня ночью последователи Ваала вернулись, и на этот раз привели с собой того, кому молятся.\n\nОни забрали три вещи, которые Лиза поклялась хранить: амулет апокрифов, книгу заклинаний и плащ тьмы.",
  "Lisa got one hex off before they reached the vault. Every way out of the building is sealed. Nothing leaves, and that includes her.":
    "Лиза успела наложить одно заклятие, прежде чем они добрались до хранилища. Все выходы из здания запечатаны. Никто не уйдёт, и она тоже.",
  "Her puzzles are still where she hid them, but something has been at them, and her white Monsters are locked up behind them.\n\nShe has a library book and good shoes. That will have to do.":
    "Её головоломки там же, где она их спрятала, но кто-то в них покопался, а её белые «Монстры» заперты за ними.\n\nУ неё есть библиотечная книга и хорошие туфли. Придётся обойтись этим.",

  // places
  "The Main Library": "Главная библиотека", "The Burnt Wing": "Горелое крыло", "The Drowned Wing": "Затопленное крыло",
  "The Overgrown Archive": "Заросший архив", "The Roof": "Крыша",

  // prompts
  "F: {0}": "F: {0}", "Read": "Читать", "Examine": "Осмотреть", "Go in": "Войти", "Back to the Main Library": "Назад в Главную библиотеку",
  "Push": "Толкнуть", "Swap for {0}": "Сменить на «{0}»",

  // hints
  "WASD or arrows to run. Space to jump. Click picture for mouse look. X/J swings the book.":
    "WASD или стрелки: бег. Пробел: прыжок. Щёлкните по картинке для обзора мышью. X/J: удар книгой.",
  "WASD or the arrows to run. Space to jump. Click the picture and move the mouse to look around.":
    "WASD или стрелки: бег. Пробел: прыжок. Щёлкните по картинке и двигайте мышь, чтобы осмотреться.",
  "C or K: magic missile. It bends toward whatever is in front of you.": "C или K: волшебная стрела. Она сама сворачивает к тому, кто перед вами.",
  "V or I: the cloak of darkness. While it holds, nothing can touch you, fire included.":
    "V или I: плащ тьмы. Пока он действует, вас ничто не тронет, даже огонь.",

  // toasts
  "A seal breaks somewhere close.": "Где-то рядом ломается печать.",
  "{0}: the last page goes blank.": "{0}: последняя страница опустела.",
  "The stacks let go. A seal breaks in the middle room.": "Стеллажи отпускают. В средней комнате ломается печать.",
  "The shelves shift. {0} of {1}.": "Полки сдвигаются. {0} из {1}.",
  "The shelves slide back to where they were.": "Полки встают на прежнее место.",
  "The sky is catching fire. Shroud yourself.": "Небо загорается. Укройтесь плащом.",
  "A white Monster. Cold, somehow.": "Белый «Монстр». Почему-то холодный.",
  "Reading lamp lit. You will wake here.": "Настольная лампа зажжена. Вы очнётесь здесь.",
  "{0} C or K to cast.": "{0} C или K: применить.",
  "The wall swings in. A hidden room. ({0} found)": "Стена подаётся внутрь. Тайная комната. (Найдено: {0})",

  // spells
  "Purple Ray": "Пурпурный луч", "Chain Lightning": "Цепная молния", "Hoarfrost": "Иней",
  "A purple ray. It goes through everything in a line.": "Пурпурный луч. Проходит сквозь всех на одной линии.",
  "Chain lightning. It arcs through up to four of them.": "Цепная молния. Бьёт дугой сразу по четверым.",
  "Chain lightning. It finds up to four of them at once.": "Цепная молния. Бьёт сразу по четверым.",
  "Hoarfrost. Everything near you freezes solid and shatters on impact.": "Иней. Все рядом замерзают и разбиваются от удара.",
  "Hoarfrost. Everything near you stops where it stands.": "Иней. Все, кто рядом, замирают на месте.",

  // notes and the three things
  "One of your own index cards, pinned where you left it:\n\n\"Occult and the unexplained: 133. If the numbers ever go strange, count the corners.\"":
    "Одна из ваших каталожных карточек, приколота там, где вы её оставили:\n\n«Оккультизм и необъяснимое: 133. Если цифры вдруг станут странными, считайте углы».",
  "Your handwriting, on the end of a shelf:\n\n\"The oak case. Shelve them as the moon grows: dark first, full last.\"":
    "Ваш почерк, на торце полки:\n\n«Дубовый шкаф. Расставлять по росту луны: сначала тёмная, последней полная».",
  "A staff memo, signed L.:\n\n\"The vault wheel has three rings and they drag on each other. Bring every mark to the top. Start from the inside.\"":
    "Служебная записка с подписью «Л.»:\n\n«У колеса хранилища три кольца, и они тянут друг друга. Все метки нужно вывести наверх. Начинать изнутри».",
  "Your own shelving note, in pencil, from the last time this happened:\n\n\"When the 800s fold over on themselves, do not trust the doors. Take the stairs up, twice. Then the north aisle. Then leave by the west, and the stacks will let go.\"":
    "Ваша собственная пометка карандашом, с прошлого раза, когда такое случилось:\n\n«Когда восьмисотые складываются сами в себя, дверям не верить. Дважды подняться по лестнице. Потом северный проход. Потом выйти через западный, и стеллажи отпустят».",
  "The Book of Magic Spells.\n\nOne page is still warm. You read it once and it stays read: magic missile, a purple ray from the palms.\n\nPress C or K to cast. It spends focus, and focus comes back on its own.":
    "Книга заклинаний.\n\nОдна страница ещё тёплая. Прочитанное один раз остаётся с вами: волшебная стрела, пурпурный луч из ладоней.\n\nC или K: применить. Чары тратят сосредоточенность, а она возвращается сама.",
  "The Charm of the Apocrypha.\n\nA silver and red pentagram on a chain. Worn, it turns back the last three seconds, for you and for everything near you.\n\nPress R or U. It will even take back a death, if you are quick.":
    "Амулет апокрифов.\n\nСеребряная с красным пентаграмма на цепочке. Если его надеть, он возвращает последние три секунды, для вас и для всего, что рядом.\n\nНажмите R или U. Он отменит даже смерть, если поторопиться.",
  "The Cloak of Darkness.\n\nIt shrouds the wearer from harm. Fire and claws pass through you while it holds, and the things hunting you lose sight of you.\n\nPress V or I.":
    "Плащ тьмы.\n\nОн укрывает от любого вреда. Пока он действует, огонь и когти проходят сквозь вас, а те, кто за вами охотится, теряют вас из виду.\n\nНажмите V или I.",

  // puzzles
  "The Card Catalog": "Карточный каталог",
  "Three drawers, three dials. The numbers on them are gone and the cult's marks are there instead.":
    "Три ящика, три диска. Цифр на них больше нет, вместо них знаки культа.",
  "The drawers roll open. The seal on the hall door lets go.": "Ящики выдвигаются. Печать на двери зала отпускает.",
  "The Oak Bookcase": "Дубовый шкаф",
  "Six leather books at eye level, each with a moon on its spine. They have been shuffled. Pick two to swap them.":
    "Шесть кожаных книг на уровне глаз, на каждом корешке луна. Их перемешали. Выберите две, чтобы поменять местами.",
  "The bookcase swings out on its hinges. There is a lamp on in the room behind it.": "Шкаф поворачивается на петлях. В комнате за ним горит лампа.",
  "The Five Candles": "Пять свечей",
  "Your reading candles, set on a star someone has scratched into the table. Touch one and it turns, and so do the two it is joined to. Make all five burn green.":
    "Ваши свечи для чтения стоят на звезде, которую кто-то выцарапал на столе. Троньте одну, и она сменит цвет, а с ней две соединённые. Пусть все пять горят зелёным.",
  "Five green flames. The arena door grinds open, and something heavy on the other side has noticed.":
    "Пять зелёных огней. Дверь со скрежетом открывается, и что-то тяжёлое по ту сторону это заметило.",
  "The Vault Wheel": "Колесо хранилища",
  "Three rings, one mark on each. Turning one drags its neighbour. Bring all three marks to the top.":
    "Три кольца, на каждом метка. Поворот одного тянет соседнее. Выведите все три метки наверх.",
  "The wheel spins free and the vault door drops into the floor.": "Колесо свободно вращается, и дверь хранилища уходит в пол.",
  "OUTER RING": "ВНЕШНЕЕ", "MIDDLE RING": "СРЕДНЕЕ", "INNER RING": "ВНУТРЕННЕЕ",

  // the signs on the walls
  "QUIET PLEASE": "ПРОСЬБА НЕ ШУМЕТЬ", "RETURNS": "ВОЗВРАТ", "REFERENCE": "СПРАВОЧНАЯ", "OCCULT 133": "ОККУЛЬТИЗМ 133", "HAIL": "СЛАВА",
  "NO EXIT": "ВЫХОДА НЕТ", "PERIODICALS": "ПЕРИОДИКА", "SILENCE": "ТИШИНА",
};

export const tr = (s) => (lang === "ru" && RU[s]) || s;
export const fmt = (s, ...a) => tr(s).replace(/\{(\d)\}/g, (m, i) => a[i]);
export const getLang = () => lang;
// The language chosen on an earlier visit, or null if none has been.
export function savedLang() { try { const l = localStorage.getItem(KEY); return l === "ru" || l === "en" ? l : null; } catch (e) { return null; } }

// Every element marked data-t holds a fixed line. Its English is kept the
// first time through, so the page can go back and forth.
export function setLang(l) {
  lang = l === "ru" ? "ru" : "en";
  try { localStorage.setItem(KEY, lang); } catch (e) { /* private mode */ }
  document.documentElement.lang = lang;
  document.getElementById("stage").classList.toggle("ru", lang === "ru");
  document.title = tr("Rainy City Library Stories: After Hours");
  for (const el of document.querySelectorAll("[data-t]")) {
    if (!el.dataset.t) el.dataset.t = el.textContent;
    el.textContent = tr(el.dataset.t);
  }
}
