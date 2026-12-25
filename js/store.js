// 目前的紀錄，以及怎麼讀、怎麼存、怎麼跟別的分頁對齊

// 錯題：{題號: {due, k}}，隔 1、3、7 天各答對一次就移除。seen：做過的文法、聽力題，1 對 0 錯
let wrong = { id: "wrong", q: {} },
  seen = { id: "seen", q: {} };
// 連續天數：當天只要翻過一張卡或答過一題就算一天；中間斷一天就從 1 重來
let streak = null;
function touch() {
  const t = day();
  if (streak && streak.last === t) return;
  streak = { id: "streak", last: t, n: streak && streak.last === day(-1) ? streak.n + 1 : 1 };
  save(streak);
}
// 每天最多排幾個新字。複習的字不受限，忘記的字該出現就出現
let cap = { id: "cap", n: 20 };

const room = () => cap.n - [...cards.values()].filter(c => c.d === day()).length;

const cards = new Map(); // id → {id,w,m,p,e,box,due}
let queue = [],
  missed = new Set(),
  flipped = false,
  total = 0,
  ready = false;

let view = "home",
  rq = [],
  rn = 0,
  bi = 0,
  seenKey = "",
  qDay = ""; // rq：隨機單字卡剩下的字

// 紀錄只存在這台裝置的瀏覽器。沒背過、沒改過的內建單字不用存
const LS = "wordwall-v1",
  gone = new Set(); // gone：刪掉的內建單字
const store = {
  raw: null, // 上次讀到或寫入的內容，用來判斷別的分頁有沒有改過
  // 紀錄壞掉或格式不對就當成沒有，不讓畫面卡在讀取中
  load() {
    try {
      const a = JSON.parse((this.raw = localStorage.getItem(LS)));
      return Array.isArray(a) ? a : [];
    } catch {
      return [];
    }
  },
  // 自己加的字一律要存，就算跟刪掉的內建單字同名
  flush() {
    const t = JSON.stringify([
      ...[...cards.values()].filter(c => c.id !== "w:" + c.w || !BY[c.w] || c.own || c.last || !isNew(c)),
      ...[...gone].map(id => ({ id, gone: 1 })),
      ...(streak ? [streak] : []),
      ...(test ? [test] : []),
      wrong,
      seen,
      cap,
    ]);
    localStorage.setItem(LS, t);
    this.raw = t;
  },
  async put() {
    this.flush();
  },
  async del() {
    this.flush();
  },
};

// 把存檔套進畫面用的資料。卡片物件沿用同一個，正在考的題目才不會拿到舊的
function apply(rows) {
  const next = new Map(
    DECK.map(r => ["w:" + r[0], { id: "w:" + r[0], w: r[0], m: r[1], p: r[2], box: 0, due: day() }]),
  );
  gone.clear();
  streak = test = null;
  wrong = { id: "wrong", q: {} };
  seen = { id: "seen", q: {} };
  cap = { id: "cap", n: 20 };
  rows.forEach(c => {
    if (c && c.gone) {
      gone.add(c.id);
      next.delete(c.id);
    } else if (c && c.id === "streak" && c.last && c.n > 0) streak = c;
    else if (c && c.id === "test") test = c;
    else if (c && c.id === "wrong" && c.q) wrong = { ...c, q: { ...c.q } };
    else if (c && c.id === "seen" && c.q) seen = { ...c, q: { ...c.q } };
    else if (c && c.id === "cap" && c.n > 0) cap = c;
    else if (c && c.id && c.w) next.set(c.id, { ...next.get(c.id), ...c });
  });
  for (const id of cards.keys()) if (!next.has(id)) cards.delete(id);
  next.forEach((c, id) => {
    const o = cards.get(id);
    if (!o) return cards.set(id, c);
    Object.keys(o).forEach(k => delete o[k]);
    Object.assign(o, c);
  });
}
// 每次存檔都是整份寫入，所以別的分頁一改就要先讀進來，不然會用舊資料蓋掉它
function sync() {
  if (!ready) return;
  try {
    if (localStorage.getItem(LS) === store.raw) return;
  } catch {
    return;
  }
  const now = (view === "rand" ? rq : queue)[0];
  apply(store.load());
  past = [];
  queue = queue.filter(i => cards.has(i) && (i === now || cards.get(i).due <= day()));
  rq = rq.filter(i => cards.has(i));
  total = Math.max(total, queue.length);
  if (["home", "practice", "words"].includes(view)) buildQueue();
  else if (view === "test" || (view === "rand" ? rq : queue)[0] === now) return; // 正在看的那張還在，就不打斷
  flipped = false;
  render();
}
addEventListener("storage", e => {
  if (e.key === LS || e.key === null) sync();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) sync();
});

function buildQueue() {
  const t = day();
  const due = [...cards.values()]
    .filter(c => c.due <= t)
    .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
  queue = [...due.filter(c => !isNew(c)), ...due.filter(isNew).slice(0, Math.max(0, room()))].map(c => c.id);
  missed = new Set();
  total = queue.length;
  flipped = false;
  qDay = t;
}
// 畫面上方的提示，5 秒後自己收起來
let noteT = 0;
const note = t => {
  clearTimeout(noteT);
  $("mode").textContent = t;
  noteT = setTimeout(() => ($("mode").textContent = ""), 5000);
};
// 沒存成功的先記著，下一筆存成功時一起補存
const lost = new Map(),
  tail = new Map();
async function save(c) {
  const had = lost.size;
  // 同一筆排隊寫：剛記分就按復原時，舊的那次才不會晚到、蓋掉復原後的結果
  const p = (tail.get(c.id) || Promise.resolve()).then(() => store.put(c));
  tail.set(
    c.id,
    p.catch(() => {}),
  );
  try {
    await p;
    lost.delete(c.id);
  } catch {
    lost.set(c.id, c);
  }
  if (lost.size) note("這個瀏覽器不讓網頁存檔，關掉後紀錄會消失");
  else if (had) $("mode").textContent = "";
  if (!lost.has(c.id)) lost.forEach(x => save(x));
}
addEventListener("online", () => lost.forEach(x => save(x)));
