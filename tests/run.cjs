// 用法：node tests/run.cjs 寬 高 light|dark [截圖資料夾]。需要 playwright
const { chromium } = require("playwright");
const A = require("assert"),
  fs = require("fs"),
  http = require("http"),
  path = require("path"),
  R = path.join(__dirname, "..");
const [W, H, sc, out] = [
  +process.argv[2] || 393,
  +process.argv[3] || 738,
  process.argv[4] || "light",
  process.argv[5],
];
const T = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".jpg": "image/jpeg" };
const sv = http.createServer((q, r) => {
  const f = path.join(R, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html"));
  fs.readFile(f, (e, d) => {
    r.writeHead(e ? 404 : 200, { "content-type": T[path.extname(f)] || "text/plain" });
    r.end(d);
  });
});
(async () => {
  await new Promise(r => sv.listen(0, "127.0.0.1", r));
  const b = await chromium.launch();
  let step = "",
    n = 0;
  try {
    const c = await b.newContext({ viewport: { width: W, height: H }, colorScheme: sc });
    await c.addInitScript(() => {
      window.SAID = [];
      const f = speechSynthesis.speak.bind(speechSynthesis);
      speechSynthesis.speak = u => {
        SAID.push(u.text);
        try {
          f(u);
        } catch {}
      };
    });
    const p = await c.newPage(),
      er = [];
    p.on("pageerror", e => er.push(e.message));
    p.on("response", r => r.status() >= 400 && er.push(r.status() + " " + r.url()));
    const ev = x => p.evaluate(x),
      w = t => p.waitForTimeout(t),
      ls = async () => JSON.parse((await ev('localStorage.getItem("wordwall-v1")')) || "[]");
    const shot = async t =>
      out &&
      fs.writeFileSync(`${out}/${W}-${sc}-${String(++n).padStart(2, "0")}${t}.png`, await p.screenshot());
    const wide = async () => A.equal(await ev("document.documentElement.scrollWidth"), W, "橫向超出");
    await p.goto("http://127.0.0.1:" + sv.address().port);
    await w(900);
    step = "首頁";
    A.equal(await ev("cards.size"), 1250);
    A.equal(await p.textContent("#today h1"), "20 個字");
    A.equal((await p.locator("#fan img").count()) >= 20, true);
    A.equal((await ls()).length, 0, "還沒背就寫檔");
    await wide();
    await shot("首頁");
    step = "背字";
    await p.click("#today .primary");
    await w(500);
    const id = await ev("queue[0]");
    await shot("正面");
    await p.click("#btnShow");
    await w(600);
    await shot("背面");
    A.ok((await ev("SAID")).length, "沒唸");
    await p.locator("#acts button").nth(2).click();
    await w(600);
    let d = await ls();
    A.equal(d.filter(x => x.w).length, 1);
    A.equal(d.find(x => x.w).id, id);
    await p.click("#btnUndo");
    await w(500);
    A.equal(await ev("queue[0]"), id);
    step = "背完接測驗";
    await ev("while(queue.length)grade(3)");
    await w(300);
    A.match(await p.textContent("#card"), /考 10 題/);
    await shot("背完");
    await p.locator("#card .primary").click();
    await w(500);
    A.equal(await ev("T.q.length"), 10);
    const kinds = new Set();
    for (let i = 0; i < 10; i++) {
      const k = await ev("T.q[T.i].k");
      if (!kinds.has(k)) await shot("題目" + k);
      await ev(`testAnswer(${i === 2 ? "T.q[T.i].opts[0]" : "T.q[T.i].a"})`);
      await w(120);
      if (!kinds.has(k)) await shot("答完" + k);
      kinds.add(k);
      await p.click("#btnQNext");
      await w(80);
    }
    A.ok(kinds.has("fill") && kinds.has("listen"));
    A.match(await p.textContent("#card .num"), /^9\/10題/);
    A.equal(await p.locator(".misses button").count(), 1);
    await w(300);
    await shot("分數");
    await p.locator("#card .primary").click();
    step = "沒照片的字";
    await ev('rq=[...cards.values()].filter(c=>!src(c)).slice(0,2).map(c=>c.id);rn=2;setView("rand")');
    await w(400);
    await shot("沒照片正面");
    await p.click("#btnShow");
    await w(600);
    await shot("沒照片背面");
    await p.click("#btnClose");
    step = "練習";
    await w(200);
    await shot("練習");
    await p.click("#tRand");
    await w(300);
    await shot("隨機");
    await p.click("#btnSetClose");
    await p.click("#tGram");
    await w(300);
    A.equal(await p.locator(".menu button").count(), 6);
    await shot("文法選單");
    await p.locator(".menu button").first().click();
    await w(400);
    A.equal(await ev("T.q.length"), 10);
    await shot("文法");
    await ev('testAnswer("")');
    await w(200);
    await shot("文法答完");
    await p.click("#btnClose");
    step = "聽力";
    await p.click("#tListen");
    await w(300);
    await ev("SAID.length=0");
    await p.locator(".menu button").first().click();
    await w(400);
    A.equal((await ev("SAID")).length, 4, "一問一答要唸四句");
    await p.click("#btnClose");
    await p.click("#tListen");
    await w(300);
    await p.locator(".menu button").nth(1).click();
    await w(400);
    A.ok((await ev("SAID")).length > 6);
    await shot("對話");
    await p.click("#btnClose");
    step = "單字頁";
    await p.click("#tWords");
    await w(500);
    A.equal(await p.locator("#list li").count(), 1250);
    await wide();
    await shot("單字頁");
    await p.fill("#find", "invoice");
    await w(200);
    A.equal(await p.locator("#list li").count(), 1);
    await p.locator("#list button").first().click();
    await w(400);
    await shot("看單字");
    await p.click("#btnDel");
    await w(300);
    await p.locator("#setIn .primary").click();
    await w(300);
    A.equal(await ev("cards.size"), 1249);
    await p.fill("#find", "");
    await p.evaluate(() => scrollTo(0, 1e7));
    await w(500);
    await p.evaluate(() => scrollTo(0, 1e7));
    await w(300);
    await shot("出處");
    const ab = await p.locator(".about").boundingBox(),
      dk = await p.locator("#dock").boundingBox();
    A.ok(ab.y + ab.height <= dk.y, "出處被底部列蓋住");
    step = "新增";
    await p.click("#btnAdd");
    await w(300);
    await shot("新增");
    await p.fill("#fWord", "zebra");
    await p.fill("#fMean", "斑馬");
    await p.locator("#addForm .primary").click();
    await w(200);
    await p.click("#btnAddClose");
    step = "重開";
    await p.reload();
    await w(900);
    A.equal(await ev("cards.size"), 1250);
    A.ok(await ev('!cards.has("w:invoice")&&[...cards.values()].some(c=>c.w==="zebra")'));
    A.equal(await ev("learned().length"), 20);
    A.ok((await ls()).length < 32, "存太多");
    step = "每個字的背面和題目";
    const bad =
      await ev(`(()=>{const o=[],e=document.getElementById("card"),over=()=>e.scrollHeight-e.clientHeight;
      for(const c of cards.values()){queue=[c.id];flipped=true;view="review";render();if(over()>1)o.push("背面 "+c.w+" "+over());const f=items(c).fill;if(!f)continue;
        T={q:[wordQ(c,"fill")],kind:"x",i:0,ok:0,ms:0,at:0,pick:null,said:0,back:"home"};T.q[0].list=[f.a,...f.opts];view="test";render();if(over()>1)o.push("題目 "+c.w+" "+over());
        const b=document.getElementById("qnav").getBoundingClientRect().bottom;if(b>innerHeight+1)o.push("按鈕超出 "+c.w);T.pick=f.opts[0];render();if(over()>1)o.push("答完 "+c.w+" "+over());}
      return o})()`);
    console.log("放不下", bad.length, bad.slice(0, 12));
    A.equal(bad.length, 0);
    A.deepEqual(er, []);
    console.log(W, H, sc, "PASS");
  } catch (e) {
    console.log(W, H, sc, "FAIL", step, e.message.slice(0, 400));
    process.exitCode = 1;
  }
  await b.close();
  sv.close();
})();
