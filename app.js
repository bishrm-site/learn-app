/* Learn with Me: photo -> lesson with audio, pronunciation, English and Malayalam. */
const SUBJ = {
  kannada: { n: "Kannada", e: "🅰️", c: "var(--kn)", l: "kn" }, english: { n: "English", e: "📘", c: "var(--en)", l: "en" },
  maths: { n: "Maths", e: "🔢", c: "var(--ma)", l: "en" }, evs: { n: "EVS", e: "🌱", c: "var(--ev)", l: "en" },
  hindi: { n: "Hindi", e: "🕉️", c: "var(--hi)", l: "hi" }, other: { n: "Other", e: "⭐", c: "var(--ot)", l: "en" },
};
const BCP = { kn: "kn-IN", en: "en-IN", ml: "ml-IN", hi: "hi-IN" };
const KEY = "learn-lessons", CODEKEY = "learn-code";
const S = { view: "home", from: "home", addTo: null, imp: "", lessons: [], id: null, tab: "read", filter: "all", cfg: {}, code: "", files: [], subj: "kannada", title: "", busy: false, pl: "", tok: 0, rev: {}, pq: null, toast: "", fun: 0 };
try { S.lessons = JSON.parse(localStorage.getItem(KEY) || "[]"); S.code = localStorage.getItem(CODEKEY) || ""; } catch { S.lessons = []; }
for (const l of S.lessons) if (!Array.isArray(l.pics)) l.pics = [];
S.sync = ""; S.del = {}; const snap = {};
try { S.del = JSON.parse(localStorage.getItem("learn-del") || "{}") || {}; } catch { S.del = {}; }
for (const l of S.lessons) snap[l.id] = JSON.stringify({ ...l, u: 0 });
const save = () => {
  for (const l of S.lessons) { const j = JSON.stringify({ ...l, u: 0 }); if (snap[l.id] !== j) { l.u = Date.now(); snap[l.id] = j; } }
  try { localStorage.setItem(KEY, JSON.stringify(S.lessons)); localStorage.setItem("learn-del", JSON.stringify(S.del)); } catch { say("Storage is full. Delete an old chapter."); }
  clearTimeout(save.t); save.t = setTimeout(() => sync(), 1500);
};
let syncing = false;
async function sync(manual) {
  if (!S.cfg.sync || syncing || S.busy) return;
  syncing = true; S.sync = "busy"; if (manual) draw();
  try {
    const slim = () => S.lessons.map((l) => { const { pics, ...r } = l; return { ...r, np: (pics || []).length }; });
    let r = await post("/api/sync", { lessons: slim(), del: S.del });
    if (r.status === 401) { const c = prompt("Please enter the access code"); if (!c) throw new Error("code"); S.code = c.trim(); localStorage.setItem(CODEKEY, S.code); r = await post("/api/sync", { lessons: slim(), del: S.del }); }
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "sync " + r.status);
    const m = await r.json(), before = JSON.stringify(S.lessons.map((l) => [l.id, l.u]));
    const mine = new Map(S.lessons.map((l) => [l.id, l]));
    S.lessons = m.lessons.map((o) => { const x = mine.get(o.id); if (x && (+x.u || 0) >= (+o.u || 0)) return x; const l = norm(o); l.np = +o.np || 0; if (x && x.pics && x.pics.length === l.np) l.pics = x.pics; l.id = String(o.id).slice(0, 40); l.stars = Math.max(0, Math.min(5, +o.stars || 0)); l.created = +o.created || Date.now(); l.u = +o.u || 0; return l; });
    S.del = m.del || {};
    for (const l of S.lessons) snap[l.id] = JSON.stringify({ ...l, u: 0 });
    localStorage.setItem(KEY, JSON.stringify(S.lessons)); localStorage.setItem("learn-del", JSON.stringify(S.del));
    await syncPics();
    S.sync = "ok"; if (S.id && !S.lessons.some((l) => l.id === S.id)) { S.id = null; if (S.view === "lesson") S.view = "home"; }
    if (manual || before !== JSON.stringify(S.lessons.map((l) => [l.id, l.u]))) draw();
  } catch (e) { S.sync = "err"; if (manual) say("Could not sync. Check internet and try again."); else draw(); }
  syncing = false;
}
const picSig = (l) => (l.pics || []).length + ":" + (l.pics || []).reduce((n, p) => n + p.img.length, 0);
async function syncPics() {
  let pu = {}; try { pu = JSON.parse(localStorage.getItem("learn-pu") || "{}"); } catch {}
  let ch = false;
  for (const l of S.lessons) {
    try {
      if (l.pics && l.pics.length) { if (pu[l.id] !== picSig(l)) { const r = await post("/api/pics", { id: l.id, pics: l.pics }); if (r.ok) { pu[l.id] = picSig(l); ch = true; } } }
      else if (l.np > 0) { const r = await post("/api/pics", { id: l.id, get: true }); if (r.ok) { const j = await r.json(), n = norm({ pics: j.pics }); if (n.pics.length) { l.pics = n.pics; snap[l.id] = JSON.stringify({ ...l, u: 0 }); pu[l.id] = picSig(l); ch = true; } } }
    } catch (e) {}
  }
  if (ch) { try { localStorage.setItem(KEY, JSON.stringify(S.lessons)); localStorage.setItem("learn-pu", JSON.stringify(pu)); } catch {} draw(); }
}
document.addEventListener("visibilitychange", () => { if (!document.hidden) sync(); });
setInterval(() => { if (!document.hidden) sync(); }, 60000);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const cur = () => { const l = S.lessons.find((x) => x.id === S.id); if (l && !Array.isArray(l.pics)) l.pics = []; return l; };
const totalStars = () => S.lessons.reduce((a, l) => a + (l.stars || 0), 0);
function say(t) { S.toast = t; draw(); setTimeout(() => { S.toast = ""; draw(); }, 2600); }

/* ---------- audio ---------- */
let VOICES = [];
const loadVoices = () => { VOICES = (window.speechSynthesis && speechSynthesis.getVoices()) || []; };
if (window.speechSynthesis) { loadVoices(); speechSynthesis.onvoiceschanged = () => { loadVoices(); draw(); }; }
const hasVoice = (l) => !VOICES.length || VOICES.some((v) => v.lang.toLowerCase().replace("_", "-").startsWith(l));
function voiceFor(l) {
  const tag = BCP[l].toLowerCase();
  return VOICES.find((v) => v.lang.toLowerCase().replace("_", "-") === tag) || VOICES.find((v) => v.lang.toLowerCase().startsWith(l)) || null;
}
function speak(text, l, tok) {
  return new Promise((res) => {
    if (!window.speechSynthesis || !text) return res();
    const u = new SpeechSynthesisUtterance(text); u.lang = BCP[l] || "en-IN"; u.rate = l === "en" ? 0.85 : 0.75; u.pitch = 1.05;
    const v = voiceFor(l); if (v) u.voice = v;
    u.onend = u.onerror = () => res();
    if (tok !== S.tok) return res();
    speechSynthesis.speak(u);
  });
}
function stop() { S.tok++; S.pl = ""; if (window.speechSynthesis) speechSynthesis.cancel(); mark(); }
const mark = () => document.querySelectorAll(".play").forEach((b) => b.classList.toggle("on", b.dataset.k === S.pl));
async function play(key, items) {
  if (!window.speechSynthesis) return say("This browser cannot speak. Try Chrome or Edge.");
  if (S.pl === key) return stop();
  stop(); const tok = ++S.tok; S.pl = key; mark();
  if (window.speechSynthesis.paused) speechSynthesis.resume();
  for (const [t, l] of items) { if (tok !== S.tok) return; await speak(t, l, tok); await new Promise((r) => setTimeout(r, 250)); }
  if (tok === S.tok) { S.pl = ""; mark(); }
}
const L0 = () => (cur() && cur().lang) || "kn";
const sayLine = (i, w) => { const x = cur().lines[i], o = [x.t, L0()], e = [x.en, "en"], m = [x.ml, "ml"]; play("l" + i + w, w === "all" ? [o, e, m] : [w === "o" ? o : w === "en" ? e : m]); };
const sayWord = (i) => { const x = cur().words[i]; play("w" + i, [[x.t, L0()], [x.en, "en"], [x.ml, "ml"]]); };
const sayQA = (i, p) => { const x = cur().qa[i][p]; play("q" + i + p, [[x.t, L0()], [x.en, "en"], [x.ml, "ml"]]); };
const sayMath = (i) => { const m = cur().maths[i]; play("m" + i, [[m.q, "en"], ...(S.rev[i] ? m.steps.map((s) => [s, "en"]).concat([[m.ml, "ml"]]) : [])]); };
const sayText = (k, t, l) => play(k, [[t, l]]);

/* ---------- photos ---------- */
function shrink(file) {
  const draw2 = (src, w, h) => { const k = Math.min(1, 1400 / Math.max(w, h)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", 0.8); };
  const load = (url, revoke) => new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => { try { res(draw2(im, im.naturalWidth || im.width, im.naturalHeight || im.height)); } catch (e) { rej(e); } if (revoke) URL.revokeObjectURL(url); };
    im.onerror = () => { if (revoke) URL.revokeObjectURL(url); rej(new Error("image decode failed")); }; im.src = url;
  });
  const reader = () => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error || new Error("read failed")); r.readAsDataURL(file); });
  const bitmap = () => createImageBitmap(file).then((bm) => { const d = draw2(bm, bm.width, bm.height); bm.close && bm.close(); return d; });
  const raw = () => file.type === "image/jpeg" && file.size < 3200000 ? reader() : Promise.reject(new Error("no raw fallback"));
  const tries = [() => load(URL.createObjectURL(file), true), () => reader().then((u) => load(u, false)), bitmap, raw]; let last;
  return tries.reduce((p, t) => p.catch((e) => { last = e; return t(); }), Promise.reject(new Error("start"))).catch((e) => { throw new Error((e && e.message) || (last && last.message) || "unknown"); });
}
async function pick(inp) {
  const fs = [...inp.files].slice(0, 4 - S.files.length);
  for (const f of fs) { try { S.files.push(await shrink(f)); } catch (e) { say("Could not open this photo (" + (f.type || "unknown type") + ", " + Math.round(f.size / 1024) + " KB): " + e.message); } }
  inp.value = ""; draw();
}
const dropPhoto = (i) => { S.files.splice(i, 1); draw(); };
const FUN = ["Reading the pages...", "Finding the new words...", "Writing the meanings...", "Making pictures and quizzes...", "Almost ready..."];
async function makeLesson() {
  if (!S.files.length) return say("Add a photo of the page first");
  S.busy = true; S.fun = 0; draw();
  const t = setInterval(() => { S.fun = Math.min(FUN.length - 1, S.fun + 1); const e = document.getElementById("fun"); if (e) e.textContent = FUN[S.fun]; }, 6000);
  try {
    let r = await post("/api/analyze", { images: S.files.map((d) => d.split(",")[1]), subject: S.subj });
    if (r.status === 401) { const c = prompt("Please enter the access code"); if (!c) throw new Error("Access code needed"); S.code = c.trim(); localStorage.setItem(CODEKEY, S.code); r = await post("/api/analyze", { images: S.files.map((d) => d.split(",")[1]), subject: S.subj }); }
    const j = await r.json(); if (!r.ok) throw new Error(j.error || "Something went wrong");
    let l = norm(j.lesson); l.pics = await cropPics(S.files, j.lesson && j.lesson.pics); const tgt = S.addTo && S.lessons.find((x) => x.id === S.addTo);
    if (tgt) { const seen = new Set(tgt.lines.map((x) => x.t)), sw = new Set(tgt.words.map((x) => x.t)), sq = new Set(tgt.qa.map((x) => x.q.t));
      tgt.lines.push(...l.lines.filter((x) => !seen.has(x.t))); tgt.words.push(...l.words.filter((x) => !sw.has(x.t))); tgt.qa.push(...l.qa.filter((x) => !sq.has(x.q.t)));
      tgt.maths.push(...l.maths); tgt.quiz.push(...l.quiz); tgt.pics = (tgt.pics || []).concat(l.pics).slice(0, 10); l = tgt; S.pq = null; }
    else { if (S.title.trim()) l.title = S.title.trim(); if (S.subj !== "other" && !SUBJ[l.subject]) l.subject = S.subj; l.demo = !!j.demo; S.lessons.unshift(l); }
    save(); S.files = []; S.title = ""; S.addTo = null; S.id = l.id; S.tab = firstTab(l); S.view = "lesson"; S.rev = {};
    if (j.demo) setTimeout(() => say("Demo lesson. Add the AI key to read your own photos."), 400);
  } catch (e) { say(e.message || "Something went wrong"); }
  clearInterval(t); S.busy = false; draw();
}
const loadImg = (src) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error("img")); im.src = src; });
async function cropPics(files, raw) {
  const out = [];
  for (const p of (Array.isArray(raw) ? raw : []).slice(0, 8)) {
    try {
      const pg = files[Math.round(+p.page || 1) - 1], b = Array.isArray(p.box) ? p.box.map(Number) : []; if (!pg || b.length !== 4 || b.some((n) => !isFinite(n))) continue;
      let [y1, x1, y2, x2] = b.map((n) => Math.max(0, Math.min(1000, n))); if (y2 <= y1 || x2 <= x1) continue;
      const w = x2 - x1, h = y2 - y1; if (w < 80 || h < 80 || (w > 940 && h > 940)) continue;
      const px = w * 0.04, py = h * 0.04; x1 = Math.max(0, x1 - px); x2 = Math.min(1000, x2 + px); y1 = Math.max(0, y1 - py); y2 = Math.min(1000, y2 + py);
      const im = await loadImg(pg), sx = (x1 / 1000) * im.naturalWidth, sy = (y1 / 1000) * im.naturalHeight, sw = ((x2 - x1) / 1000) * im.naturalWidth, sh = ((y2 - y1) / 1000) * im.naturalHeight;
      const k = Math.min(1, 520 / Math.max(sw, sh)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
      const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, sx, sy, sw, sh, 0, 0, c.width, c.height);
      const img = c.toDataURL("image/jpeg", 0.8); if (img.length > 150000) continue;
      out.push({ t: String(p.t || "").slice(0, 60), en: String(p.en || "").slice(0, 60), ml: String(p.ml || "").slice(0, 60), img });
    } catch (e) {}
  }
  return out;
}
const post = (u, b) => fetch(u, { method: "POST", headers: { "Content-Type": "application/json", "x-code": S.code }, body: JSON.stringify(b) });
function norm(x) {
  const a = (v) => (Array.isArray(v) ? v : []), s = (v) => String(v ?? ""), tx = (o) => ({ t: s(o && o.t), r: s(o && o.r), en: s(o && o.en), ml: s(o && o.ml) });
  const sub = SUBJ[x && x.subject] ? x.subject : "other";
  return { id: "l" + Date.now() + Math.random().toString(36).slice(2, 6), title: s(x && x.title) || "New chapter", subject: sub, lang: BCP[x && x.lang] ? x.lang : SUBJ[sub].l, stars: 0, created: Date.now(),
    lines: a(x.lines).slice(0, 60).map(tx), words: a(x.words).slice(0, 30).map((w) => ({ ...tx(w), emoji: s(w && w.emoji) || "✨" })),
    pics: a(x.pics).slice(0, 10).filter((p) => p && typeof p.img === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(p.img) && p.img.length < 160000).map((p) => ({ t: s(p.t), en: s(p.en), ml: s(p.ml), img: p.img })),
    qa: a(x.qa).slice(0, 20).map((p) => ({ q: tx(p && p.q), a: tx(p && p.a) })),
    maths: a(x.maths).slice(0, 15).map((m) => ({ q: s(m.q), type: s(m.type), a: +m.a || 0, b: +m.b || 0, emoji: s(m.emoji) || "🔵", steps: a(m.steps).map(s), answer: s(m.answer), ml: s(m.ml) })),
    quiz: a(x.quiz).slice(0, 15).filter((q) => a(q.opts).length >= 2).map((q) => ({ q: s(q.q), opts: a(q.opts).map(s), ans: Math.max(0, Math.min(a(q.opts).length - 1, +q.ans || 0)), why: s(q.why) })) };
}
const firstTab = (l) => (l.lines.length ? "read" : l.words.length ? "words" : l.maths.length ? "maths" : l.qa.length ? "qa" : "practice");

/* ---------- maths pictures ---------- */
const items = (n, e, x = 0) => Array.from({ length: n }, (_, i) => `<i class="${i >= n - x ? "x" : ""}">${esc(e)}</i>`).join("");
const grp = (n, e, x = 0) => n > 30 ? blocks(n) : `<span class="grp">${items(n, e, x)}</span>`;
const blocks = (n) => `<span class="grp" style="align-items:flex-end"><span class="blk">${'<span class="ten"></span>'.repeat(Math.floor(n / 10))}${'<span class="one"></span>'.repeat(n % 10)}</span><small class="mut"> ${Math.floor(n / 10)} tens ${n % 10} ones</small></span>`;
function numline(a, b, sub) {
  const end = sub ? a : a + b, N = Math.max(end, a) + 1, W = 28; if (N > 24) return "";
  const x = (v) => 14 + v * W, to = sub ? a - b : a + b; let s = `<svg viewBox="0 0 ${N * W + 20} 74" style="width:100%;max-width:${N * W + 20}px"><line x1="10" y1="48" x2="${N * W + 8}" y2="48" stroke="#241A4D" stroke-width="3"/>`;
  for (let v = 0; v <= N; v++) s += `<line x1="${x(v)}" y1="42" x2="${x(v)}" y2="54" stroke="#241A4D" stroke-width="2"/><text x="${x(v)}" y="68" font-size="11" text-anchor="middle" fill="#241A4D">${v}</text>`;
  const m = (x(a) + x(to)) / 2;
  s += `<path d="M${x(a)} 42 Q${m} 4 ${x(to)} 42" fill="none" stroke="#A855F7" stroke-width="3" stroke-dasharray="5 4"/><circle cx="${x(a)}" cy="48" r="6" fill="#FFC93C"/><circle cx="${x(to)}" cy="48" r="7" fill="#22C55E"/></svg>`;
  return `<div class="cen mut" style="font-size:14px">Number line</div>` + s;
}
function vis(m, show) {
  const e = m.emoji, a = Math.max(0, Math.floor(m.a)), b = Math.max(0, Math.floor(m.b)); let h = "", eq = "";
  if (m.type === "add") { h = grp(a, e) + `<span class="op">+</span>` + grp(b, e); eq = `${a} + ${b} = ${a + b}`; if (show && a + b <= 20) h += numline(a, b, false); }
  else if (m.type === "sub" && b <= a) { h = grp(a, e, Math.min(b, 30)) + `<div class="mut" style="font-size:14px">Cross out ${b}</div>`; eq = `${a} − ${b} = ${a - b}`; if (show && a <= 20) h += numline(a, b, true); }
  else if (m.type === "mul" && a <= 10 && b <= 10 && a * b <= 60) { h = Array.from({ length: a }, () => grp(b, e)).join(`<span class="op">+</span>`); eq = `${a} × ${b} = ${a * b}`; }
  else if (m.type === "div" && b > 0 && b <= 10 && a % b === 0 && a <= 60) { h = Array.from({ length: b }, () => grp(a / b, e)).join(""); eq = `${a} ÷ ${b} = ${a / b}`; }
  else if (m.type === "count" && a > 0) { h = grp(a, e); eq = `${a}`; }
  else return "";
  return `<div class="vis">${h}${show ? `<div class="eq pop">${esc(eq)}</div>` : ""}</div>`;
}

/* ---------- practice ---------- */
const shuf = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function build(l) {
  const qs = [], W = l.words.filter((w) => w.en);
  W.forEach((w) => { const o = shuf([w.en, ...shuf(W.filter((x) => x !== w).map((x) => x.en)).slice(0, 3)]); if (o.length >= 2) qs.push({ k: "mean", say: [w.t, l.lang], q: `What does “${w.t}” mean?`, big: w.emoji, opts: o, ans: o.indexOf(w.en), why: `${w.t} (${w.r}) means ${w.en}.` }); });
  W.forEach((w) => { const o = shuf([w.t, ...shuf(W.filter((x) => x !== w).map((x) => x.t)).slice(0, 3)]); if (o.length >= 2) qs.push({ k: "listen", say: [w.t, l.lang], q: "Listen and tap the word you hear", big: "🔊", opts: o, ans: o.indexOf(w.t), why: `It was ${w.t} (${w.en}).`, auto: true }); });
  l.quiz.forEach((q) => qs.push({ k: "quiz", q: q.q, opts: q.opts, ans: q.ans, why: q.why }));
  l.maths.forEach((m) => { const r = m.type === "add" ? m.a + m.b : m.type === "sub" ? m.a - m.b : m.type === "mul" ? m.a * m.b : m.type === "div" && m.b ? m.a / m.b : m.type === "count" ? m.a : null;
    if (r == null || !Number.isFinite(r) || r < 0) return; const o = shuf([...new Set([r, r + 1, Math.max(0, r - 1), r + 2, r + 10].map(String))]).slice(0, 4); if (!o.includes(String(r))) o[0] = String(r);
    qs.push({ k: "math", q: m.q, big: m.emoji, opts: o, ans: o.indexOf(String(r)), why: m.steps.join(" ") || `The answer is ${r}.`, vis: m }); });
  return shuf(qs).slice(0, 10);
}
function startPractice() { const l = cur(), qs = build(l); if (!qs.length) return say("This chapter needs more content to practise"); stop(); S.pq = { qs, i: 0, sc: 0, pick: -1, done: false }; S.tab = "practice"; draw(); autoSay(); }
function autoSay() { const q = S.pq && S.pq.qs[S.pq.i]; if (q && q.auto) setTimeout(() => sayText("pq", q.say[0], q.say[1]), 350); }
function answer(i) {
  const p = S.pq, q = p.qs[p.i]; if (p.pick >= 0) return; p.pick = i; if (i === q.ans) p.sc++; draw();
}
function nextQ() {
  const p = S.pq; stop(); p.i++; p.pick = -1;
  if (p.i >= p.qs.length) { p.done = true; const l = cur(); l.stars = Math.max(l.stars || 0, Math.round((p.sc / p.qs.length) * 5)); save(); }
  draw(); if (!p.done) autoSay();
}

/* ---------- views ---------- */
const IC = { home: '<path d="M3 11l9-8 9 8M5 10v10h14V10"/>', plus: '<path d="M12 5v14M5 12h14"/>', star: '<polygon points="12,3 14.7,9 21,9.6 16.2,13.8 17.7,20 12,16.7 6.3,20 7.8,13.8 3,9.6 9.3,9" />', back: '<path d="M15 5l-7 7 7 7"/>',
  vol: '<path d="M4 9v6h4l5 4V5L8 9zM16 8a5 5 0 010 8M18.5 5.5a9 9 0 010 13"/>', cam: '<path d="M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 100-8 4 4 0 000 8z"/>', img: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>', play: '<polygon points="7,4 20,12 7,20" />', bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 00-3 11c.6.5 1 1.2 1 2h4c0-.8.4-1.5 1-2a6 6 0 00-3-11z"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>' };
const ic = (n, f) => `<svg class="i ${f ? "f" : ""}" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
const go = (v) => { if (v === "add" && S.view !== "lesson") S.addTo = null; stop(); S.from = S.view; S.view = v; draw(); scrollTo(0, 0); };
function bar() {
  const l = S.view === "lesson" ? cur() : null, on = (v) => (S.view === v ? "on" : "");
  const left = l ? `<button class="iconbtn" onclick="go('home')" aria-label="Back">${ic("back")}</button><div class="grow bt">${esc(l.title)}</div>` : `<div class="brand" onclick="go('home')"><img src="/icon.svg" alt=""><span>Learn <em>with Me</em></span></div><div class="grow"></div>`;
  return `<div class="bar">${left}<div class="dnav"><button class="${on("home")}" onclick="go('home')">Home</button><button class="${on("add")}" onclick="go('add')">Add chapter</button><button class="${on("prog")}" onclick="go('prog')">My stars</button></div>${S.cfg.sync ? `<button class="pill" style="border:0;cursor:pointer" onclick="sync(1)" title="Tap to sync now">☁️ <span style="font-size:13px">${{ ok: "Synced", busy: "Syncing", err: "Not synced" }[S.sync] || "Sync"}</span></button>` : ""}<div class="pill" title="Stars you earned">${ic("star", 1)} <span style="color:#b9850a">${totalStars()}</span></div></div>`;
}
function nav() {
  const b = (v, i, t) => `<button class="${S.view === v ? "on" : ""}" onclick="go('${v}')">${ic(i)}<span>${t}</span></button>`;
  return `<nav class="bnav">${b("home", "home", "Home")}<button class="mid" onclick="go('add')" aria-label="Add chapter"><span>${ic("plus")}</span>Add</button>${b("prog", "star", "My stars")}</nav>`;
}
const tagc = { o: "#F97316", en: "#2563EB", ml: "#DB2777" };
function home() {
  const cnt = (k) => S.lessons.filter((l) => l.subject === k).length, list = S.lessons.filter((l) => S.filter === "all" || l.subject === S.filter), last = S.lessons[0];
  const hero = `<div class="hero"><div class="em">📚</div><h1>Snap a page. Hear it. Learn it.</h1><p>Take a photo of any textbook page. Get audio in the original language, English and Malayalam, plus pictures and practice.</p><button class="btn white lg" onclick="go('add')">${ic("cam")} Add a chapter</button></div>`;
  const how = `<div class="h2">How it works</div><div class="steps"><div class="step"><span class="n">1</span><div><b>Take a photo</b><small>Any textbook page, even a few pages</small></div></div><div class="step"><span class="n">2</span><div><b>Listen and read</b><small>Original, sounds-like, English and Malayalam</small></div></div><div class="step"><span class="n">3</span><div><b>Practise and win stars</b><small>Quick quizzes make it stick</small></div></div></div>`;
  const cont = last ? `<button class="cont" style="--c:${SUBJ[last.subject].c}" onclick="openLesson('${last.id}')"><span class="bd">${SUBJ[last.subject].e}</span><span class="grow"><small>Continue learning</small><b>${esc(last.title)}</b></span><span class="btn sm">${ic("play", 1)} Open</span></button>` : "";
  return bar() + `<div class="pg">${hero}${cont}
  <div class="h2">Subjects <small>Tap to filter</small></div><div class="sub">${Object.entries(SUBJ).map(([k, v]) => `<button class="st ${S.filter === k ? "on" : ""}" style="--c:${v.c}" onclick="S.filter=S.filter==='${k}'?'all':'${k}';draw()"><div class="ch">${v.e}</div>${v.n}<small>${cnt(k)} chapter${cnt(k) === 1 ? "" : "s"}</small></button>`).join("")}</div>
  <div class="h2">My chapters${S.filter !== "all" ? " · " + SUBJ[S.filter].n : ""} <small>${list.length}</small></div>
  ${list.length ? list.map((l) => `<button class="les" style="--c:${SUBJ[l.subject].c}" onclick="openLesson('${l.id}')"><span class="bd">${SUBJ[l.subject].e}</span><span class="grow"><b>${esc(l.title)}</b><small>${SUBJ[l.subject].n} · ${l.words.length} words${l.demo ? " · sample" : ""}</small></span><span class="rt">${"★".repeat(l.stars || 0)}${"☆".repeat(5 - (l.stars || 0))}</span></button>`).join("") : `<div class="card cen"><div class="big">📖</div><b class="hd">No chapters yet</b><div class="mut" style="margin:4px 0 14px">Add your first chapter to begin.</div><button class="btn" onclick="go('add')">${ic("plus")} Add a chapter</button></div>`}
  ${S.lessons.length ? "" : how}</div>` + nav();
}
function prog() {
  const t = S.lessons.length * 5, g = totalStars();
  return bar() + `<div class="pg"><div class="hero" style="background:linear-gradient(135deg,#F59E0B,#FF5FA2)"><div class="em">🏆</div><h1>My stars</h1><p>${g} of ${t || 0} stars collected. Practise a chapter to earn more.</p></div><div class="h2">Chapters</div>
  ${S.lessons.length ? S.lessons.map((l) => `<button class="les" style="--c:${SUBJ[l.subject].c}" onclick="openLesson('${l.id}');S.tab='practice';startPractice()"><span class="bd">${SUBJ[l.subject].e}</span><span class="grow"><b>${esc(l.title)}</b><div class="pbar"><i style="width:${(l.stars || 0) * 20}%"></i></div></span><span class="rt">${l.stars || 0}/5 ★</span></button>`).join("") : `<div class="card cen mut">No chapters yet.</div>`}</div>` + nav();
}
function add() {
  if (S.busy) return bar() + `<div class="pg"><div class="card cen" style="padding:36px 16px"><div class="spin"></div><h2 class="hd" id="fun">${FUN[S.fun]}</h2><div class="mut" style="margin-top:6px">This takes about 20 seconds. Please keep this page open.</div></div></div>`;
  const tg = S.addTo && S.lessons.find((x) => x.id === S.addTo);
  return bar() + `<div class="pg"><h1 class="hd" style="font-size:26px;margin:4px 2px 14px">${tg ? "Add more pages" : "Add a chapter"}</h1>${tg ? `<div class="note ok">These pages will be added to <b>${esc(tg.title)}</b>. <button class="btn sm" style="margin-left:6px" onclick="S.addTo=null;draw()">Make a new chapter instead</button></div>` : ""}
  ${tg ? "" : `<div class="card"><div class="stepc"><span class="n">1</span><b>Choose the subject</b></div><div class="chips">${Object.entries(SUBJ).map(([k, v]) => `<button class="cp ${S.subj === k ? "on" : ""}" style="--c:${v.c}" onclick="S.subj='${k}';draw()">${v.e} ${v.n}</button>`).join("")}</div></div>`}
  <div class="card"><div class="stepc"><span class="n">${tg ? 1 : 2}</span><b>Add photos of the pages</b></div><div class="up">
   <div class="row2" style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><label class="btn lg" style="cursor:pointer">${ic("cam")} Take photo<input type="file" accept="image/*" capture="environment" hidden onchange="pick(this)"></label><label class="btn soft lg" style="cursor:pointer">${ic("img")} Choose photos<input type="file" accept="image/*" multiple hidden onchange="pick(this)"></label></div>
   <div class="thumbs">${S.files.map((f, i) => `<div><img src="${f}" alt="page ${i + 1}"><button onclick="dropPhoto(${i})" aria-label="Remove photo">×</button></div>`).join("")}</div>
   <div class="mut" style="margin-top:12px;font-size:14px;font-weight:600">${S.files.length ? S.files.length + " of 4 photos added" : "Up to 4 photos. Good light, page flat, text sharp."}</div></div></div>
  ${tg ? "" : `<div class="card"><div class="stepc"><span class="n">3</span><b>Name it <span class="mut" style="font-weight:600">(optional)</span></b></div><input class="in" placeholder="For example: My Home" value="${esc(S.title)}" oninput="S.title=this.value"></div>`}
  ${S.cfg.demo ? `<div class="note">Demo mode: no AI key is set, so you will get a sample lesson.</div>` : ""}
  <button class="btn w lg" onclick="makeLesson()" ${S.files.length ? "" : "disabled"}>✨ ${tg ? "Add to my chapter" : "Make my lesson"}</button>
  ${tg ? "" : `<div class="card" style="margin-top:18px"><div class="stepc"><span class="n">↓</span><b>Have a chapter from another device?</b></div><div class="mut" style="font-size:14px;font-weight:600;margin-bottom:8px">Paste the chapter code you copied there.</div><textarea class="in" rows="2" placeholder="Paste chapter code here" oninput="S.imp=this.value">${esc(S.imp)}</textarea><button class="btn soft w" style="margin-top:10px" onclick="importChapter()">Add this chapter</button></div>`}</div>` + nav();
}
function openLesson(id) { stop(); S.id = id; const l = cur(); S.tab = firstTab(l); S.from = S.view; S.view = "lesson"; S.rev = {}; S.pq = null; draw(); scrollTo(0, 0); }
const rowT = (k, lab, txt, c, extra = "") => `<button class="rw" style="--c:${c}" onclick="${k}"><span class="lb">${lab}</span><span class="tx ${extra}">${esc(txt)}</span><span class="sp">${ic("vol")}</span></button>`;
function lessonView() {
  const l = cur(); if (!l) { S.view = "home"; return home(); }
  const sj = SUBJ[l.subject], T = [["read", "📖", "Read", l.lines.length], ["words", "🔤", "Words", l.words.length], ["qa", "❓", "Questions", 1], ["pics", "🖼️", "Pictures", l.pics.length], ["maths", "🔢", "Maths", l.maths.length], ["practice", "🎯", "Practise", 1], ["edit", "✏️", "Fix", l.lines.length]].filter((t) => t[3]);
  const miss = ["kn", "ml"].filter((x) => (x === "ml" || l.lang === x) && !hasVoice(x));
  let b = "";
  if (S.tab === "read") b = `<div class="rd two">` + l.lines.map((x, i) => `<div class="lc"><div class="top"><button class="play" data-k="l${i}all" onclick="sayLine(${i},'all')" aria-label="Play all three languages">${ic("play", 1)}</button><div class="t ${l.lang}" style="flex:1;min-width:0">${esc(x.t)}</div></div>
    <div class="rows">${x.r ? rowT(`sayLine(${i},'o')`, "Sounds like", x.r, tagc.o) : ""}${rowT(`sayLine(${i},'en')`, "English", x.en, tagc.en)}${rowT(`sayLine(${i},'ml')`, "Malayalam", x.ml, tagc.ml, "ml")}</div></div>`).join("") + `</div>`;
  if (S.tab === "words") b = `<div class="wd">${l.words.map((w, i) => `<button class="wc" data-k="w${i}" onclick="sayWord(${i})"><div class="em">${esc(w.emoji)}</div><div class="t ${l.lang}">${esc(w.t)}</div>${w.r ? `<div class="r">${esc(w.r)}</div>` : ""}<div class="en">${esc(w.en)}</div><div class="mlt ml">${esc(w.ml)}</div><div class="mut" style="font-size:13px;margin-top:8px;font-weight:700">${ic("vol")} Tap to listen</div></button>`).join("")}</div>`;
  if (S.tab === "qa" && !l.qa.length) b = `<div class="card cen mut" style="padding:28px 16px"><div style="font-size:40px">❓</div><b>No questions found in these pages.</b><div style="margin-top:6px">If the book has exercise pages, use Add more pages to add them.</div></div>`;
  else if (S.tab === "qa") b = `<div class="rd">` + l.qa.map((p, i) => `<div class="lc"><div class="top"><button class="play" data-k="q${i}q" onclick="sayQA(${i},'q')" aria-label="Play question">${ic("play", 1)}</button><div style="flex:1;min-width:0"><div class="t ${l.lang}" style="font-size:22px">${esc(p.q.t)}</div></div></div>
    <div class="rows">${p.q.r ? rowT(`sayQA(${i},'q')`, "Sounds like", p.q.r, tagc.o) : ""}${rowT(`sayQA(${i},'q')`, "English", p.q.en, tagc.en)}${rowT(`sayQA(${i},'q')`, "Malayalam", p.q.ml, tagc.ml, "ml")}</div>
    <div style="padding:0 14px 14px">${S.rev["a" + i] ? `<div class="ans pop"><div class="top" style="padding:0"><button class="play" data-k="q${i}a" onclick="sayQA(${i},'a')">${ic("play", 1)}</button><div style="flex:1"><div class="t ${l.lang}" style="font-size:22px">${esc(p.a.t)}</div>${p.a.r ? `<div style="color:var(--kn);font-weight:800">${esc(p.a.r)}</div>` : ""}<div style="font-weight:700">${esc(p.a.en)}</div><div class="ml" style="color:#DB2777;font-weight:700">${esc(p.a.ml)}</div></div></div></div>` : `<button class="btn soft w" onclick="S.rev['a${i}']=1;draw()">${ic("bulb")} Show the answer</button>`}</div></div>`).join("") + `</div>`;
  if (S.tab === "maths") b = `<div class="rd two">` + l.maths.map((m, i) => `<div class="lc" style="padding:16px"><div class="top" style="padding:0"><button class="play" data-k="m${i}" onclick="sayMath(${i})" aria-label="Read aloud">${ic("play", 1)}</button><div style="flex:1;font-family:'Poppins';font-weight:600;font-size:18px">${i + 1}. ${esc(m.q)}</div></div>${vis(m, !!S.rev[i])}
    ${S.rev[i] ? `<div class="stp pop">${m.steps.map((s, k) => `<div class="s"><b class="n">${k + 1}</b><span style="font-weight:600">${esc(s)}</span></div>`).join("")}<div class="note ok"><b>Answer: ${esc(m.answer)}</b>${m.ml ? `<div class="ml" style="margin-top:4px">${esc(m.ml)}</div>` : ""}</div></div>` : `<button class="btn soft w" onclick="S.rev[${i}]=1;draw()">${ic("bulb")} Show how to solve</button>`}</div>`).join("") + `</div>`;
  if (S.tab === "pics") b = `<div class="pics">${l.pics.map((p, i) => `<div class="pc"><button class="pimg" onclick="S.zoom=${i};draw()" aria-label="Enlarge picture"><img src="${p.img}" alt="${esc(p.en || "picture")}"></button><button class="x" onclick="dropPic(${i})" aria-label="Remove picture">×</button><div class="cap"><button class="play sm" data-k="p${i}" onclick="sayPic(${i})" aria-label="Play">${ic("play", 1)}</button><div style="min-width:0">${p.t ? `<div class="t ${l.lang}" style="font-size:22px">${esc(p.t)}</div>` : ""}${p.en ? `<div style="font-weight:800">${esc(p.en)}</div>` : ""}${p.ml ? `<div class="ml" style="color:var(--pink);font-weight:700">${esc(p.ml)}</div>` : ""}</div></div></div>`).join("")}</div><div class="mut" style="text-align:center;font-size:14px;margin-top:10px;font-weight:600">Tap a picture to see it bigger. Tap the x if a picture is wrong.</div>`;
  if (S.tab === "practice") b = practice(l);
  if (S.tab === "edit") b = `<div class="note">Check what the AI read. Fix any mistakes so the audio is right. Changes save automatically.</div><div class="card"><b>Chapter name</b><input class="in" style="margin-top:6px" value="${esc(l.title)}" oninput="cur().title=this.value;save()"></div>${l.lines.map((x, i) => `<div class="card">${[["t", "Original"], ["r", "Sounds like"], ["en", "English"], ["ml", "Malayalam"]].map(([f, n]) => `<div class="mut" style="font-size:13px;font-weight:800;margin-top:6px">${n}</div><textarea class="in ${f === "t" ? l.lang : f === "ml" ? "ml" : ""}" rows="1" oninput="cur().lines[${i}].${f}=this.value;save()">${esc(x[f])}</textarea>`).join("")}</div>`).join("")}<button class="btn red w" onclick="delLesson()">${ic("trash")} Delete this chapter</button>`;
  return bar() + `<div class="pg"><div class="lh"><span class="chip" style="--c:${sj.c}">${sj.e} ${sj.n}</span>${l.demo ? `<span class="chip" style="--c:#6B6890">Sample</span>` : ""}<span style="margin-left:auto;color:#b9850a;font-weight:800">${"★".repeat(l.stars || 0)}${"☆".repeat(5 - (l.stars || 0))}</span></div>
  <div class="tabs">${T.map((t) => `<button class="tab ${S.tab === t[0] ? "on" : ""}" onclick="stop();S.tab='${t[0]}';if('${t[0]}'==='practice'&&!S.pq)startPractice();else draw()"><span class="e">${t[1]}</span>${t[2]}</button>`).join("")}</div>
  ${S.zoom != null && l.pics[S.zoom] ? `<div class="zoom" onclick="S.zoom=null;draw()"><img src="${l.pics[S.zoom].img}" alt=""><div>Tap anywhere to close</div></div>` : ""}
  ${miss.length && ["read", "words", "qa"].includes(S.tab) ? `<div class="note">No ${miss.map((x) => ({ kn: "Kannada", ml: "Malayalam" }[x])).join(" or ")} voice found on this device. On Android: Settings, Language, Text-to-speech, install it. On a laptop, Microsoft Edge has the best Kannada and Malayalam voices.</div>` : ""}${b}${S.tab !== "practice" ? `<div class="card" style="margin-top:16px"><div class="h2" style="margin:0 0 10px;font-size:16px">This chapter</div><div style="display:grid;gap:10px"><button class="btn soft w" onclick="addPages()">${ic("plus")} Add more pages to this chapter</button><button class="btn soft w" onclick="shareChapter()">${ic("img")} Share to another device</button></div></div>` : ""}</div>` + nav();
}
function practice(l) {
  const p = S.pq; if (!p) return `<div class="card cen" style="padding:30px 16px"><div class="big">🎯</div><h2 class="hd">Ready to practise?</h2><div class="mut" style="margin:6px 0 16px">Up to 10 quick questions. Win stars!</div><button class="btn lg" onclick="startPractice()">${ic("play", 1)} Start</button></div>`;
  if (p.done) { const st = Math.round((p.sc / p.qs.length) * 5); return `<div class="card cen pop" style="padding:30px 16px"><div class="big">${st >= 4 ? "🏆" : st >= 2 ? "🎉" : "💪"}</div><h2 class="hd" style="font-size:28px">${p.sc} out of ${p.qs.length}</h2><div style="font-size:36px;color:#F59E0B;letter-spacing:4px">${"★".repeat(st)}${"☆".repeat(5 - st)}</div><div class="mut" style="margin:8px 0 18px;font-weight:700">${st >= 4 ? "Wonderful! You know this chapter!" : "Good try! Practise once more for more stars."}</div><button class="btn lg w" onclick="startPractice()">Play again</button><div style="height:10px"></div><button class="btn soft lg w" onclick="S.tab='${firstTab(l)}';draw()">Study again</button></div>`; }
  const q = p.qs[p.i], K = "ABCD";
  return `<div style="display:flex;justify-content:space-between;font-weight:800"><span>Question ${p.i + 1} of ${p.qs.length}</span><span style="color:#b9850a">${ic("star", 1)} ${p.sc}</span></div><div class="prog"><i style="width:${(p.i / p.qs.length) * 100}%"></i></div>
  <div class="card cen">${q.big ? `<div class="big">${esc(q.big)}</div>` : ""}<h2 class="hd" style="font-size:21px;margin-top:6px">${esc(q.q)}</h2>${q.say ? `<div style="margin-top:10px"><button class="play" style="margin:0 auto" data-k="pq" onclick="speakQ()" aria-label="Listen">${ic("vol")}</button></div>` : ""}</div>
  ${q.opts.map((o, i) => `<button class="opt ${p.pick >= 0 ? (i === q.ans ? "good" : i === p.pick ? "wrong" : "") : ""} ${/[\u0C80-\u0CFF]/.test(o) ? "kn" : ""}" onclick="answer(${i})"><span class="k">${K[i] || i + 1}</span><span>${esc(o)}</span></button>`).join("")}
  ${p.pick >= 0 ? `<div class="card pop" style="border:2px solid ${p.pick === q.ans ? "var(--mint)" : "var(--bad)"}"><b class="hd">${p.pick === q.ans ? "🎉 Correct! Well done!" : "Not quite. Let us learn it:"}</b><div style="font-weight:600;margin-top:4px">${esc(q.why || "")}</div>${q.vis ? vis(q.vis, true) : ""}</div><button class="btn lg w" onclick="nextQ()">${p.i + 1 >= p.qs.length ? "See my stars" : "Next"}</button>` : ""}`;
}
const sayPic = (i) => { const x = cur().pics[i], a = []; if (x.t) a.push([x.t, L0()]); if (x.en) a.push([x.en, "en"]); if (x.ml) a.push([x.ml, "ml"]); if (a.length) play("p" + i, a); };
function dropPic(i) { if (!confirm("Remove this picture?")) return; const l = cur(); l.pics.splice(i, 1); S.zoom = null; if (!l.pics.length) S.tab = "read"; save(); draw(); }
function addPages() { S.addTo = S.id; S.subj = cur().subject; S.files = []; go("add"); }
const enc = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o))));
async function shareChapter() {
  const l = cur(), code = "LWM1:" + enc({ ...l, demo: false, pics: [] });
  try { if (navigator.share) { await navigator.share({ title: l.title, text: code }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(code); say("Chapter code copied. Paste it in WhatsApp or Notes."); } catch { prompt("Copy this chapter code:", code); }
}
function importChapter() {
  try {
    const t = (S.imp || "").trim().replace(/^.*?LWM1:/s, ""); if (!t) return say("Paste the chapter code first");
    if (t.length > 400000) return say("That code is too large");
    const o = JSON.parse(decodeURIComponent(escape(atob(t.replace(/\s/g, ""))))), l = norm(o); l.stars = Math.max(0, Math.min(5, +o.stars || 0)); if (o.title) l.title = String(o.title).slice(0, 80);
    if (!l.lines.length && !l.words.length && !l.qa.length && !l.maths.length) return say("That code has no lessons in it");
    S.lessons.unshift(l); save(); S.imp = ""; S.id = l.id; S.tab = firstTab(l); S.view = "lesson"; draw(); say("Chapter added");
  } catch { say("That code could not be read. Copy the whole message again."); }
}
const speakQ = () => { const q = S.pq.qs[S.pq.i]; if (q.say) sayText("pq", q.say[0], q.say[1]); };
function delLesson() { if (!confirm("Delete this chapter?")) return; S.del[S.id] = Date.now(); S.lessons = S.lessons.filter((l) => l.id !== S.id); save(); stop(); S.view = "home"; draw(); }

function draw() {
  const y = scrollY, A = document.getElementById("app"), key = S.view + S.tab + (S.pq ? S.pq.i : "");
  A.innerHTML = (S.view === "add" ? add() : S.view === "lesson" ? lessonView() : S.view === "prog" ? prog() : home()) + (S.toast ? `<div class="toast" role="status">${esc(S.toast)}</div>` : "");
  mark(); if (A.dataset.v === key) scrollTo(0, y); A.dataset.v = key;
}
fetch("/api/config").then((r) => r.json()).then((c) => { S.cfg = c; draw(); sync(); }).catch(() => {});
draw();
