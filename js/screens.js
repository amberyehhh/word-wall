// 把目前的狀態畫成畫面

function sayBtn(w) {
  const s = el("button", "say");
  s.type = "button";
  s.setAttribute("aria-label", "聽發音");
  s.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/></svg>';
  s.onclick = ev => {
    ev.stopPropagation();
    speak(w);
  };
  return s;
}

const unders = n =>
  Array.from({ length: Math.min(3, Math.max(0, n)) }, (_, k) => {
    const u = el("div", "under");
    u.style.transform = `translateY(${(k + 1) * 8}px) scale(${1 - (k + 1) * 0.03})`;
    return u;
  }).reverse();

function render() {
  if (!ready) return;
  const all = [...cards.values()],
    play = !["home", "practice", "words"].includes(view);
  $("home").hidden = view !== "home";
  $("practice").hidden = view !== "practice";
  $("words").hidden = view !== "words";
  $("play").hidden = !play;
  $("dock").hidden = play;
  $("tHome").setAttribute("aria-pressed", view === "home");
  $("tPrac").setAttribute("aria-pressed", view === "practice");
  $("tWords").setAttribute("aria-pressed", view === "words");
  if (view === "home") renderHome(all);
  else if (view === "practice") renderPrac();
  else if (view === "words") renderList();
  else renderPlay(all);
}

// 照片牆：每張長短不一，哪欄短就放哪欄
const RATIO = [0.8, 1.25, 0.9, 0.72, 1.1, 0.78, 1.3, 0.85, 1.2, 0.8, 1.05, 0.75, 1.15],
  colN = () => (innerWidth >= 1000 ? 5 : innerWidth >= 640 ? 3 : 2);
let cols = 0,
  from = "words";
function wall(all) {
  const n = (cols = colN()),
    hs = Array(n).fill(0),
    box = hs.map(() => el("div")),
    pics = all.filter(src);
  const ok = pics.filter(known),
    rest = [...queue.map(i => cards.get(i)).filter(src), ...pics.filter(c => !queue.includes(c.id))].filter(
      c => !known(c),
    ),
    list = [];
  rest.slice(0, 20).forEach((c, i) => {
    if (i % 4 === 2 && ok.length) list.push(ok.shift());
    list.push(c);
  });
  list.push(...ok);
  list.forEach((c, i) => {
    const r = RATIO[i % RATIO.length],
      k = hs.indexOf(Math.min(...hs)),
      im = pic(c),
      b = btn("", "", () => {
        from = "home";
        bi = browseList().indexOf(c);
        seenKey = "";
        setView("browse");
      });
    im.className = known(c) ? "on" : "";
    b.style.aspectRatio = r;
    b.setAttribute("aria-label", c.w);
    b.append(im);
    box[k].append(b);
    hs[k] += 1 / r;
  });
  $("fan").replaceChildren(...box);
}
addEventListener("resize", () => {
  if (view === "home" && colN() !== cols) render();
});
const hero = n => {
  const h = el("h1");
  h.append(el("b", "", n), " 個字");
  return h;
};
function renderHome(all) {
  if (qDay !== day()) buildQueue(); // 頁面開著過了午夜，重算今天要背的
  const h = $("today"),
    n = queue.length;
  h.replaceChildren();
  wall(all);
  fire();
  if (!all.length)
    h.append(
      el("h1", "", "還沒有單字"),
      btn("primary", "放回單字", () => {
        gone.clear();
        store.flush();
        location.reload();
      }),
    );
  else if (!n && learned().length > 3 && test?.last !== day())
    h.append(
      el("h1", "", "今天背完了"),
      btn("primary", "考 10 題", () => wordTest(learned(), 10)),
    );
  else if (!n) h.append(el("h1", "", "今天背完了"));
  else
    h.append(
      hero(n),
      btn("primary", n < total ? "繼續" : "開始", () => setView("review")),
    );
}
function fire() {
  const sn = streak && streak.last >= day(-1) ? streak.n : 0,
    sc = $("streak");
  sc.hidden = !sn;
  sc.innerHTML =
    '<svg viewBox="0 0 18 22" aria-hidden="true"><path d="M9.6 0c.7 3.6-1 5.300-2.700 7.100C4.900 9.200 2 11.300 2 15a7 7 0 0 0 14 0c0-3.300-1.700-5.600-3-7.400-.300 1.500-.900 2.500-2 3.200.400-4-.200-8-1.400-10.800z"/></svg>';
  sc.append(sn);
  sc.setAttribute("aria-label", "連續 " + sn + " 天");
}
function renderPrac() {
  const w = wrongDue().length;
  $("nWrong").textContent = w || "";
  $("tWrong").disabled = !w;
  $("tRand").disabled = !cards.size; // 沒有要重考的就變淡，不用另外說明
}
function sheet(title, ...body) {
  $("setBox").setAttribute("aria-label", title);
  $("setIn").replaceChildren(...body);
  if (!$("setBox").open) $("setBox").showModal();
  $("setBox").scrollTop = 0;
}
const shut = fn => () => {
  $("setBox").close();
  fn();
};
const menu = rows => {
  const d = el("div", "menu");
  d.append(
    ...rows.map(([a, b, ks, fn, now]) => {
      const x = btn(now ? "now" : "", "", shut(fn));
      if (a !== "") x.append(el("span", "", a));
      x.append(b);
      if (ks) {
        const n = ks.filter(k => k in seen.q).length,
          m = el("i");
        m.style.setProperty("--v", n / ks.length);
        if (n) x.append(m);
        x.setAttribute("aria-label", b + "，做過 " + n + " 題，共 " + ks.length + " 題");
      }
      return x;
    }),
  );
  return d;
};
// 隨機：玩法、難度、題數，選過的下次還在
const R = { how: "card", lv: -1, n: 10 };
function randSheet() {
  const all = [...cards.values()],
    done = learned(),
    pool = l => (l < 0 ? (done.length ? done : all) : done.filter(c => lv(c) === l));
  if (!pool(R.lv).length) R.lv = -1;
  if (R.how === "test" && done.length < 4) R.how = "card";
  const p = pool(R.lv),
    sizes = [...[5, 10, 20].filter(n => n < p.length), ...(p.length <= 100 ? [999] : [])],
    size = sizes.find(n => n >= R.n) || 20;
  const row = (key, opts, label) => {
    const d = el("div", "pick");
    d.style.setProperty("--n", opts.length);
    d.setAttribute("role", "group");
    d.setAttribute("aria-label", label);
    d.append(
      ...opts.map(([v, t, off]) => {
        const b = btn("", t, () => {
          R[key] = v;
          randSheet();
        });
        b.disabled = !!off;
        b.setAttribute("aria-pressed", key === "n" ? v === size : R[key] === v);
        return b;
      }),
    );
    return d;
  };
  sheet(
    "隨機",
    row(
      "how",
      [
        ["card", "單字卡"],
        ["test", "測驗", done.length < 4],
        ["fast", "快看"],
      ],
      "玩法",
    ),
    row("lv", [[-1, "混合"], ...LV.map((t, i) => [i, t, !pool(i).length])], "難度"),
    row(
      "n",
      sizes.map(n => [n, n === 999 ? p.length : n]),
      "題數",
    ),
    btn(
      "primary",
      "開始",
      shut(() => {
        if (R.how === "test") return wordTest(p, R.n);
        const ids = shuffle(p)
          .slice(0, R.n)
          .map(c => c.id);
        if (R.how === "fast") return flash(ids);
        missedKeep();
        rq = ids;
        rn = ids.length;
        setView("rand");
      }),
    ),
  );
}
const missedKeep = () => {
  if (qDay !== day()) buildQueue();
}; // 過了午夜先換成今天的進度
// 快看：每 3 秒自動換下一張，邊看邊聽，不用按
function flash(ids) {
  from = "practice";
  setView("home");
  bl = ids;
  bi = 0;
  paused = false;
  seenKey = "";
  view = "browse";
  render();
}
function listenSheet() {
  const a = P2.map((_, i) => "2:" + i),
    b = talk(3),
    c = talk(4);
  const three = g => {
    const o = fresh(g.map(x => x[0])).slice(0, 3);
    run(o.flatMap(k => g.find(x => x[0] === k)).map(byKey), "listen");
  };
  sheet(
    "聽力",
    menu([
      ["", "一問一答", a, () => run(fresh(a).slice(0, 10).map(byKey), "listen")],
      ["", "對話", b.flat(), () => three(b)],
      ["", "短文", c.flat(), () => three(c)],
    ]),
  );
}
const gramSheet = () =>
  sheet(
    "文法",
    menu(
      GRAM.map((g, i) => [i + 1, g[0], gram(i), () => run(fresh(gram(i)).slice(0, 10).map(byKey), "gram")]),
    ),
  );
const wrongStart = () => run(wrongDue().slice(0, 20).map(byKey), "wrong");

const cur = () => browseList()[bi % (browseList().length || 1)];

// 詞組挖空，留第一個字母：有資格的＝qualified、eligible、entitled，不給提示會分不出要考哪個
function blank(c) {
  const p = el("p", "phrase"),
    i = (c.p || "").toLowerCase().indexOf(c.w.toLowerCase()),
    g = el("span", "gap");
  p.append((i < 0 ? "" : c.p.slice(0, i)) + c.w[0], g, i < 0 ? "" : c.p.slice(i + c.w.length));
  return p;
}

function renderPlay(all) {
  const br = view === "browse",
    box = $("card"),
    Q = view === "rand" ? rq : queue,
    N = view === "rand" ? rn : total,
    L = br ? browseList() : [];
  box.replaceChildren();
  box.className = "card";
  pile(0);
  $("show").hidden =
    $("acts").hidden =
    $("nav").hidden =
    $("autonav").hidden =
    $("opts").hidden =
    $("qnav").hidden =
      true;
  $("btnDel").hidden = true;
  $("btnUndo").hidden = view === "test" || br;
  $("btnUndo").disabled = !past.length;
  if (view === "test") return renderTest(box);
  if (br && !L.length) return setView("words");
  if (bl && bi >= L.length) {
    const ids = bl;
    $("count").textContent = "";
    ending(
      box,
      el("p", "mean", "看完了"),
      btn("primary wide", "考這 " + ids.length + " 個字", () => {
        const w = L;
        from = "practice";
        setView("practice");
        wordTest(w, w.length);
      }),
      btn("plain wide", "再看一次", () => flash(ids)),
    );
    return;
  }
  $("bar").style.setProperty("--v", br ? ((bi % L.length) + 1) / L.length : N ? (N - Q.length) / N : 1);
  $("count").textContent = br ? (bi % L.length) + 1 + "/" + L.length : Q.length;
  if (!br && !Q.length) {
    ending(
      box,
      ...(view === "review" && total
        ? score("記得", total - missed.size, total, "個字")
        : [el("p", "mean", "練完了")]),
      ...(view === "review" && total && learned().length > 3 && test?.last !== day()
        ? [
            btn("primary wide", "考 10 題", () => wordTest(learned(), 10)),
            btn("plain wide", "先不考", () => setView("home")),
          ]
        : [btn("primary wide", "完成", () => setView(view === "rand" ? "practice" : "home"))]),
    );
    return;
  }
  const c = br ? L[bi % L.length] : cards.get(Q[0]);
  if (br) flipped = false;
  if (!src(c))
    document.documentElement.style.setProperty(
      "--amb",
      `url("${new URL("pics/" + MOOD[BY[c.w]?.[7] || "一般"] + ".jpg", document.baseURI).href}")`,
    );
  // 這張和下一張的照片先載好，翻面才不會閃一下空白
  if (!br)
    for (const id of Q.slice(0, 2)) {
      const u = src(cards.get(id));
      if (u) new Image().src = u;
    }
  // 背面永遠是照片、英文、中文、詞組、考點。正面三種：第一次背＝照片加英文；之後＝只有英文；連對 3 次＝中文加挖空的詞組
  const back = br || flipped;
  box.classList.add("front");
  if (!back && rev(c)) box.append(el("p", "ask", c.m), blank(c));
  else {
    const w = el("p", "word"),
      line = el("div", "line"),
      say = canSay(c.w) && sayBtn(c.w);
    w.textContent = c.w.split(" ").join("\n");
    if (src(c) && (back || isNew(c))) {
      box.append(pic(c), line);
      line.append(w);
      if (say) line.append(say);
    } else {
      box.append(w);
      if (say) box.append(say);
    }
    if (back) box.append(...[el("p", "mean", c.m), c.p && el("p", "phrase", c.p), tips(c.w)].filter(Boolean));
    fit(w);
  }
  if (br) {
    $("nav").hidden = $("btnDel").hidden = !!bl;
    $("autonav").hidden = !bl;
    if (!bl) {
      box.classList.add("drag");
    }
    if (seenKey !== c.id) {
      seenKey = c.id;
      speak(c.w);
    } // 換到新卡片時自動唸一次
    clearTimeout(timer);
    if (bl) {
      $("btnPause").innerHTML =
        `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${paused ? "M8 5.500v13l10.500-6.500z" : "M9 6v12M15 6v12"}"/></svg>`;
      $("btnPause").setAttribute("aria-label", paused ? "繼續" : "暫停");
      if (!paused) timer = setTimeout(() => step(1), 3000);
    }
  } else {
    box.classList.add("drag");
    pile(Q.length - 1);
    $("acts").hidden = !flipped;
    $("show").hidden = flipped;
    if (flipped) {
      const n = view === "rand" && !isNew(c) ? [0, null, null, null] : gaps(c);
      document.querySelectorAll("#acts small").forEach((e, i) => {
        e.textContent = n[i] === null ? "" : gapText(n[i], i + 1);
        e.hidden = n.includes(null);
      });
    }
  }
}

function renderList() {
  const all = browseList();
  const f = $("find").value.trim().toLowerCase();
  $("find").placeholder = "搜尋 " + all.length + " 個字";
  $("cap").value = cap.n;
  $("list").replaceChildren(
    ...all.flatMap((c, i) => {
      if (f && !(c.w + " " + c.m).toLowerCase().includes(f)) return [];
      const li = el("li"),
        b = btn("", "", () => {
          from = "words";
          bi = i;
          seenKey = "";
          setView("browse");
        });
      // 沒照片的字：單字直接印在白底上，跟卡片正面一致，下面不再重複
      if (src(c)) {
        const im = pic(c);
        if (known(c)) im.classList.add("on");
        im.loading = "lazy";
        b.append(im, el("span", "w", c.w));
      } else b.append(el("span", "tile", c.w));
      b.append(el("span", "m", c.m));
      li.append(b);
      return [li];
    }),
  );
  if (!$("list").firstChild)
    $("list").append(el("li", "none", f ? `找不到「${$("find").value.trim()}」` : "還沒有單字"));
}
