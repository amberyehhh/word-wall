// 測驗：出題、對答案、錯題、分數

// 測驗：單字、文法、聽力、錯題都走這一套。單字只考背過的字，常錯、還不熟的先考
let test = null,
  T = null; // test：最近一次的日期和成績（會存）。T：正在考的這一回（不存，中途關掉就不算）
const learned = () => [...cards.values()].filter(c => !isNew(c)); // 早期背的字沒有記第一次日期，不能只看 d
function items(c) {
  const w = c.w,
    o = {},
    others = [...cards.values()].filter(x => x.w !== w && x.m !== c.m),
    f = FORM[w],
    q = BY[w];
  if (canSay(w) && others.length > 2)
    o.listen = {
      a: c.m,
      opts: shuffle(others.filter((x, i) => others.findIndex(y => y.m === x.m) === i))
        .slice(0, 3)
        .map(x => x.m),
    };
  if (f) o.form = { s: f[0], a: f[1], opts: f[2], why: f[3] };
  if (q) o.fill = { s: q[3], a: q[4], opts: q[6], zh: q[5] };
  return o;
}
const TURN = ["fill", "listen", "form"];
// 單字測驗。pool：從哪些字裡出，n：幾題
function wordTest(pool, n) {
  const pick = shuffle(pool)
    .sort((a, b) => (b.x || 0) - (b.box || 0) - (a.x || 0) + (a.box || 0))
    .slice(0, n);
  run(
    shuffle(pick).map((c, i) => {
      const o = items(c),
        k = [...TURN.slice(i % 3), ...TURN].find(k => o[k]);
      return k && wordQ(c, k, o);
    }),
    "word",
  );
}
const wordQ = (c, k, o = items(c)) => o[k] && { key: "w:" + c.w + ":" + k, k, c, ...o[k] };
// 題號 → 題目。g:章:題、2:題、3:段:題、4:段:題、w:單字:題型
function byKey(key) {
  const [t, a, b] = key.split(":");
  if (t === "w") {
    const c = [...cards.values()].find(c => c.w === a);
    return c && wordQ(c, b);
  }
  if (t === "g") {
    const q = GRAM[a]?.[1][b];
    return q && { key, k: "gram", s: q[0], a: q[1], opts: q[2], why: q[3], zh: q[4] };
  }
  if (t === "2") {
    const q = P2[a];
    return (
      q && {
        key,
        k: "p2",
        mp3: "p2-" + a,
        ask: q[0],
        a: "ABC"[q[2]],
        list: ["A", "B", "C"],
        say: q[1],
        why: q[3],
        zh: q[4],
      }
    );
  }
  const g = (t === "3" ? P3 : P4)[a],
    q = g?.q[b];
  return (
    q && { key, k: "talk", mp3: "p" + t + "-" + a, ask: q[0], a: q[1], opts: q[2], why: q[3], lines: g.s }
  );
}
const gram = i => GRAM[i][1].map((_, j) => "g:" + i + ":" + j);
const talk = t => (t === 3 ? P3 : P4).map((g, i) => g.q.map((_, j) => t + ":" + i + ":" + j));
// 沒做過的先出，再來是做錯過的
const fresh = ks => shuffle(ks).sort((a, b) => (seen.q[a] ?? -1) - (seen.q[b] ?? -1));
function run(qs, kind) {
  const q = qs.filter(Boolean);
  if (!q.length) return;
  q.forEach(x => {
    x.list = x.list || shuffle([x.a, ...x.opts]);
  });
  T = { q, kind, i: 0, ok: 0, ms: 0, at: 0, pick: null, said: -1, back: view === "review" ? "home" : view };
  setView("test");
}
// 錯題隔 1、3、7 天各考一次，都對就移除；再錯就從頭來
const WGAP = [1, 3, 7],
  wrongDue = () => Object.keys(wrong.q).filter(k => wrong.q[k].due <= day() && byKey(k));
function mark(key, ok) {
  const w = wrong.q[key];
  if (!ok) wrong.q[key] = { due: day(1), k: 0 };
  else if (w && w.due <= day()) {
    if (w.k >= 2) delete wrong.q[key];
    else wrong.q[key] = { due: day(WGAP[w.k + 1]), k: w.k + 1 };
  } else return;
  save(wrong);
}
function testAnswer(w) {
  if (!T || T.pick !== null) return;
  const q = T.q[T.i],
    ok = w === q.a;
  T.pick = q.pick = w;
  T.ms += Date.now() - T.at;
  touch();
  mark(q.key, ok);
  if (ok) T.ok++;
  // 選擇題可能猜對，所以最多只升到「普通」，要在單字卡上想得起來才算熟
  if (q.c) {
    if (!ok) missWord(q.c);
    else if (!isNew(q.c)) {
      const b = q.c.box;
      level(q.c, 3, 3);
      if (q.c.box !== b) save(q.c);
    }
  } else {
    seen.q[q.key] = ok ? 1 : 0;
    save(seen);
  }
  if (T.i === T.q.length - 1 && T.kind === "word")
    save((test = { id: "test", last: day(), ok: T.ok, n: T.q.length }));
  if (q.mp3) hush();
  else if (q.c && q.k !== "listen") speak(q.c.w);
  render();
}
function testNext() {
  if (!T || T.pick === null) return;
  hush();
  T.i = T.see ? T.q.length : T.i + 1;
  T.see = false;
  T.pick = null;
  render();
}
// 分數頁的錯題：點了看那題的解說，看完回到分數
function misses() {
  const d = el("div", "misses");
  T.q.forEach((q, i) => {
    if (q.pick === q.a) return;
    const b = btn("", q.c ? q.c.w : q.ask || q.s.replace("___", q.a), () => {
      T.i = i;
      T.pick = q.pick;
      T.see = true;
      render();
    });
    if (q.c) b.append(el("small", "", q.c.m));
    d.append(b);
  });
  return d.children.length ? [d] : [];
}
// 聽力：用瀏覽器內建語音照稿唸，男女聲用不同的聲音，裝置只有一種聲音時改音高
function play(f, rate = 1) {
  const [t, i] = f.slice(1).split("-");
  say(
    t === "2"
      ? [["M", P2[i][0]], ...P2[i][1].map((x, k) => ["W", "ABC"[k] + ". " + x])]
      : (t === "3" ? P3 : P4)[i].s,
    rate,
  );
}
const EAR =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/></svg>';
function replay(q) {
  const d = el("div", "replay"),
    a = btn("", "", () => play(q.mp3));
  a.innerHTML = EAR;
  a.setAttribute("aria-label", "再聽一次");
  d.append(
    a,
    btn("", "慢速", () => play(q.mp3, 0.75)),
  );
  return d;
}
function script(lines) {
  const d = el("div", "script");
  lines.forEach(([, e, z]) => {
    const p = el("p", "", e);
    p.append(el("span", "", z));
    d.append(p);
  });
  return d;
}
// 做完的畫面：一樣是上面照片、下面內容的卡片
function ending(box, ...body) {
  box.className = "card quiz end";
  box.append(pic({ w: "accomplishment" }), ...body);
}
// 分數要寫清楚是什麼：答對 5/6 題
const score = (t, a, n, unit) => {
  const p = el("p", "num", a + "/" + n);
  p.append(el("small", "", unit));
  return [el("p", "mean", t), p];
};
const said = q => {
  const d = el("div", "said");
  q.list.forEach((w, i) => {
    const p =
      w === q.a
        ? inked("", w + "　*" + q.say[i] + "*")
        : el("p", w === T.pick ? "wrong" : "", w + "　" + q.say[i]);
    d.append(p);
  });
  return d;
};
function renderTest(box) {
  const n = T.q.length,
    q = T.q[T.i],
    opts = $("opts"),
    done = T.pick !== null;
  opts.replaceChildren();
  box.className = "card quiz";
  box.scrollTop = 0;
  $("count").textContent = Math.min(T.i + 1, n) + "/" + n;
  if (!q) {
    $("count").textContent = "";
    ending(
      box,
      ...score("答對", T.ok, n, "題"),
      ...misses(),
      btn("primary wide", "完成", () => setView(T.back === "home" ? "home" : "practice")),
    );
    return;
  }
  // 同一段對話的三題只自動播一次
  if (!done && T.said !== T.i) {
    const same = q.mp3 && T.i && T.q[T.i - 1].mp3 === q.mp3;
    T.at = Date.now();
    T.said = T.i;
    if (q.k === "listen") speak(q.c.w);
    else if (q.mp3 && !same) play(q.mp3);
  }
  const body = (done, real) => {
    if (q.k === "listen" || q.k === "p2") {
      if (!done) {
        const b = sayBtn(q.c?.w);
        b.className = "ear";
        b.setAttribute("aria-label", "再聽一次");
        if (q.mp3) b.onclick = () => play(q.mp3);
        box.append(b);
      } else if (q.c) {
        const l = el("div", "line");
        l.append(el("p", "word", q.c.w), sayBtn(q.c.w));
        box.append(...[l, el("p", "mean", q.c.m), tips(q.c.w)].filter(Boolean));
        fit(l.firstChild);
      } else
        box.append(replay(q), el("p", "sent", q.ask), said(q), el("p", "mean", q.zh), el("p", "sub", q.why));
    } else if (q.k === "talk") {
      // 原文等這段的最後一題答完才給，不然後面的題目就不用聽了
      const last = T.q[T.i + 1]?.mp3 !== q.mp3;
      box.append(replay(q), el("p", "sent", q.ask));
      if (done) {
        box.append(inked("sub", "*" + q.why + "*"));
        if ((last || T.see) && real) {
          box.classList.add("long");
          box.append(script(q.lines));
        }
      }
    } else {
      const [pre, post] = q.s.split("___"),
        p = el("p", "sent");
      p.append(pre, done ? el("mark", "", q.a) : el("span", "gap"), post);
      box.append(p);
      if (done)
        box.append(
          ...[
            el("p", "mean", q.why || q.c.m),
            q.zh ? el("p", "sub", q.zh) : q.why ? el("p", "sub", q.c.w + " " + q.c.m) : tips(q.c.w),
          ].filter(Boolean),
        );
    }
  };
  q.list.forEach((w, i) => {
    const b = btn(done ? (w === q.a ? "right" : w === T.pick ? "wrong" : "off") : "", w, () => testAnswer(w));
    b.disabled = done;
    opts.append(b);
  });
  // 「不會」和「下一題」是同一顆按鈕，答完畫面才不會移位
  opts.hidden = $("qnav").hidden = false;
  $("btnQNext").textContent = T.see ? "回到分數" : done ? "下一題" : "不會";
  $("btnQNext").classList.toggle("skip", !done);
  // 只有單字題答完才放照片，放的是那個字自己的（先放會洩題）。其他題的照片跟題目無關，只拿來染背景色
  const own = q.c && done && src(q.c),
    ph = pic(
      own
        ? q.c
        : {
            w: q.c
              ? q.c.w === "architectural"
                ? "workplace"
                : "architectural"
              : q.k === "gram"
                ? "correspondence"
                : q.key[0] === "4"
                  ? "trainee"
                  : "recruitment",
          },
    );
  const over = () => box.scrollHeight - box.clientHeight > 1;
  box.classList.toggle("own", !!own);
  if (!own) box.classList.add("nopic", "ask");
  box.classList.toggle("up", !q.c);
  opts.classList.toggle("abc", q.k === "p2");
  if (!done && (q.k === "listen" || q.k === "p2"))
    box.style.setProperty("--top", "24px"); // 只有喇叭，靠 margin 置中
  else if (!own && box.clientHeight) {
    // 題目直向置中，用「答完的內容」來算位置，答題前後題目才不會跳
    // 單字題答完會換成照片版面，所以照題目本身置中
    body(done || !(q.c && src(q.c)), false);
    const k = [...box.children],
      h = k[k.length - 1].getBoundingClientRect().bottom - k[0].getBoundingClientRect().top;
    box.replaceChildren();
    box.style.setProperty("--top", Math.max(20, box.clientHeight - h - 12) + "px");
  }
  body(done, true);
  box.prepend(ph);
  // 單字題答完就是一張單字卡，收掉不相干的選項，照片才不會剩一條；其他題放不下才收，再不夠才藏照片
  if (own || (done && over())) opts.querySelectorAll(".off").forEach(b => b.remove());
  if (over()) box.classList.add("nopic");
}
