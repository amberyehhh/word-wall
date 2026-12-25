// 玻璃效果和背景照片

// 玻璃邊緣的折射：畫一張位移圖，越靠邊越把後面的畫面往內拉。只有 Chrome 系的 backdrop-filter 吃得到 SVG 濾鏡
function bend(e, w, h, rad) {
  if (!navigator.userAgentData) return;
  const cv = document.createElement("canvas"),
    x = cv.getContext("2d"),
    rim = Math.min(16, rad),
    max = 26;
  cv.width = w;
  cv.height = h;
  const im = x.createImageData(w, h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const px = i + 0.5 - w / 2,
        py = j + 0.5 - h / 2,
        qx = Math.abs(px) - (w / 2 - rad),
        qy = Math.abs(py) - (h / 2 - rad);
      const ax = Math.max(qx, 0),
        ay = Math.max(qy, 0),
        l = Math.hypot(ax, ay),
        d = rad - l - Math.min(Math.max(qx, qy), 0); // d：離邊多遠
      const t = Math.max(0, 1 - Math.max(d, 0) / rim),
        k = t * t;
      const nx = l ? (ax / l) * Math.sign(px) : qx > qy ? Math.sign(px) : 0,
        ny = l ? (ay / l) * Math.sign(py) : qx > qy ? 0 : Math.sign(py);
      im.data.set([128 - nx * k * 127, 128 - ny * k * 127, 128, 255], (j * w + i) * 4);
    }
  x.putImageData(im, 0, 0);
  const id = "bend-" + e.id,
    sv = document.createElement("div");
  sv.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
  sv.setAttribute("aria-hidden", "true");
  sv.innerHTML = `<svg><filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="1.3" result="b"/><feImage href="${cv.toDataURL()}" x="0" y="0" width="${w}" height="${h}" result="m"/><feDisplacementMap in="b" in2="m" scale="${max * 2}" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`;
  document.body.append(sv);
  e.style.setProperty("--bend", `url(#${id})`);
}
// 底部列的選取框：換頁時滑過去、中途鼓起來，邊緣帶一點黃（跟螢光筆同色系）
{
  const d = $("dock"),
    lens = el("i", "lens"),
    row = el("span"),
    now = () => [...d.querySelectorAll("button")].findIndex(b => b.getAttribute("aria-pressed") === "true");
  lens.setAttribute("aria-hidden", "true");
  row.append(...[...d.querySelectorAll(".ic")].map(s => s.cloneNode(true)));
  lens.append(row);
  d.append(lens);
  let at = now();
  new MutationObserver(() => {
    const i = now();
    if (i < 0 || i === at) return;
    at = i;
    if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    lens.animate([{ scale: 1 }, { scale: 1.28, offset: 0.35 }, { scale: 1 }], {
      duration: 560,
      easing: "ease-out",
    });
    row.animate(
      [
        { filter: "none" },
        { filter: "drop-shadow(1.5px 1.5px 0 #ffd91a)", offset: 0.35 },
        { filter: "drop-shadow(0 0 0 #ffd91a00)" },
      ],
      { duration: 560, easing: "ease-out" },
    );
  }).observe(d, { attributes: true, subtree: true, attributeFilter: ["aria-pressed"] });
}
// 把目前的照片當底光、今天的一張照片當首頁大圖
{
  const url = u => (u ? `url("${u}")` : "none");
  new MutationObserver(() => {
    const im = document.querySelector("#card .pic");
    if (im) document.documentElement.style.setProperty("--amb", url(im.src));
  }).observe($("card"), { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
  new MutationObserver(() => {
    const used = new Set([...document.querySelectorAll("#fan img")].slice(0, 12).map(i => i.src)),
      ok = queue.map(i => cards.get(i)).filter(c => c && src(c)),
      c = ok.find(c => !used.has(new URL(src(c), document.baseURI).href)) || ok[0];
    if (c) document.documentElement.style.setProperty("--hero", url(new URL(src(c), document.baseURI).href));
  }).observe($("today"), { childList: true });
}
bend($("dock"), 246, 60, 30);
