// 朗讀

const canSay = () => !!window.speechSynthesis;
const hush = () => window.speechSynthesis?.cancel();
let voices = [];
if (canSay()) {
  const get = () => {
    voices = speechSynthesis.getVoices().filter(v => /^en[-_](US|GB|AU|CA)/i.test(v.lang));
  };
  get();
  speechSynthesis.addEventListener?.("voiceschanged", get);
}
const HER = /samantha|karen|moira|zira|jenny|aria|female|google us english/i,
  HIM = /daniel|alex|aaron|david|guy|fred|(^|[^e])male/i;
function say(lines, rate = 1) {
  if (!canSay()) {
    note("這個瀏覽器不能朗讀，請改用 Chrome 或 Safari");
    return;
  }
  hush();
  const w = voices.find(v => HER.test(v.name)) || voices[0],
    m = voices.find(v => HIM.test(v.name)) || w;
  lines.forEach(([who, t]) => {
    const u = new SpeechSynthesisUtterance(t),
      v = who === "M" ? m : w;
    u.lang = "en-US";
    u.rate = 0.9 * rate;
    if (v) {
      u.voice = v;
      u.lang = v.lang;
    }
    if (who === "M" && m === w) u.pitch = 0.7;
    speechSynthesis.speak(u);
  });
}
const speak = w => say([["W", w]]);
