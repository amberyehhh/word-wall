// 遺忘曲線：按下按鈕後，算出這個字幾天後再出現。只做計算，不碰畫面和存檔

// 遺忘曲線：跟 Anki 新版同一套算法 FSRS-6，公式和參數照 py-fsrs 官方程式。s：幾天後還有九成機會記得。h：這個字對妳多難（1 到 10）
const W = [
  0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629,
  1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542,
];
const FACTOR = 0.9 ** (-1 / W[20]) - 1,
  hard0 = g => W[4] - Math.exp(W[5] * (g - 1)) + 1,
  clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const MAXGAP = 180; // 最久半年要再看一次
const span = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const before = (d, n) => new Date(Date.parse(d) - n * 864e5).toISOString().slice(0, 10);
// 第 1 版的紀錄只有格數，換算成穩定度接著用，進度不會歸零
const mem = c =>
  c.s
    ? { s: c.s, h: c.h, last: c.last }
    : {
        s: [0.5, 1, 3, 7, 14, 30][c.box || 0],
        h: clamp(5 + (c.x || 0) / 2, 1, 10),
        last: before(c.due, [0, 1, 3, 7, 14, 30][c.box || 0]),
      };
// 按下 g（1 忘了、2 模糊、3 記得、4 很熟）之後的記憶狀態
function learn(c, g) {
  if (isNew(c)) return { s: W[g - 1], h: clamp(hard0(g), 1, 10) };
  const { s, h, last } = mem(c),
    t = Math.max(0, span(last, day())),
    R = (1 + (FACTOR * t) / s) ** -W[20];
  const h2 = clamp(W[7] * hard0(4) + (1 - W[7]) * (h - (W[6] * (g - 3) * (10 - h)) / 9), 1, 10);
  if (t < 1) {
    const k = Math.exp(W[17] * (g - 3 + W[18])) * s ** -W[19];
    return { s: Math.max(0.001, s * (g > 1 ? Math.max(1, k) : k)), h: h2 };
  }
  if (g === 1)
    return {
      s: Math.max(
        0.001,
        Math.min(
          W[11] * h ** -W[12] * ((s + 1) ** W[13] - 1) * Math.exp((1 - R) * W[14]),
          s / Math.exp(W[17] * W[18]),
        ),
      ),
      h: h2,
    };
  return {
    s:
      s *
      (1 +
        Math.exp(W[8]) *
          (11 - h) *
          s ** -W[9] *
          (Math.exp((1 - R) * W[10]) - 1) *
          (g === 2 ? W[15] : 1) *
          (g === 4 ? W[16] : 1)),
    h: h2,
  };
}
// 四個按鈕各隔幾天。第一天學的字還不穩，照 Anki 的做法先短隔：忘了和模糊今天再考，記得明天，很熟 5 天
function gaps(c) {
  const lim = MAXGAP,
    fresh = isNew(c),
    again = missed.has(c.id) || (c.last === day() && c.s);
  if (fresh || again) return [0, fresh || c.d === day() ? 0 : 1, 1, fresh ? 5 : 3].map(x => Math.min(x, lim));
  const [a, b, d] = [2, 3, 4].map(g => Math.round(learn(c, g).s)),
    p = clamp(a, 1, lim),
    q = clamp(Math.max(b, p + 1), 1, lim);
  return [0, p, q, clamp(Math.max(d, q + 1), 1, lim)];
}
const gapText = (n, g) => (n ? n + " 天" : g === 1 ? "馬上" : "等一下");
// 熟悉度 box 0 到 5：記得 +1、很熟 +2，一天最多升一次；忘了 -2，所以熟的字忘一次掉到普通，忘兩次掉到不熟
const LV = ["不熟", "普通", "熟"],
  lv = c => ((c.box || 0) >= 4 ? 2 : (c.box || 0) >= 2 ? 1 : 0);
function level(c, g, top = 5) {
  if (g === 1) {
    c.box = Math.max(0, (c.box || 0) - 2);
    c.x = (c.x || 0) + 1;
    c.up = day();
  } // 忘過的當天不再升
  else if (g > 2 && c.up !== day() && !missed.has(c.id) && (c.box || 0) < top) {
    c.box = Math.min(top, (c.box || 0) + g - 2);
    c.up = day();
  }
}
const rev = c => (c.box || 0) >= 3,
  known = c => (c.box || 0) >= 4;

const isNew = c => !c.d && !c.box && !c.x; // d：第一次背的日期
