// Learn: photo of a textbook page -> read-aloud lesson (original, pronunciation, English, Malayalam).
// The Gemini key stays on the server. Without a key the app runs in demo mode with sample lessons.
import { join } from "node:path";
import { timingSafeEqual, createHash } from "node:crypto";
import { SAMPLES } from "./samples.js";

const DIR = import.meta.dir;
const FILES = { "/": "index.html", "/index.html": "index.html", "/app.js": "app.js", "/manifest.webmanifest": "manifest.webmanifest", "/icon.svg": "icon.svg", "/logo.svg": "logo.svg", "/icon-192.png": "icon-192.png", "/icon-512.png": "icon-512.png" };
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const SEC = {
  "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; frame-ancestors 'none'",
  "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(self), microphone=(), geolocation=()",
};
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...SEC } });

const PROMPT = `You are a kind teacher's assistant for a Class 2 child (age 7) in Karnataka, India.
The images are pages of a school textbook (subject hint: {SUBJECT}). Read ALL the text carefully, including Kannada, English, Hindi and numbers.
Return ONLY JSON with this exact shape (omit nothing, use empty arrays if not applicable):
{"title":"short chapter title in English","subject":"kannada|english|maths|evs|hindi|other","lang":"kn|en|hi",
"lines":[{"t":"line exactly as printed","r":"pronunciation in simple English letters, how it sounds (for example: amma haalu kottaru)","en":"simple English meaning","ml":"meaning in Malayalam script"}],
"words":[{"t":"key word","r":"pronunciation","en":"meaning","ml":"Malayalam meaning","emoji":"one fitting emoji"}],
"pics":[{"page":1,"box":[0,0,1000,1000],"t":"label printed near the picture, else empty","en":"what it shows in 1 to 4 simple words","ml":"Malayalam name"}],
"qa":[{"q":{"t":"","r":"","en":"","ml":""},"a":{"t":"","r":"","en":"","ml":""}}],
"maths":[{"q":"problem in simple words","type":"add|sub|mul|div|count|other","a":0,"b":0,"emoji":"one emoji for the objects","steps":["short step 1","short step 2"],"answer":"final answer","ml":"one-sentence explanation in Malayalam"}],
"quiz":[{"q":"a new easy question about this chapter","opts":["A","B","C","D"],"ans":0,"why":"one short reason"}]}
Rules: Keep language very simple for a 7-year-old. Use at most 40 lines, 15 words, 10 qa, 8 maths, 8 quiz. For the qa array, include every question and its answer printed in the exercises, and if an answer is missing, write a correct one. If the text is already English, still fill r with an easy sound guide only when useful, otherwise "". For maths pages, copy the sums, set a and b to the numbers, and write steps a child can follow. "ans" is the zero-based index of the right option. For pics, list up to 6 of the most important real pictures on the pages: photos or drawings of famous places, people, animals or objects linked to the chapter theme. Skip borders, bullets, tiny icons and decoration. "page" is the 1-based number of the image the picture is on. "box" is [ymin,xmin,ymax,xmax], each 0 to 1000 relative to that page image, tight around the picture only and not the text around it. Never invent content that is not related to the pages. Output valid JSON only.`;

const hits = new Map();
function limited(key, max, ms) {
  const now = Date.now(), r = (hits.get(key) || []).filter((t) => now - t < ms);
  r.push(now); hits.set(key, r); return r.length > max;
}
setInterval(() => { const n = Date.now(); for (const [k, v] of hits) if (!v.some((t) => n - t < 3_600_000)) hits.delete(k); }, 600_000).unref?.();

const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
const codeOk = (req) => !process.env.APP_CODE || same(req.headers.get("x-code") || "", process.env.APP_CODE);

const syncOn = () => !!(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
const syncKey = () => "learn:" + createHash("sha256").update(process.env.APP_CODE || "open").digest("hex").slice(0, 32);
async function kv(cmd) {
  const r = await fetch(process.env.UPSTASH_REDIS_REST_URL, { method: "POST", headers: { Authorization: "Bearer " + process.env.UPSTASH_REDIS_REST_TOKEN }, body: JSON.stringify(cmd) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error("kv " + (j.error || r.status));
  return j.result;
}
export function mergeLib(a, b) {
  const ls = new Map(), del = {};
  for (const src of [a, b]) {
    for (const [k, v] of Object.entries((src && src.del) || {})) if (+v > (del[k] || 0)) del[k] = +v;
    for (const l of (src && src.lessons) || []) {
      if (!l || typeof l.id !== "string") continue;
      const o = ls.get(l.id);
      if (!o || (+l.u || 0) > (+o.u || 0)) ls.set(l.id, l);
    }
  }
  const lessons = [...ls.values()].filter((l) => !(del[l.id] > (+l.u || 0))).sort((x, y) => (+y.created || 0) - (+x.created || 0)).slice(0, 200);
  const dl = Object.fromEntries(Object.entries(del).sort((x, y) => y[1] - x[1]).slice(0, 300));
  return { lessons, del: dl };
}

async function analyze(images, subject) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return { demo: true, lesson: SAMPLES[subject === "maths" ? "maths" : "kannada"] };
  const models = [process.env.GEMINI_MODEL, "gemini-3.5-flash", "gemini-3.1-flash-lite", "gemini-flash-latest"].filter(Boolean);
  const parts = [{ text: PROMPT.replace("{SUBJECT}", subject || "unknown") }, ...images.map((d) => ({ inline_data: { mime_type: "image/jpeg", data: d } }))];
  const body = JSON.stringify({ contents: [{ parts }], generationConfig: { responseMimeType: "application/json", temperature: 0.3 } });
  let r, last = 0;
  for (const model of models) {
    for (let t = 0; t < 2; t++) {
      r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body, signal: AbortSignal.timeout(100_000),
      }).catch(() => null);
      if (r && r.ok) break;
      last = r ? r.status : 0; if (r) console.error("gemini", model, r.status, (await r.text()).slice(0, 200));
      if (last === 404) break;
      await new Promise((x) => setTimeout(x, 1500));
    }
    if (r && r.ok) break;
  }
  if (!r || !r.ok) {
    if (last === 429) throw Object.assign(new Error("The free AI limit is reached for now. Please try again in a minute."), { code: 429 });
    throw Object.assign(new Error("The AI is busy right now. Please try again in a minute."), { code: 502 });
  }
  const j = await r.json();
  const txt = j?.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text || "").join("") || "";
  try { return { demo: false, lesson: JSON.parse(txt.replace(/^```json|```$/g, "").trim()) }; }
  catch { throw Object.assign(new Error("The AI answer was incomplete. Please try again with fewer pages."), { code: 502 }); }
}

export function createApp({ port = 3000 } = {}) {
  async function handle(req) {
    const url = new URL(req.url), p = url.pathname;
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
    try {
      if (p === "/api/health") return json({ ok: true });
      if (p === "/api/config") return json({ demo: !process.env.GEMINI_API_KEY, needCode: !!process.env.APP_CODE, sync: syncOn() });
      if (p === "/api/check" && req.method === "POST") {
        if (limited("chk:" + ip, 20, 600_000)) return json({ error: "Too many tries. Wait a few minutes." }, 429);
        return codeOk(req) ? json({ ok: true }) : json({ error: "Wrong access code" }, 401);
      }
      if (p === "/api/sync" && req.method === "POST") {
        if (!syncOn()) return json({ error: "Sync is not set up" }, 404);
        if (!codeOk(req)) return json({ error: "Wrong access code" }, 401);
        if (limited("sy:" + ip, 240, 3_600_000)) return json({ error: "Too many syncs. Try later." }, 429);
        const body = await req.json().catch(() => null);
        if (!body || !Array.isArray(body.lessons) || typeof body.del !== "object") return json({ error: "Bad data" }, 400);
        let old = null; try { old = JSON.parse((await kv(["GET", syncKey()])) || "null"); } catch (e) { if (!String(e.message).startsWith("kv")) old = null; else throw e; }
        const m = mergeLib(old, body), out = JSON.stringify(m);
        if (out.length > 900_000) return json({ error: "Library is too large. Delete old chapters." }, 413);
        await kv(["SET", syncKey(), out]);
        return json(m);
      }
      if (p === "/api/pics" && req.method === "POST") {
        if (!syncOn()) return json({ error: "Sync is not set up" }, 404);
        if (!codeOk(req)) return json({ error: "Wrong access code" }, 401);
        if (limited("pc:" + ip, 400, 3_600_000)) return json({ error: "Too many requests. Try later." }, 429);
        const body = await req.json().catch(() => null);
        if (!body || typeof body.id !== "string" || !/^[\w-]{1,40}$/.test(body.id)) return json({ error: "Bad data" }, 400);
        const k = syncKey() + ":p:" + body.id;
        if (body.get) { let v = null; try { v = JSON.parse((await kv(["GET", k])) || "null"); } catch {} return json({ pics: Array.isArray(v) ? v : [] }); }
        if (!Array.isArray(body.pics) || body.pics.length > 10) return json({ error: "Bad data" }, 400);
        const pics = body.pics.filter((x) => x && typeof x.img === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(x.img) && x.img.length < 160000).map((x) => ({ t: String(x.t || "").slice(0, 60), en: String(x.en || "").slice(0, 60), ml: String(x.ml || "").slice(0, 60), img: x.img }));
        const out = JSON.stringify(pics); if (out.length > 900_000) return json({ error: "Pictures are too large" }, 413);
        await kv(["SET", k, out]); return json({ ok: true, n: pics.length });
      }
      if (p === "/api/analyze" && req.method === "POST") {
        if (!codeOk(req)) return json({ error: "Wrong access code" }, 401);
        if (limited("an:" + ip, 20, 3_600_000)) return json({ error: "Too many pages for now. Please try again later." }, 429);
        if (+(req.headers.get("content-length") || 0) > 14_000_000) return json({ error: "Photos are too large" }, 413);
        const b = await req.json().catch(() => null);
        const imgs = Array.isArray(b?.images) ? b.images.filter((x) => typeof x === "string" && /^[A-Za-z0-9+/=]+$/.test(x) && x.length < 4_500_000).slice(0, 4) : [];
        if (!imgs.length) return json({ error: "Add at least one photo" }, 400);
        const subj = ["kannada", "english", "maths", "evs", "hindi", "other"].includes(b.subject) ? b.subject : "other";
        return json(await analyze(imgs, subj));
      }
      if (req.method === "GET" && FILES[p]) {
        const f = Bun.file(join(DIR, FILES[p])); if (!(await f.exists())) return json({ error: "Not found" }, 404);
        const ext = FILES[p].slice(FILES[p].lastIndexOf("."));
        return new Response(f, { headers: { "Content-Type": MIME[ext], "Cache-Control": ext === ".html" || ext === ".js" ? "no-cache" : "public, max-age=3600", ...SEC } });
      }
      return json({ error: "Not found" }, 404);
    } catch (e) {
      if (e.code) return json({ error: e.message }, e.code);
      console.error(e); return json({ error: "Something went wrong" }, 500);
    }
  }
  const server = Bun.serve({ port, fetch: handle, maxRequestBodySize: 16_000_000 });
  console.log("Learn running on http://localhost:" + server.port + (process.env.GEMINI_API_KEY ? "" : "  (DEMO mode: no GEMINI_API_KEY)"));
  return server;
}
if (import.meta.main) createApp({ port: +process.env.PORT || 3000 });
