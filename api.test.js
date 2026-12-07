import { test, expect, beforeAll, afterAll } from "bun:test";
import vm from "node:vm";
import { createApp } from "./server.js";
let srv, base;
beforeAll(() => { delete process.env.GEMINI_API_KEY; delete process.env.APP_CODE; srv = createApp({ port: 0 }); base = "http://localhost:" + srv.port; });
afterAll(() => srv.stop(true));
const post = (p, b, h = {}) => fetch(base + p, { method: "POST", headers: { "Content-Type": "application/json", ...h }, body: JSON.stringify(b) });

test("health, config and pages", async () => {
  expect((await (await fetch(base + "/api/health")).json()).ok).toBe(true);
  expect((await (await fetch(base + "/api/config")).json()).demo).toBe(true);
  const h = await fetch(base + "/"); expect(h.status).toBe(200); expect(h.headers.get("content-security-policy")).toContain("default-src 'self'");
  expect((await fetch(base + "/app.js")).status).toBe(200);
  expect((await fetch(base + "/server.js")).status).toBe(404);
  const ic = await fetch(base + "/icon-192.png"); expect(ic.status).toBe(200); expect(ic.headers.get("content-type")).toBe("image/png");
  expect((await fetch(base + "/logo.svg")).status).toBe(200);
  expect((await fetch(base + "/../server.js")).status).toBe(404);
});
test("analyze validates input and returns demo lessons without a key", async () => {
  expect((await post("/api/analyze", { images: [] })).status).toBe(400);
  expect((await post("/api/analyze", { images: ["<script>"] })).status).toBe(400);
  const k = await (await post("/api/analyze", { images: ["QUJD"], subject: "kannada" })).json();
  expect(k.demo).toBe(true); expect(k.lesson.lines.length).toBeGreaterThan(2); expect(k.lesson.lines[0].t).toMatch(/[\u0C80-\u0CFF]/);
  const m = await (await post("/api/analyze", { images: ["QUJD"], subject: "maths" })).json();
  expect(m.lesson.maths.length).toBeGreaterThan(3);
});
test("access code protects the AI endpoint when set", async () => {
  process.env.APP_CODE = "2468";
  expect((await post("/api/analyze", { images: ["QUJD"] })).status).toBe(401);
  expect((await post("/api/analyze", { images: ["QUJD"] }, { "x-code": "0000" })).status).toBe(401);
  expect((await post("/api/analyze", { images: ["QUJD"] }, { "x-code": "2468" })).status).toBe(200);
  delete process.env.APP_CODE;
});
test("every sample line has all four fields", async () => {
  const { SAMPLES } = await import("./samples.js");
  for (const l of SAMPLES.kannada.lines) for (const f of ["t", "r", "en", "ml"]) expect(l[f].length).toBeGreaterThan(0);
  for (const w of SAMPLES.kannada.words) for (const f of ["t", "r", "en", "ml", "emoji"]) expect(w[f].length).toBeGreaterThan(0);
});
test("frontend renders every screen without errors", async () => {
  const src = await Bun.file(import.meta.dir + "/app.js").text();
  const els = {}; const el = (id) => (els[id] ||= { innerHTML: "", dataset: {}, textContent: "" });
  const store = {};
  const ctx = { document: { hidden: true, addEventListener() {}, getElementById: el, querySelectorAll: () => [] }, localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v } },
    fetch: () => Promise.reject(new Error("x")), scrollY: 0, scrollTo() {}, setTimeout, clearTimeout, clearInterval, setInterval, confirm: () => true, prompt: () => "", console };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(src, ctx);
  const run = (c) => vm.runInContext(c, ctx), app = () => els.app.innerHTML;
  run("draw()"); expect(app()).toContain("Add a chapter");
  const { SAMPLES } = await import("./samples.js");
  for (const k of ["kannada", "maths"]) {
    ctx.__j = JSON.stringify(SAMPLES[k]);
    run("{const L=norm(JSON.parse(__j));S.lessons.unshift(L);S.id=L.id;S.view='lesson'}");
    for (const t of ["read", "words", "qa", "maths", "practice", "edit"]) {
      run(`S.tab='${t}';S.pq=null;S.rev={};draw()`);
      if (t === "read" && k === "kannada") { expect(app()).toContain("idu nanna mane"); expect(app()).toContain("ഇത് എന്റെ വീടാണ്"); }
      if (t === "maths" && k === "maths") { expect(app()).toContain("grp"); run("S.rev={0:1,1:1,2:1,3:1,4:1};draw()"); expect(app()).toContain("8 + 5 = 13"); expect(app()).toContain("12 − 4 = 8"); expect(app()).toContain("3 × 4 = 12"); expect(app()).toContain("8 ÷ 2 = 4"); expect(app()).toContain("<svg"); }
    }
    run("startPractice()"); expect(app()).toContain("Question 1 of");
    for (let i = 0; i < 12 && run("!S.pq.done"); i++) { run("answer(S.pq.qs[S.pq.i].ans);draw()"); expect(app()).toContain("Correct"); run("nextQ()"); }
    expect(app()).toContain("out of"); expect(run("cur().stars")).toBeGreaterThan(3);
  }
  ctx.__p = JSON.stringify({ title: "Pics", subject: "evs", lines: [{ t: "a", r: "", en: "x", ml: "y" }], pics: [{ t: "ಲಾಲ್‌ಬಾಗ್", en: "Lalbagh garden", ml: "ലാൽബാഗ്", img: "data:image/jpeg;base64,/9j/4AAQ" }, { en: "bad", img: "http://evil/x.png" }] });
  run("{const L=norm(JSON.parse(__p));S.lessons.unshift(L);S.id=L.id;S.view='lesson';S.tab='pics';draw()}");
  expect(run("cur().pics.length")).toBe(1); expect(app()).toContain("Pictures"); expect(app()).toContain("data:image/jpeg;base64,/9j/4AAQ"); expect(app()).toContain("Lalbagh garden");
  run("S.zoom=0;draw()"); expect(app()).toContain("class=\"zoom\""); run("S.zoom=null");
  run("{const L=norm(JSON.parse(__p));delete L.pics;S.lessons.unshift(L);S.id=L.id;S.view='lesson';S.tab='read';draw()}");
  expect(app()).toContain("Read"); expect(app()).not.toContain("Pictures");
  run("S.view='prog';draw()"); expect(app()).toContain("My stars"); expect(app()).toContain("bnav");
  run("S.view='add';S.files=[];draw()"); expect(app()).toContain("Make my lesson");
  run("S.lessons=[];S.view='home';draw()"); expect(app()).toContain("No chapters yet");
  expect(run("esc('<b>\"x\"</b>')")).not.toContain("<b>");
});

test("sync merges chapters between two devices", async () => {
  const store = new Map();
  const fake = Bun.serve({ port: 0, async fetch(req) { const c = await req.json(); if (c[0] === "GET") return Response.json({ result: store.get(c[1]) ?? null }); store.set(c[1], c[2]); return Response.json({ result: "OK" }); } });
  process.env.UPSTASH_REDIS_REST_URL = "http://localhost:" + fake.port; process.env.UPSTASH_REDIS_REST_TOKEN = "t"; process.env.APP_CODE = "2468";
  const h = { "x-code": "2468" };
  expect((await (await fetch(base + "/api/config")).json()).sync).toBe(true);
  expect((await post("/api/sync", { lessons: [], del: {} })).status).toBe(401);
  const A = { id: "a1", title: "Laptop", created: 2, u: 10, lines: [], words: [], qa: [{ q: { t: "ಪ್ರಶ್ನೆ" } }] };
  const B = { id: "b1", title: "Phone", created: 1, u: 20, lines: [], words: [] };
  let r = await (await post("/api/sync", { lessons: [A], del: {} }, h)).json(); expect(r.lessons.length).toBe(1);
  r = await (await post("/api/sync", { lessons: [B], del: {} }, h)).json(); expect(r.lessons.map((l) => l.id).sort()).toEqual(["a1", "b1"]);
  r = await (await post("/api/sync", { lessons: [{ ...A, title: "Laptop 2", u: 30 }], del: {} }, h)).json(); expect(r.lessons.find((l) => l.id === "a1").title).toBe("Laptop 2");
  r = await (await post("/api/sync", { lessons: [], del: { b1: 40 } }, h)).json(); expect(r.lessons.map((l) => l.id)).toEqual(["a1"]);
  r = await (await post("/api/sync", { lessons: [B], del: {} }, h)).json(); expect(r.lessons.map((l) => l.id)).toEqual(["a1"]);
  expect((await post("/api/sync", { nope: 1 }, h)).status).toBe(400);
  delete process.env.UPSTASH_REDIS_REST_URL; delete process.env.UPSTASH_REDIS_REST_TOKEN; delete process.env.APP_CODE; fake.stop(true);
  expect((await post("/api/sync", { lessons: [], del: {} })).status).toBe(404);
});

test("pictures are stored per chapter and validated", async () => {
  const store = new Map();
  const fake = Bun.serve({ port: 0, async fetch(req) { const c = await req.json(); if (c[0] === "GET") return Response.json({ result: store.get(c[1]) ?? null }); store.set(c[1], c[2]); return Response.json({ result: "OK" }); } });
  process.env.UPSTASH_REDIS_REST_URL = "http://localhost:" + fake.port; process.env.UPSTASH_REDIS_REST_TOKEN = "t"; process.env.APP_CODE = "2468";
  const h = { "x-code": "2468" }, good = { t: "x", en: "Lalbagh", ml: "m", img: "data:image/jpeg;base64,/9j/4AAQ" };
  expect((await post("/api/pics", { id: "l1", pics: [good] })).status).toBe(401);
  expect((await post("/api/pics", { id: "../x", pics: [good] }, h)).status).toBe(400);
  const r = await (await post("/api/pics", { id: "l1", pics: [good, { img: "http://evil" }, { img: "data:text/html;base64,AAAA" }] }, h)).json(); expect(r.n).toBe(1);
  const g = await (await post("/api/pics", { id: "l1", get: true }, h)).json(); expect(g.pics.length).toBe(1); expect(g.pics[0].en).toBe("Lalbagh");
  expect((await (await post("/api/pics", { id: "none", get: true }, h)).json()).pics).toEqual([]);
  delete process.env.UPSTASH_REDIS_REST_URL; delete process.env.UPSTASH_REDIS_REST_TOKEN; delete process.env.APP_CODE; fake.stop(true);
});
