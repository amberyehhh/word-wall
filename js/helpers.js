// 小工具：找元素、做元素、日期、洗牌

const shuffle = a => {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const $ = id => document.getElementById(id);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const day = (offset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return (
    d.getFullYear() +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getDate()).padStart(2, "0")
  );
};
const newId = () => "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;

const btn = (cls, text, fn) => {
  const b = el("button", cls, text);
  b.type = "button";
  b.onclick = fn;
  return b;
};
