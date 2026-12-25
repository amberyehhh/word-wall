// 翻面、拖卡、字太長時縮小

let busy = false,
  x0 = null,
  dx = 0,
  moved = false,
  vx = 0,
  px = 0,
  pt = 0; // vx：放手前的速度，每毫秒幾 px
// 翻面：轉到側面看不見時換內容，再轉回正面。正反面同大小，轉完不會跳
async function flip() {
  if (busy) return;
  busy = true;
  // 點下去當下就播：手機只准在點擊的瞬間出聲，等動畫跑完才播可能被擋
  if (!flipped) speak(cards.get(view === "rand" ? rq[0] : queue[0]).w);
  const c = $("card"),
    d = flipped ? -1 : 1,
    turn = (a, b, duration, easing) =>
      c.animate([{ transform: `rotateY(${a}deg)` }, { transform: `rotateY(${b}deg)` }], { duration, easing })
        .finished;
  if (!calm())
    try {
      await turn(0, 90 * d, 150, "ease-in");
    } catch {}
  flipped = !flipped;
  render();
  busy = false;
  if (!calm()) turn(-90 * d, 0, 240, "cubic-bezier(.22,1,.36,1)").catch(() => {});
}
function hint(p) {
  $("hYes").style.opacity = Math.max(0, p);
  $("hNo").style.opacity = Math.max(0, -p);
}
// 飛出去之後才記分，底下那張剛好接上
async function toss(g) {
  if (busy) return;
  busy = true;
  const ok = g > 1;
  const c = $("card"),
    from = c.style.transform || "none";
  if (!calm())
    try {
      await c.animate(
        [{ transform: from }, { transform: `translateX(${ok ? 110 : -110}vw) rotate(${ok ? 14 : -14}deg)` }],
        { duration: 260, easing: "cubic-bezier(.3,.5,.7,1)" },
      ).finished;
    } catch {}
  c.style.transform = "";
  hint(0);
  busy = false;
  grade(g);
  if (!calm())
    c.animate(
      [
        { opacity: 0, transform: "scale(.97)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 220, easing: "cubic-bezier(.22,1,.36,1)" },
    );
}
// 整個背字畫面都能滑，動的是卡片（翻面後卡片變矮，拇指多半在下半部）；點卡片才翻面
function drag(area) {
  const c = $("card");
  let on = false;
  area.onpointerdown = e => {
    on = c.contains(e.target); // 抓住手勢後 click 的目標會變成整個畫面，先記下按在哪
    if (busy || !c.classList.contains("drag") || e.button || e.target.closest("button")) return;
    c.getAnimations().forEach(a => a.cancel()); // 還在彈回就被抓住：停掉動畫，立刻跟手
    x0 = px = e.clientX;
    pt = e.timeStamp;
    dx = vx = 0;
    moved = false;
    area.setPointerCapture(e.pointerId);
  };
  area.onpointermove = e => {
    if (x0 === null) return;
    dx = e.clientX - x0;
    if (Math.abs(dx) > 6) moved = true;
    if (e.timeStamp > pt) {
      vx = (e.clientX - px) / (e.timeStamp - pt);
      px = e.clientX;
      pt = e.timeStamp;
    }
    if (view === "browse") return void (c.style.transform = `translateX(${dx}px)`);
    c.style.transform = `translateX(${dx}px) rotate(${dx / 28}deg)`;
    hint(Math.max(-1, Math.min(1, dx / 90)));
  };
  area.onpointerup = area.onpointercancel = e => {
    if (x0 === null) return;
    x0 = null;
    // 拖過 90px，或輕輕一甩（夠快、方向一致）都算；停住超過 80 毫秒才放手就不算甩
    const flick = e.timeStamp - pt < 80 && Math.abs(vx) > 0.5 && Math.abs(dx) > 30 && vx * dx > 0;
    if (e.type === "pointerup" && (Math.abs(dx) > (view === "browse" ? 60 : 90) || flick))
      return view === "browse" ? slide(dx > 0 ? -1 : 1) : toss(dx > 0 ? 3 : 1);
    const from = c.style.transform;
    c.style.transform = "";
    hint(0);
    if (from && !calm())
      c.animate([{ transform: from }, { transform: "none" }], {
        duration: 260,
        easing: "cubic-bezier(.22,1,.36,1)",
      });
  };
  area.onclick = e => {
    if (view !== "browse" && on && c.classList.contains("drag") && !moved && !e.target.closest("button"))
      flip();
    moved = false;
  };
}
// 單字一律 52px；太長放不下時才縮到剛好一行
function fit(n) {
  const c = n.closest(".card"),
    room = c.clientWidth - (c.querySelector(".pic") ? 96 : 48),
    r = document.createRange();
  n.style.fontSize = "42px";
  r.selectNodeContents(n);
  const w = r.getBoundingClientRect().width / (c.getBoundingClientRect().width / c.offsetWidth || 1);
  if (w > room) n.style.fontSize = Math.floor((42 * room) / w) + "px";
}
function pile(n) {
  $("deck").className = "deck" + (n > 0 ? " pile" : "");
  $("pile").replaceChildren(...unders(n));
}
