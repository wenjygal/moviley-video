#!/usr/bin/env node
// Renders a Moviley video project (index.html + GSAP timeline) with Chrome and ffmpeg. No npm packages.
//   node render.mjs <project> --sheet                storyboard.json -> storyboard.png
//   node render.mjs <project> --frames 0,3.5,12      single frames -> frames/*.png
//   node render.mjs <project> --check                text overflow, fonts, images, reading time
//   node render.mjs <project> --out final.mp4        full video with sound
//      [--draft]          half size, 15 fps, for a quick rhythm check
//      [--max-seconds N]  stop after N seconds of work; run the same command again to continue
//      [--workers N]      parallel pages (default 4)
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf("--" + n); return i < 0 ? d : argv[i + 1]; };
const has = (n) => argv.includes("--" + n);
const die = (m) => { console.error("ERROR: " + m); process.exit(1); };
if (!argv[0] || argv[0].startsWith("--")) die("usage: node render.mjs <project> --sheet | --check | --frames t,t | --out file.mp4");
if (typeof WebSocket === "undefined") die("Node 22 or newer is needed (this is " + process.version + ")");
const project = path.resolve(argv[0]);
const page0 = path.join(project, "index.html");
if (!fs.existsSync(page0)) die("no index.html in " + project);

function findChrome() {
  const c = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"];
  for (const root of [process.env.PLAYWRIGHT_BROWSERS_PATH, "/opt/pw-browsers", path.join(os.homedir(), ".cache/ms-playwright")]) {
    if (!root || !fs.existsSync(root)) continue;
    for (const d of fs.readdirSync(root).filter((x) => x.startsWith("chromium")).sort().reverse())
      for (const s of ["chrome-linux/chrome", "chrome-linux64/chrome", "chrome-linux/headless_shell", "chrome-headless-shell-linux64/chrome-headless-shell"]) c.push(path.join(root, d, s));
  }
  return c.find((x) => x && fs.existsSync(x)) || die("Chrome not found. Run: npx playwright install chromium   (or set CHROME_PATH)");
}

const profile = fs.mkdtempSync(path.join(os.tmpdir(), "moviley-"));
const chrome = spawn(findChrome(), ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + profile, "--no-sandbox", "--hide-scrollbars",
  "--allow-file-access-from-files", "--force-color-profile=srgb", "--disable-dev-shm-usage", "--no-first-run",
  "--disable-background-timer-throttling", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const wsUrl = await new Promise((ok, no) => {
  let b = ""; const t = setTimeout(() => no(new Error("Chrome did not start:\n" + b)), 30000);
  chrome.stderr.on("data", (d) => { b += d; const m = b.match(/DevTools listening on (ws:\S+)/); if (m) { clearTimeout(t); ok(m[1]); } });
}).catch((e) => die(e.message));
const ws = new WebSocket(wsUrl); await new Promise((r) => (ws.onopen = r));
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => { chrome.kill(); process.exit(130); });
let id = 0; const wait = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); const w = wait.get(m.id); if (!w) return; wait.delete(m.id); m.error ? w[1](new Error(m.error.message)) : w[0](m.result); };
const send = (method, params = {}, sessionId) => new Promise((ok, no) => { wait.set(++id, [ok, no]); ws.send(JSON.stringify({ id, method, params, sessionId })); });
async function close() {
  const gone = new Promise((r) => chrome.once("exit", r));
  try { send("Browser.close").catch(() => {}); } catch {}
  await Promise.race([gone, new Promise((r) => setTimeout(r, 5000))]);
  chrome.kill(); ws.close();
  try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch {}
}

async function openPage(scale = 1) {
  const { targetId } = await send("Target.createTarget", { url: "about:blank", newWindow: true });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const s = (m, p) => send(m, p, sessionId);
  await s("Page.enable");
  await s("Emulation.setFocusEmulationEnabled", { enabled: true }); // keeps every window painting, not only the front one
  await s("Emulation.setDeviceMetricsOverride", { width: 1080, height: 1920, deviceScaleFactor: scale, mobile: false });
  await s("Page.navigate", { url: pathToFileURL(page0).href });
  const ev = async (expression) => {
    const r = await s("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  for (let i = 0; ; i++) {
    const ok = await ev(`document.readyState === "complete" && !!window.__timelines?.main && document.fonts.status === "loaded"`).catch(() => false);
    if (ok) break;
    if (i > 150) throw new Error("the page never registered window.__timelines.main (script error or missing file)");
    await new Promise((r) => setTimeout(r, 100));
  }
  const seek = (t) => ev(`new Promise((r) => { const tl = window.__timelines.main; tl.seek(${t}, false); requestAnimationFrame(() => requestAnimationFrame(() => r(1))); })`);
  const shot = async (file, jpg) => {
    const r = await s("Page.captureScreenshot", jpg ? { format: "jpeg", quality: 96, optimizeForSpeed: true } : { format: "png" });
    fs.writeFileSync(file + ".tmp", Buffer.from(r.data, "base64")); fs.renameSync(file + ".tmp", file);
  };
  return { ev, seek, shot, s };
}
const run = (args) => { const r = spawnSync("ffmpeg", ["-y", "-v", "error", ...args], { encoding: "utf8" }); if (r.status !== 0) throw new Error("ffmpeg: " + (r.stderr || r.error)); return r; };

async function sheet() {
  const panels = JSON.parse(fs.readFileSync(path.join(project, "storyboard.json"), "utf8"));
  const pg = await openPage(0.34), cells = [];
  const esc = (x) => String(x).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
  for (const p of panels) {
    await pg.seek(p.at);
    const r = await pg.s("Page.captureScreenshot", { format: "png" });
    cells.push(`<figure><div>${esc(p.range)}</div><img src="data:image/png;base64,${r.data}"><figcaption>${esc(p.label)}</figcaption></figure>`);
  }
  const cols = 4, rows = Math.ceil(cells.length / cols), W = cols * 384 + 24, H = rows * 808 + 24;
  await pg.s("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  const css = `body{margin:0;background:#111!important;font-family:"Rubik Local",sans-serif;font-weight:700;color:#fff}main{display:grid;grid-template-columns:repeat(${cols},360px);gap:24px;padding:24px;direction:ltr}figure{margin:0;background:#000;border:2px solid #444;box-sizing:border-box}figure div{padding:9px 12px;font-size:21px;direction:ltr;text-align:left}img{display:block;width:356px;height:633px}figcaption{padding:10px 12px;font-size:22px;min-height:56px;direction:rtl;text-align:right}`;
  await pg.ev(`(() => { document.body.innerHTML = ${JSON.stringify(`<style>${css}</style><main>${cells.join("")}</main>`)}; return Promise.all([...document.images].map((i) => i.decode())).then(() => 1); })()`);
  const out = path.join(project, "storyboard.png"); await pg.shot(out); console.log(out);
}

async function check() {
  const pg = await openPage(0.25), dur = await pg.ev(`+document.querySelector("#root").dataset.duration`), bad = new Set(), seen = {};
  (await pg.ev(`[...document.images].filter((i) => !i.naturalWidth).map((i) => i.getAttribute("src"))`)).forEach((x) => bad.add("image does not load: " + x));
  (await pg.ev(`[...document.fonts].filter((f) => f.status === "error").map((f) => f.family + " " + f.weight)`)).forEach((x) => bad.add("font does not load: " + x));
  const box = await pg.ev(`(() => { const r = document.querySelector("#root").getBoundingClientRect(); return [r.width, r.height]; })()`);
  if (box[0] !== 1080 || box[1] !== 1920) bad.add("#root must be 1080x1920 px, it is " + box.join("x"));
  for (let t = 0; t < dur; t += 0.1) {
    await pg.seek(t.toFixed(2));
    const L = await pg.ev(`[...document.querySelectorAll(".ln, #source, #url")].map((e) => { let o = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) o *= +getComputedStyle(n).opacity; const g = document.createRange(); g.selectNodeContents(e); const r = g.getBoundingClientRect(); return { x: e.textContent, o, l: r.left, r: r.right, top: r.top, b: r.bottom }; }).filter((e) => e.o > 0.5)`);
    for (const e of L) {
      if (e.l < 30 || e.r > 1050 || e.top < 120 || e.b > 1560) bad.add(`text too close to the edge at ${t.toFixed(1)} s: "${e.x}"`);
      const k = /^[\d.,%]+$/.test(e.x) ? null : e.x; if (k) seen[k] = (seen[k] || 0) + 0.1;
    }
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j]; if (Math.min(a.b, b.b) - Math.max(a.top, b.top) > 0.3 * Math.min(a.b - a.top, b.b - b.top) && Math.min(a.r, b.r) > Math.max(a.l, b.l)) bad.add(`text over text at ${t.toFixed(1)} s: "${a.x}" / "${b.x}"`); }
  }
  for (const k in seen) { const need = 0.5 + 0.25 * k.split(/\s+/).length; if (seen[k] < need) bad.add(`too short to read (${seen[k].toFixed(1)} s, needs ${need.toFixed(1)} s): "${k}"`); }
  console.log(bad.size ? [...bad].join("\n") : "CHECK PASSED"); if (bad.size) process.exitCode = 2;
}

async function video() {
  const out = path.resolve(opt("out")), draft = has("draft"), fps = draft ? 15 : 30, limit = +opt("max-seconds", 1e9), t0 = Date.now();
  const first = await openPage(draft ? 0.5 : 1);
  const dur = await first.ev(`+document.querySelector("#root").dataset.duration`), total = Math.round(dur * fps);
  const audio = await first.ev(`[...document.querySelectorAll("audio")].map((a) => ({ src: a.getAttribute("src"), start: +a.dataset.start, dur: +a.dataset.duration, from: +(a.dataset.mediaStart || 0), vol: +(a.dataset.volume || 1) }))`);
  for (const a of audio.filter((a) => !fs.existsSync(path.join(project, a.src)))) console.error("MISSING SOUND, rendering without it: " + a.src);
  audio.splice(0, audio.length, ...audio.filter((a) => fs.existsSync(path.join(project, a.src))));
  const key = createHash("sha1").update(fs.readFileSync(page0)).update(String(fps)).digest("hex").slice(0, 10);
  const dir = path.join(project, ".frames-" + key); fs.mkdirSync(dir, { recursive: true });
  const name = (i) => path.join(dir, String(i).padStart(5, "0") + ".jpg");
  const todo = []; for (let i = 0; i < total; i++) if (!fs.existsSync(name(i))) todo.push(i);
  const n = Math.max(1, Math.min(+opt("workers", 4), todo.length || 1)), size = Math.ceil(todo.length / n);
  await Promise.all(Array.from({ length: n }, async (_, w) => {
    const mine = todo.slice(w * size, (w + 1) * size); if (!mine.length) return;
    const pg = w ? await openPage(draft ? 0.5 : 1) : first;
    for (const i of mine) { if ((Date.now() - t0) / 1000 > limit) return; await pg.seek((i / fps).toFixed(4)); await pg.shot(name(i), true); }
  }));
  const left = todo.filter((i) => !fs.existsSync(name(i))).length;
  if (left) { console.log(`PARTIAL: ${total - left}/${total} frames. Run the same command again to continue.`); process.exitCode = 3; return; }
  const args = ["-framerate", String(fps), "-i", path.join(dir, "%05d.jpg")];
  audio.forEach((a) => args.push("-i", path.join(project, a.src)));
  if (audio.length) {
    const f = audio.map((a, i) => `[${i + 1}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=${a.from}:${a.from + a.dur},asetpts=PTS-STARTPTS,volume=${a.vol},adelay=${Math.round(a.start * 1000)}:all=1[a${i}]`);
    f.push(audio.map((_, i) => `[a${i}]`).join("") + `amix=inputs=${audio.length}:normalize=0:duration=longest,alimiter=limit=0.89:level=0,apad=whole_dur=${dur},atrim=0:${dur}[a]`);
    args.push("-filter_complex", f.join(";"), "-map", "0:v", "-map", "[a]", "-c:a", "aac", "-b:a", "192k");
  }
  run([...args, "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-c:v", "libx264", "-preset", "medium", "-crf", draft ? "26" : "17", "-t", String(dur), "-movflags", "+faststart", out]);
  fs.rmSync(dir, { recursive: true, force: true });
  const l = spawnSync("ffmpeg", ["-hide_banner", "-i", out, "-af", "ebur128=peak=true", "-f", "null", "-"], { encoding: "utf8" }).stderr;
  console.log(`${out}\n${dur} s, ${fps} fps, ${(fs.statSync(out).size / 1e6).toFixed(1)} MB, loudness ${l.match(/I:\s+(-?[\d.]+) LUFS(?![\s\S]*I:)/)?.[1]} LUFS, rendered in ${Math.round((Date.now() - t0) / 1000)} s`);
}

try {
  if (has("sheet")) await sheet();
  else if (has("check")) await check();
  else if (has("frames")) { const pg = await openPage(); fs.mkdirSync(path.join(project, "frames"), { recursive: true }); for (const t of opt("frames").split(",")) { await pg.seek(+t); const f = path.join(project, "frames", `at-${t}.png`); await pg.shot(f); console.log(f); } }
  else if (opt("out")) await video();
  else console.error("choose --sheet, --check, --frames or --out"), (process.exitCode = 1);
} catch (e) { console.error("ERROR: " + e.message); process.exitCode = 1; }
await close();
