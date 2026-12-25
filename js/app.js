// 把按鈕接上功能，最後啟動

async function addMany(rows) {
  let n = 0;
  for (const [w, m, p] of rows) {
    const word = (w || "").trim(),
      mean = (m || "").trim();
    if (!word || !mean) continue;
    // 同一個字再加一次只更新內容，保留複習進度
    let c = [...cards.values()].find(x => x.w.toLowerCase() === word.toLowerCase());
    if (c) Object.assign(c, { m: mean, p: (p || "").trim(), own: 1 });
    else {
      c = { id: newId(), w: word, m: mean, p: (p || "").trim(), box: 0, due: day() };
      cards.set(c.id, c);
      if (queue.filter(i => isNew(cards.get(i))).length < room()) {
        queue.push(c.id);
        total++;
      }
    }
    await save(c);
    n++;
  }
  render();
  return n;
}

$("tHome").onclick = () => setView("home");
$("tWords").onclick = () => setView("words");
$("tPrac").onclick = () => setView("practice");
$("tRand").onclick = () => {
  if (ready) randSheet();
};
$("tListen").onclick = () => {
  if (ready) canSay() ? listenSheet() : note("這個瀏覽器不能朗讀，請改用 Chrome 或 Safari");
};
$("tGram").onclick = () => {
  if (ready) gramSheet();
};
$("tWrong").onclick = () => {
  if (ready) wrongStart();
};
$("btnSetClose").onclick = () => $("setBox").close();
$("setBox").onclick = e => {
  if (e.target === $("setBox")) $("setBox").close();
};
$("btnPause").onclick = () => {
  paused = !paused;
  render();
};
const close = () => {
  if (!busy)
    setView(
      view === "browse"
        ? from
        : view === "review" || (view === "test" && T.back === "home")
          ? "home"
          : "practice",
    );
};
$("btnClose").onclick = () => (view === "test" && T.see ? testNext() : close());
$("find").oninput = renderList;
$("cap").onchange = e => {
  cap.n = +e.target.value;
  save(cap);
  buildQueue();
};
// 手機不自動叫鍵盤，點了欄位才出來；有滑鼠的電腦照舊直接能打字
const keys = matchMedia("(hover:hover) and (pointer:fine)").matches;
$("btnAdd").onclick = () => {
  $("addMsg").textContent = "";
  $("addBox").showModal();
  if (keys) $("fWord").focus();
};
$("btnAddClose").onclick = () => $("addBox").close();
$("addBox").onclick = e => {
  if (e.target === $("addBox")) $("addBox").close();
};
// 刪除要再按一次才真的刪
$("btnDel").onclick = () => {
  const c = cur();
  if (c)
    sheet(
      "刪除",
      btn(
        "primary",
        "刪除 " + c.w,
        shut(() => drop(c)),
      ),
    );
};
async function drop(c) {
  cards.delete(c.id);
  lost.delete(c.id);
  if (BY[c.w]) gone.add(c.id);
  queue = queue.filter(i => i !== c.id);
  rq = rq.filter(i => i !== c.id);
  try {
    await store.del(c.id);
  } catch {
    note("這個瀏覽器不讓網頁存檔，下次打開字還會在");
  }
  setView("words");
}
$("btnQNext").onclick = () => (T.pick === null ? testAnswer("") : testNext());
$("btnShow").onclick = flip;
$("btnUndo").onclick = undo;
$("btnPrev").onclick = () => slide(-1);
$("btnNext").onclick = () => slide(1);
document.querySelectorAll("#acts button").forEach(b => (b.onclick = () => toss(+b.dataset.g)));
$("addForm").addEventListener("submit", async ev => {
  ev.preventDefault();
  if (!ready) return;
  if (!$("many").hidden) return addBulk();
  const n = await addMany([[$("fWord").value, $("fMean").value, $("fPhrase").value]]);
  $("addMsg").textContent = n ? "已加入：" + $("fWord").value.trim() : "";
  if (n) {
    ["fWord", "fMean", "fPhrase"].forEach(i => ($(i).value = ""));
    $("fWord").focus();
  }
});
// 一個／多個：藏起來的那組要停用，不然必填檢查會擋住送出
const addMode = m => {
  $("one").hidden = $("one").disabled = m;
  $("many").hidden = $("many").disabled = !m;
  $("mOne").setAttribute("aria-pressed", !m);
  $("mMany").setAttribute("aria-pressed", m);
  $("addMsg").textContent = "";
  if (keys) $(m ? "fBulk" : "fWord").focus();
};
$("mOne").onclick = () => addMode(false);
$("mMany").onclick = () => addMode(true);
async function addBulk() {
  const rows = $("fBulk")
    .value.split("\n")
    .map(l => l.split(/[|｜\t]/))
    .filter(r => r.length >= 2);
  const n = await addMany(rows);
  $("addMsg").textContent = n ? "已加入 " + n + " 個字。" : "沒有看懂的行。格式是：英文 | 中文";
  if (n) $("fBulk").value = "";
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden && bl) {
    clearTimeout(timer);
    paused = true;
    hush();
    render();
  }
});
document.addEventListener("keydown", ev => {
  if (["home", "practice", "words"].includes(view) || $("addBox").open || $("setBox").open) return;
  if (ev.key === "Escape") return close();
  if (
    /INPUT|TEXTAREA/.test(ev.target.tagName) ||
    (/BUTTON|SUMMARY/.test(ev.target.tagName) && (ev.key === " " || ev.key === "Enter"))
  )
    return;
  if (view === "test") {
    const b = $("opts").children[+ev.key - 1];
    if (T.pick === null) b?.click();
    else if (ev.key === "Enter" || ev.key === "ArrowRight") testNext();
    return;
  }
  if (view === "browse") {
    if (!bl && ev.key === "ArrowRight") slide(1);
    else if (!bl && ev.key === "ArrowLeft") slide(-1);
    else if (bl && ev.key === "ArrowRight") step(1);
    return;
  }
  if (ev.key.toLowerCase() === "z") {
    ev.preventDefault();
    return undo();
  }
  if (!(view === "rand" ? rq : queue).length) return;
  if (ev.key === " " || ev.key === "Enter") {
    ev.preventDefault();
    flip();
  } else if (ev.key === "ArrowRight") toss(3);
  else if (ev.key === "ArrowLeft") toss(1);
  else if (flipped && /^[1-4]$/.test(ev.key)) toss(+ev.key);
});
document.addEventListener("touchstart", () => {}, { passive: true });
drag($("play"));
// 字型晚到或轉螢幕時，單字要重新量一次寬度
const refit = () => {
  const w = document.querySelector("#card .word");
  if (w && !$("play").hidden) fit(w);
};
document.fonts?.addEventListener("loadingdone", refit);
addEventListener("resize", refit);

function init() {
  apply(store.load());
  ready = true;
  buildQueue();
  render();
  try {
    navigator.audioSession.type = "playback";
  } catch {} // iPhone 開靜音鍵時也要唸得出來
}

init();
