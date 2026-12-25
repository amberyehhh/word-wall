// 背字：評分、復原、翻閱

let shown = "";

function setView(v) {
  if (!ready) return;
  view = v;
  flipped = false;
  shown = "";
  past = [];
  scrollTo(0, 0);
  clearTimeout(timer);
  if (v !== "browse") bl = null;
  if (v !== "test") hush();
  render();
}
// bl：快看的那幾個字，自動往下播；沒有就是整個單字庫：有照片的在前，再照字母排
let bl = null,
  timer = 0,
  paused = false;
const browseList = () =>
  bl
    ? bl.map(i => cards.get(i)).filter(Boolean)
    : [...cards.values()].sort((a, b) => !!src(b) - !!src(a) || a.w.localeCompare(b.w));
function step(d) {
  const n = browseList().length;
  if (n) {
    bi = bl ? Math.min(n, bi + d) : (bi + d + n) % n;
    render();
  }
}

// 翻閱時換張：舊的滑出去、新的從另一邊接進來。只換頁，不記分
function slide(d) {
  const c = $("card"),
    at = new DOMMatrix(getComputedStyle(c).transform).m41,
    w = (c.offsetWidth + 24) * d;
  document.querySelectorAll(".ghost").forEach(e => e.remove());
  c.getAnimations().forEach(a => a.cancel());
  c.style.transform = "";
  if (calm() || browseList().length < 2) return step(d);
  const g = c.cloneNode(true);
  g.removeAttribute("id");
  g.querySelectorAll("[id]").forEach(e => e.removeAttribute("id"));
  g.classList.add("ghost");
  g.inert = true;
  $("deck").append(g);
  step(d);
  const o = { duration: 320, easing: "cubic-bezier(.22,1,.36,1)" },
    x = n => `translateX(${n}px)`;
  g.animate([{ transform: x(at) }, { transform: x(-w), opacity: 0 }], { ...o, fill: "forwards" })
    .finished.catch(() => {})
    .then(() => g.remove());
  c.animate(
    [
      { transform: x(at + w), opacity: 0 },
      { transform: "none", opacity: 1 },
    ],
    o,
  );
}

// 滑錯復原：記分前先記下整個狀態，復原時連複習日期一起還原。離開背字畫面就清掉。連續天數不退
let past = [];
const keep = (id, ok) =>
  past.push({
    id,
    ok,
    c: { ...cards.get(id) },
    queue: [...queue],
    rq: [...rq],
    missed: new Set(missed),
    total,
    flipped,
  });
function undo() {
  if (busy || !past.length) return;
  const s = past.pop(),
    c = cards.get(s.id);
  Object.keys(c).forEach(k => delete c[k]);
  Object.assign(c, s.c);
  ({ queue, rq, missed, total, flipped } = s);
  shown = c.id;
  save(c);
  render();
  // 從剛才飛出去的那一邊回來
  if (!calm())
    $("card").animate(
      [
        { transform: `translateX(${s.ok ? 110 : -110}vw) rotate(${s.ok ? 14 : -14}deg)` },
        { transform: "none" },
      ],
      { duration: 320, easing: "cubic-bezier(.22,1,.36,1)" },
    );
}
// 照按鈕更新記憶狀態和下次日期
function rate(c, g) {
  const n = gaps(c)[g - 1],
    m = learn(c, g);
  if (isNew(c)) c.d = day();
  level(c, g);
  Object.assign(c, m, { last: day(), due: day(n) });
  return n;
}
// 隨機單字卡是加練：忘了會排回今天並降級；記得只升熟悉度、不改日期，免得一天內把間隔衝高
function gradeRand(g) {
  if (!rq.length) return render();
  keep(rq[0], g > 1);
  const c = cards.get(rq.shift());
  touch();
  if (g === 1 || isNew(c)) {
    const n = rate(c, g);
    if (g === 1) missed.add(c.id);
    if (!n && !queue.includes(c.id)) {
      queue.push(c.id);
      total++;
    }
    if (n) queue = queue.filter(i => i !== c.id);
    if (g === 1) rq.splice(Math.min(3, rq.length), 0, c.id);
  } else level(c, g);
  save(c);
  flipped = false;
  render();
}
function grade(g) {
  if (view === "rand") return gradeRand(g);
  if (!queue.length) return render();
  keep(queue[0], g > 1);
  const c = cards.get(queue.shift()),
    n = rate(c, g);
  shown = "";
  touch();
  if (g === 1) missed.add(c.id);
  if (!n) queue.splice(Math.min(g === 1 ? 3 : 8, queue.length), 0, c.id); // 隔幾張就再出現
  flipped = false;
  save(c);
  render();
}

// 測驗答錯：降級，最晚明天再出現
function missWord(c) {
  const due = c.due,
    t1 = day(1);
  rate(c, 1);
  c.due = due < t1 ? due : t1;
  save(c);
}
