/* Learn with Me: photo -> lesson with audio, pronunciation, English and Malayalam. */
const SUBJ = {
  kannada: { n: "Kannada", e: "🅰️", c: "var(--kn)", l: "kn" }, english: { n: "English", e: "📘", c: "var(--en)", l: "en" },
  maths: { n: "Maths", e: "🔢", c: "var(--ma)", l: "en" }, evs: { n: "EVS", e: "🌱", c: "var(--ev)", l: "en" },
  hindi: { n: "Hindi", e: "🕉️", c: "var(--hi)", l: "hi" }, other: { n: "Other", e: "⭐", c: "var(--ot)", l: "en" },
};
const BCP = { kn: "kn-IN", en: "en-IN", ml: "ml-IN", hi: "hi-IN" };
const KEY = "learn-lessons", CODEKEY = "learn-code";
const S = { view: "home", lessons: [], id: null, tab: "read", filter: "all", cfg: {}, code: "", files: [], subj: "kannada", title: "", busy: false, pl: "", tok: 0, rev: {}, pq: null, toast: "", fun: 0 };
try { S.lessons = JSON.parse(localStorage.getItem(KEY) || "[]"); S.code = localStorage.getItem(CODEKEY) || ""; } catch { S.lessons = []; }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S.lessons)); } catch { say("Storage is full. Delete an old chapter."); } };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const cur = () => S.lessons.find((l) => l.id === S.id);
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
    const l = norm(j.lesson); if (S.title.trim()) l.title = S.title.trim(); if (S.subj !== "other" && !SUBJ[l.subject]) l.subject = S.subj;
    l.demo = !!j.demo; S.lessons.unshift(l); save(); S.files = []; S.title = ""; S.id = l.id; S.tab = firstTab(l); S.view = "lesson"; S.rev = {};
    if (j.demo) setTimeout(() => say("Demo lesson. Add the AI key to read your own photos."), 400);
  } catch (e) { say(e.message || "Something went wrong"); }
  clearInterval(t); S.busy = false; draw();
}
const post = (u, b) => fetch(u, { method: "POST", headers: { "Content-Type": "application/json", "x-code": S.code }, body: JSON.stringify(b) });
function norm(x) {
  const a = (v) => (Array.isArray(v) ? v : []), s = (v) => String(v ?? ""), tx = (o) => ({ t: s(o && o.t), r: s(o && o.r), en: s(o && o.en), ml: s(o && o.ml) });
  const sub = SUBJ[x && x.subject] ? x.subject : "other";
  return { id: "l" + Date.now() + Math.random().toString(36).slice(2, 6), title: s(x && x.title) || "New chapter", subject: sub, lang: BCP[x && x.lang] ? x.lang : SUBJ[sub].l, stars: 0, created: Date.now(),
    lines: a(x.lines).slice(0, 60).map(tx), words: a(x.words).slice(0, 30).map((w) => ({ ...tx(w), emoji: s(w && w.emoji) || "✨" })),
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
const tagc = { o: "#FF8A3D", en: "#3D8BFF", ml: "#EC4899" };
function home() {
  const cnt = (k) => S.lessons.filter((l) => l.subject === k).length, list = S.lessons.filter((l) => S.filter === "all" || l.subject === S.filter);
  return `<div class="hdr"><div class="row sp"><div><h1>Learn with Me 🌈</h1><p>Take a photo. Listen. Learn. Practise.</p></div><div class="stars">⭐ ${totalStars()}</div></div></div>
  <div class="wrap"><div class="sub">${Object.entries(SUBJ).map(([k, v]) => `<button class="sc" style="--c:${v.c};${S.filter === k ? "outline:4px solid var(--p)" : ""}" onclick="S.filter=S.filter==='${k}'?'all':'${k}';draw()"><span class="e">${v.e}</span><b>${v.n}</b><small>${cnt(k)} chapter${cnt(k) === 1 ? "" : "s"}</small></button>`).join("")}</div>
  <div style="margin:20px 0 4px"><button class="btn big gold" onclick="S.view='add';draw()">📸 Add a new chapter</button></div>
  <div class="h2">My chapters${S.filter !== "all" ? " · " + SUBJ[S.filter].n : ""}</div>
  ${list.length ? list.map((l) => `<button class="les" onclick="openLesson('${l.id}')"><span class="bd" style="--c:${SUBJ[l.subject].c}">${SUBJ[l.subject].e}</span><span><b>${esc(l.title)}</b><small>${SUBJ[l.subject].n} · ${l.words.length} words · ${l.lines.length + l.qa.length + l.maths.length} things to learn${l.demo ? " · sample" : ""}</small></span><span class="st">${"⭐".repeat(l.stars || 0) || "☆"}</span></button>`).join("")
    : `<div class="card cen"><div class="big">📚</div><b>No chapters yet</b><div class="mut">Tap “Add a new chapter” and take a photo of a textbook page.</div></div>`}
  <div style="height:20px"></div></div>`;
}
function add() {
  if (S.busy) return `<div class="hdr"><h1>Making your lesson ✨</h1></div><div class="wrap"><div class="card cen"><div class="spin"></div><b id="fun">${FUN[S.fun]}</b><div class="mut">This takes about 20 seconds. Please wait.</div></div></div>`;
  return `<div class="hdr"><div class="row sp"><button class="back" onclick="S.view='home';draw()">← Back</button></div><h1 style="margin-top:12px">New chapter 📸</h1><p>Add up to 4 photos of the pages</p></div>
  <div class="wrap"><div class="card"><b>1. Which subject?</b><div class="chips" style="margin-top:10px">${Object.entries(SUBJ).map(([k, v]) => `<button class="chip ${S.subj === k ? "on" : ""}" onclick="S.subj='${k}';draw()">${v.e} ${v.n}</button>`).join("")}</div></div>
  <div class="card"><b>2. Add photos</b><div class="up" style="margin-top:10px"><div class="big">🖼️</div>
   <div class="row" style="justify-content:center;flex-wrap:wrap"><label class="btn">📷 Take photo<input type="file" accept="image/*" capture="environment" hidden onchange="pick(this)"></label><label class="btn ghost">🖼️ Choose photos<input type="file" accept="image/*" multiple hidden onchange="pick(this)"></label></div>
   <div class="thumbs">${S.files.map((f, i) => `<div><img src="${f}" alt="page ${i + 1}"><button onclick="dropPhoto(${i})" aria-label="Remove photo">×</button></div>`).join("")}</div>
   <div class="mut" style="margin-top:8px;font-size:14px">Tip: good light, page flat, text sharp.</div></div></div>
  <div class="card"><b>3. Name (optional)</b><input class="in" style="margin-top:8px" placeholder="Chapter name" value="${esc(S.title)}" oninput="S.title=this.value"></div>
  ${S.cfg.demo ? `<div class="note">Demo mode: no AI key is set, so you will get a sample lesson instead of reading your photo.</div>` : ""}
  <button class="btn big" onclick="makeLesson()" ${S.files.length ? "" : "disabled"}>✨ Make my lesson</button></div>`;
}
function openLesson(id) { stop(); S.id = id; const l = cur(); S.tab = firstTab(l); S.view = "lesson"; S.rev = {}; S.pq = null; draw(); scrollTo(0, 0); }
function lessonView() {
  const l = cur(); if (!l) { S.view = "home"; return home(); }
  const sj = SUBJ[l.subject], T = [["read", "📖 Read", l.lines.length], ["words", "🔤 Words", l.words.length], ["qa", "❓ Questions", l.qa.length], ["maths", "🔢 Maths", l.maths.length], ["practice", "🎯 Practise", 1], ["edit", "✏️ Edit", l.lines.length]].filter((t) => t[2]);
  const miss = ["kn", "ml"].filter((x) => (x === "ml" || l.lang === x) && !hasVoice(x));
  let b = "";
  if (S.tab === "read") b = l.lines.map((x, i) => `<div class="card"><div class="ln"><button class="play" data-k="l${i}all" onclick="sayLine(${i},'all')" aria-label="Play">▶</button><div style="flex:1;min-width:0">
    <div class="t ${l.lang}">${esc(x.t)}</div>${x.r ? `<div class="r"><span class="tag" style="background:${tagc.o}">SOUNDS</span>${esc(x.r)}</div>` : ""}
    <div class="en"><span class="tag" style="background:${tagc.en}">EN</span>${esc(x.en)}</div><div class="mlt ml"><span class="tag" style="background:${tagc.ml}">ML</span>${esc(x.ml)}</div>
    <div class="row" style="margin-top:8px;gap:6px"><button class="btn ghost sm" onclick="sayLine(${i},'o')">🔊 Original</button><button class="btn ghost sm" onclick="sayLine(${i},'en')">🔊 English</button><button class="btn ghost sm" onclick="sayLine(${i},'ml')">🔊 Malayalam</button></div></div></div></div>`).join("");
  if (S.tab === "words") b = `<div class="wd">${l.words.map((w, i) => `<button class="wc" data-k="w${i}" onclick="sayWord(${i})"><div class="em">${esc(w.emoji)}</div><div class="t ${l.lang}">${esc(w.t)}</div>${w.r ? `<div class="r">${esc(w.r)}</div>` : ""}<div class="en">${esc(w.en)}</div><div class="mlt ml">${esc(w.ml)}</div><div class="mut" style="font-size:13px;margin-top:6px">Tap to listen 🔊</div></button>`).join("")}</div>`;
  if (S.tab === "qa") b = l.qa.map((p, i) => `<div class="card qa"><div class="ln"><button class="play" data-k="q${i}q" onclick="sayQA(${i},'q')">▶</button><div style="flex:1"><div class="q t ${l.lang}" style="font-size:22px">${esc(p.q.t)}</div>${p.q.r ? `<div class="r">${esc(p.q.r)}</div>` : ""}<div class="en">${esc(p.q.en)}</div><div class="mlt ml">${esc(p.q.ml)}</div></div></div>
    ${S.rev["a" + i] ? `<div class="a pop"><div class="ln"><button class="play" data-k="q${i}a" onclick="sayQA(${i},'a')">▶</button><div style="flex:1"><div class="t ${l.lang}" style="font-size:22px">${esc(p.a.t)}</div>${p.a.r ? `<div class="r">${esc(p.a.r)}</div>` : ""}<div class="en">${esc(p.a.en)}</div><div class="mlt ml">${esc(p.a.ml)}</div></div></div></div>` : `<button class="btn ghost" style="margin-top:10px" onclick="S.rev['a${i}']=1;draw()">💡 Show the answer</button>`}</div>`).join("");
  if (S.tab === "maths") b = l.maths.map((m, i) => `<div class="card"><div class="ln"><button class="play" data-k="m${i}" onclick="sayMath(${i})">▶</button><div style="flex:1"><b style="font-size:20px">${i + 1}. ${esc(m.q)}</b></div></div>${vis(m, !!S.rev[i])}
    ${S.rev[i] ? `<div class="stp pop">${m.steps.map((s, k) => `<div><b class="n">${k + 1}</b><span>${esc(s)}</span></div>`).join("")}<div class="note" style="background:#DCFCE7;border-color:#86efac"><b>Answer: ${esc(m.answer)}</b>${m.ml ? `<div class="ml">${esc(m.ml)}</div>` : ""}</div></div>` : `<button class="btn ghost" onclick="S.rev[${i}]=1;draw()">👀 Show how to solve</button>`}</div>`).join("");
  if (S.tab === "practice") b = practice(l);
  if (S.tab === "edit") b = `<div class="note">Check what the AI read. Fix any mistakes so the audio is right.</div><div class="card"><b>Chapter name</b><input class="in" value="${esc(l.title)}" oninput="cur().title=this.value;save()"></div>${l.lines.map((x, i) => `<div class="card">${[["t", "Original"], ["r", "Sounds like"], ["en", "English"], ["ml", "Malayalam"]].map(([f, n]) => `<div class="mut" style="font-size:13px;margin-top:6px">${n}</div><textarea class="in ${f === "t" ? l.lang : f === "ml" ? "ml" : ""}" rows="1" oninput="cur().lines[${i}].${f}=this.value;save()">${esc(x[f])}</textarea>`).join("")}</div>`).join("")}<button class="btn big" style="background:var(--bad);box-shadow:0 5px 0 #b91c1c" onclick="delLesson()">🗑️ Delete this chapter</button>`;
  return `<div class="hdr" style="background:linear-gradient(135deg,${sj.c},#6C3FF5)"><div class="row sp"><button class="back" onclick="stop();S.view='home';draw()">← Home</button><div class="stars">${"⭐".repeat(l.stars || 0) || "☆"}</div></div><h1 style="margin-top:12px">${sj.e} ${esc(l.title)}</h1><p>${sj.n}${l.demo ? " · sample lesson" : ""}</p></div>
  <div class="wrap"><div class="tabs">${T.map((t) => `<button class="tab ${S.tab === t[0] ? "on" : ""}" onclick="stop();S.tab='${t[0]}';if('${t[0]}'==='practice'&&!S.pq)startPractice();else draw()">${t[1]}</button>`).join("")}</div>
  ${miss.length && (S.tab === "read" || S.tab === "words" || S.tab === "qa") ? `<div class="note">No ${miss.map((x) => ({ kn: "Kannada", ml: "Malayalam" }[x])).join(" or ")} voice found on this device. On Android: Settings → Language → Text-to-speech → install it. On a laptop, Microsoft Edge has the best Kannada and Malayalam voices.</div>` : ""}${b}<div style="height:30px"></div></div>`;
}
function practice(l) {
  const p = S.pq; if (!p) return `<div class="card cen"><div class="big">🎯</div><b>Ready to practise?</b><div class="mut" style="margin:6px 0 14px">Answer up to 10 fun questions and win stars.</div><button class="btn big" onclick="startPractice()">Start</button></div>`;
  if (p.done) { const st = Math.round((p.sc / p.qs.length) * 5); return `<div class="card cen pop"><div class="big">${st >= 4 ? "🏆" : st >= 2 ? "🎉" : "💪"}</div><h2>${p.sc} out of ${p.qs.length}</h2><div style="font-size:34px">${"⭐".repeat(st) || "☆"}</div><div class="mut" style="margin:6px 0 14px">${st >= 4 ? "Wonderful! You know this chapter!" : "Good try! Practise once more and win more stars."}</div><button class="btn big" onclick="startPractice()">Play again</button><div style="height:10px"></div><button class="btn big ghost" onclick="S.tab='${firstTab(l)}';draw()">Study again</button></div>`; }
  const q = p.qs[p.i];
  return `<div class="row sp"><b>Question ${p.i + 1} of ${p.qs.length}</b><b>⭐ ${p.sc}</b></div><div class="bar"><i style="width:${(p.i / p.qs.length) * 100}%"></i></div>
  <div class="card cen">${q.big ? `<div class="big">${esc(q.big)}</div>` : ""}<b style="font-size:21px">${esc(q.q)}</b>${q.say ? `<div style="margin-top:8px"><button class="play" style="margin:6px auto" data-k="pq" onclick="speakQ()" aria-label="Listen">▶</button></div>` : ""}</div>
  ${q.opts.map((o, i) => `<button class="opt ${p.pick >= 0 ? (i === q.ans ? "good" : i === p.pick ? "wrong" : "") : ""} ${/[\u0C80-\u0CFF]/.test(o) ? "kn" : ""}" onclick="answer(${i})">${esc(o)}</button>`).join("")}
  ${p.pick >= 0 ? `<div class="card pop" style="border:3px solid ${p.pick === q.ans ? "var(--ok)" : "var(--bad)"}"><b>${p.pick === q.ans ? "🎉 Correct! Well done!" : "Not quite. Let us learn it:"}</b><div>${esc(q.why || "")}</div>${q.vis ? vis(q.vis, true) : ""}</div><button class="btn big" onclick="nextQ()">${p.i + 1 >= p.qs.length ? "See my stars ⭐" : "Next →"}</button>` : ""}`;
}
const speakQ = () => { const q = S.pq.qs[S.pq.i]; if (q.say) sayText("pq", q.say[0], q.say[1]); };
function delLesson() { if (!confirm("Delete this chapter?")) return; S.lessons = S.lessons.filter((l) => l.id !== S.id); save(); stop(); S.view = "home"; draw(); }

function draw() {
  const y = scrollY, A = document.getElementById("app");
  A.innerHTML = (S.view === "add" ? add() : S.view === "lesson" ? lessonView() : home()) + (S.toast ? `<div class="toast">${esc(S.toast)}</div>` : "");
  mark(); if (A.dataset.v === S.view + S.tab + (S.pq ? S.pq.i : "")) scrollTo(0, y); A.dataset.v = S.view + S.tab + (S.pq ? S.pq.i : "");
}
fetch("/api/config").then((r) => r.json()).then((c) => { S.cfg = c; draw(); }).catch(() => {});
draw();
