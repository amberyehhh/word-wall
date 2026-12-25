// 單字的順序、照片、例句

// 照片：單字 → 圖檔，來源 Unsplash
const PIC = Object.fromEntries(
  "brainstorm recruitment culinary signature railway graduation outstanding microphone puzzle seaside accomplishment consultation laptop architectural withdrawal microscope chef overtime trainee workplace reopen applicant apprehensive durable athletic certification gossip cooperate inspector unexpected bankrupt vacancy paperwork proficiency shopper scholarship recruiter correspondence finalize resume"
    .split(" ")
    .map(w => [w === "resume" ? "résumé" : w, "pics/" + w + ".jpg"]),
);
// 沒有照片的字不硬配圖，只拿同主題的照片染背景
const MOOD = {
  辦公: "workplace",
  會議: "brainstorm",
  人事: "recruitment",
  財務: "paperwork",
  採購: "signature",
  物流: "durable",
  出差: "railway",
  餐飲: "culinary",
  購物: "shopper",
  房屋: "architectural",
  健康: "microscope",
  活動: "microphone",
  科技: "laptop",
  製造: "trainee",
  法律: "signature",
  媒體: "microphone",
  交通: "railway",
  生活: "seaside",
  一般: "accomplishment",
};
// words.js：[單字, 中文, 詞組, 句子, 填進空格的字, 句子中文, 錯的選項, 主題]。有照片的先背，再照主題一組一組來
const PICN = Object.keys(PIC),
  BY = Object.fromEntries(WORDS.map(r => [r[0], r])),
  TOPIC = Object.keys(MOOD);
const DECK = [...WORDS].sort(
  (a, b) =>
    !!PIC[b[0]] - !!PIC[a[0]] ||
    PICN.indexOf(a[0]) - PICN.indexOf(b[0]) ||
    TOPIC.indexOf(a[7]) - TOPIC.indexOf(b[7]),
);
const src = c => PIC[c.w];
const pic = c => {
  const i = el("img", "pic");
  i.src = src(c);
  i.alt = "";
  i.draggable = false;
  i.onerror = () => i.remove();
  return i;
};

// 星號包住的字畫螢光筆
const inked = (cls, t) => {
  const p = el("p", cls);
  t.split("*").forEach((x, i) => {
    if (x) p.append(i % 2 ? el("mark", "", x) : x);
  });
  return p;
};
function tips(w) {
  const q = BY[w],
    t = q && [[q[3].replace("___", "*" + q[4] + "*"), q[5]]];
  if (!t) return null;
  const d = el("div", "tips");
  d.setAttribute("aria-label", "例句");
  t.forEach(([e, m]) => {
    const p = inked("", e);
    p.append(el("span", "", m));
    d.append(p);
  });
  return d;
}

// 詞性題（Part 5 最常考的一種）：[句子, 答案, 其他選項, 為什麼]。句子自己寫的
const FORM = {
  applicant: [
    "Each ___ must fill out this form.",
    "applicant",
    ["apply", "application", "applicable"],
    "each 後面要名詞，填表的是人",
  ],
  eligible: [
    "The manager checked each worker's ___ for the bonus.",
    "eligibility",
    ["eligible", "eligibly", "ineligible"],
    "worker's 後面要名詞",
  ],
  certification: [
    "Only ___ technicians may repair the machine.",
    "certified",
    ["certify", "certification", "certifies"],
    "修飾名詞 technicians，要形容詞",
  ],
  managerial: [
    "He applied for a ___ position.",
    "managerial",
    ["manage", "manages", "manageably"],
    "修飾名詞 position，要形容詞",
  ],
  proficiency: [
    "She is ___ in three languages.",
    "proficient",
    ["proficiency", "proficiently", "proficiencies"],
    "is 後面要形容詞",
  ],
};
