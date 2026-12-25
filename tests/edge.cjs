// 容易弄丟紀錄或讓人卡住的情況。用法：node tests/edge.cjs [截圖資料夾]
const { chromium } = require("playwright"),
  http = require("http"),
  fs = require("fs"),
  path = require("path"),
  assert = require("assert");
const root = path.join(__dirname, ".."),
  dir = process.argv[2],
  TYPE = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".jpg": "image/jpeg" };
const server = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html"));
  fs.readFile(f, (e, b) => {
    r.writeHead(e ? 404 : 200, { "content-type": TYPE[path.extname(f)] || "text/plain" });
    r.end(e ? "" : b);
  });
});
const KEY = "wordwall-v1",
  wait = (g, ms = 400) => g.waitForTimeout(ms);
const saved = g =>
  g.evaluate(k => JSON.parse(localStorage.getItem(k) || "[]").filter(x => x.w && x.last).length, KEY);
const add = async (g, w, m) => {
  await g.click("#btnAdd");
  await g.fill("#fWord", w);
  await g.fill("#fMean", m);
  await g.click("#addForm .primary");
  await wait(g, 200);
  await g.click("#btnAddClose");
};
const find = async (g, w) => {
  await g.click("#tWords");
  await g.fill("#find", w);
  await wait(g);
  return g.locator("#list").innerText();
};
const start = async g => {
  await g.click("#today button");
  await wait(g);
};
const rate = async (g, k) => {
  await g.click("#btnShow");
  await wait(g, 450);
  await g.click(`#acts button[data-g="${k}"]`);
  await wait(g, 520);
};
const note = g => g.locator("#mode").innerText();

const CASES = {
  "刪掉內建字再加回，重開還在": async open => {
    const g = await open();
    await find(g, "abide");
    await g.locator("#list button").first().click();
    await wait(g);
    await g.click("#btnDel");
    await wait(g);
    await g.click("#setBox .primary");
    await wait(g);
    assert.match(await find(g, "abide"), /找不到/);
    await add(g, "abide", "遵守");
    await g.reload();
    await wait(g);
    assert.match(await find(g, "abide"), /abide\s+遵守/);
    return g;
  },
  "兩個分頁輪流用，紀錄不互相蓋掉": async open => {
    const g = await open(),
      h = await open(g.context());
    await start(g);
    await start(h);
    await rate(g, 3);
    await rate(g, 3);
    await rate(h, 3);
    await rate(g, 3);
    await add2(h); // 甲背 1、2、3，乙重評 1，共 3 個字
    assert.equal(await saved(g), 3);
    await g.reload();
    await wait(g);
    assert.equal(await saved(g), 3);
    assert.match(await find(g, "zebra-test"), /斑馬/);
    return g;
  },
  "一個分頁背，另一個分頁首頁跟著變": async open => {
    const g = await open(),
      h = await open(g.context());
    await start(g);
    await rate(g, 3);
    await wait(g);
    assert.match(await h.locator("#today").innerText(), /19/);
    return h;
  },
  "背過再復原，另一個分頁也復原": async open => {
    const g = await open(),
      h = await open(g.context());
    await start(g);
    await rate(g, 3);
    await g.click("#btnUndo");
    await wait(g);
    assert.equal(await saved(g), 0);
    assert.match(await h.locator("#today").innerText(), /20/);
    return h;
  },
  ...Object.fromEntries(
    ["{}", "null", "5", "{oops", '[null,{"id":"w:abide","w":"abide"},{"id":"cap","n":"x"}]'].map(v => [
      "紀錄壞掉也打得開：" + v,
      async open => {
        const g = await open(
          null,
          `if(!sessionStorage.x){sessionStorage.x=1;localStorage.setItem("${KEY}",${JSON.stringify(v)})}`,
        );
        assert.match(await g.locator("#today").innerText(), /20/);
        await start(g);
        await rate(g, 3);
        assert.equal(await saved(g), 1);
        return g;
      },
    ]),
  ),
  不能存檔時有提示: async open => {
    const g = await open(
      null,
      `Storage.prototype.setItem=()=>{throw new DOMException("x","QuotaExceededError")}`,
    );
    await start(g);
    await rate(g, 3);
    assert.match(await note(g), /不讓網頁存檔/);
    await shot(g, "不能存檔");
    return g;
  },
  不能朗讀時不出聽力題: async open => {
    const g = await open(null, `Object.defineProperty(window,"speechSynthesis",{value:undefined})`);
    await g.click("#tPrac");
    await g.click("#tListen");
    await wait(g);
    assert.match(await note(g), /不能朗讀/);
    assert(await g.locator("#practice").isVisible());
    await shot(g, "不能朗讀");
    return g;
  },
  搜尋不到有寫出來: async open => {
    const g = await open();
    assert.match(await find(g, "qqqq"), /找不到「qqqq」/);
    await shot(g, "搜尋不到");
    return g;
  },
};
const add2 = async h => {
  await h.click("#btnClose");
  await wait(h);
  await h.click("#tHome");
  await add(h, "zebra-test", "斑馬");
};
const shot = (g, n) => dir && g.screenshot({ path: path.join(dir, `edge-${n}.png`) });

server.listen(0, "127.0.0.1", async () => {
  const url = `http://127.0.0.1:${server.address().port}/`,
    b = await chromium.launch();
  let bad = 0;
  const run = async ([name, f]) => {
    const errs = [],
      open = async (ctx, init) => {
        ctx ||= await b.newContext({ viewport: { width: 393, height: 738 }, hasTouch: true, isMobile: true });
        if (init) await ctx.addInitScript(init);
        const g = await ctx.newPage();
        g.setDefaultTimeout(5000);
        g.on("pageerror", e => errs.push(e.message));
        await g.goto(url);
        await wait(g, 500);
        return g;
      };
    try {
      const g = await f(open);
      assert.deepEqual(errs, []);
      await g.context().close();
      console.log("PASS", name);
    } catch (e) {
      bad++;
      console.log("FAIL", name, e.message.split("\n").slice(0, 3).join(" "), errs);
    }
  };
  const todo = Object.entries(CASES);
  await Promise.all(
    [1, 2, 3].map(async () => {
      while (todo.length) await run(todo.shift());
    }),
  );
  await b.close();
  server.close();
  process.exitCode = bad ? 1 : 0;
});
