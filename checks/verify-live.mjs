import { chromium, webkit } from "playwright";
import { readFileSync, mkdtempSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";

const SITE = process.env.SHIPSITE_URL || "http://localhost:4173/";
const fixturesPath = process.env.SHIPSITE_FIXTURES || "";

// A 30 s click track at a known 120 BPM, as a 44.1 kHz mono WAV — a real
// usable sample a musician could tap along to.
function makeClickWav(bpm = 120, seconds = 30) {
  const sr = 44100;
  const n = sr * seconds;
  const data = Buffer.alloc(n * 2);
  const beat = 60 / bpm;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const beatPhase = t % beat;
    const v = beatPhase < 0.03 ? Math.sin(2 * Math.PI * 1000 * beatPhase) * 0.8 * (1 - beatPhase / 0.03) : 0;
    data.writeInt16LE(Math.round(v * 32767), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write("RIFF", 0); header.writeUInt32LE(36 + data.length, 4); header.write("WAVE", 8);
  header.write("fmt ", 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22); header.writeUInt32LE(sr, 24); header.writeUInt32LE(sr * 2, 28);
  header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
  header.write("data", 36); header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

const manifest = fixturesPath ? JSON.parse(readFileSync(fixturesPath, "utf8")) : null;
const realFixture = manifest?.assignments?.find((a) => a.tool === "bpm-key-detector");

const controls = [];
const overflow = [];
const consoleErrors = [];
const failedRequests = [];
let realInput = null;

function track(page, label) {
  page.on("console", (m) => {
    if (m.type() === "error" && !/Report Only|report-only/i.test(m.text())) consoleErrors.push(`${label}: ${m.text().slice(0, 160)}`);
  });
  page.on("requestfailed", (r) => {
    const err = r.failure()?.errorText || "";
    if (err.includes("ERR_ABORTED")) return; // navigation aborts, not real failures
    if (new URL(r.url()).origin === new URL(SITE).origin) failedRequests.push(`${label}: ${r.url().slice(0, 120)} ${err}`);
  });
  page.on("response", (res) => {
    if (res.status() >= 400 && new URL(res.url()).origin === new URL(SITE).origin && !res.url().includes("_rsc")) failedRequests.push(`${label}: ${res.url().slice(0, 120)} ${res.status()}`);
  });
}

async function runTool(page, filePath, timeoutMs) {
  const t0 = Date.now();
  await page.setInputFiles('.tool input[type="file"]', filePath);
  await page.waitForFunction(() => document.querySelector(".tool")?.getAttribute("data-state") === "result", null, { timeout: timeoutMs });
  const seconds = (Date.now() - t0) / 1000;
  const values = await page.locator(".readout .value").allTextContents();
  return { seconds, bpm: parseFloat(values[0]), key: values[1], camelot: values[2] };
}

async function checkFirstScreen(page) {
  const ok = await page.evaluate(() => {
    const vh = window.innerHeight;
    const els = [".dropzone", ".tap", ".readouts"];
    return els.every((s) => {
      const el = document.querySelector(s);
      return el && el.getBoundingClientRect().bottom <= vh + 8;
    });
  });
  controls.push({ name: "first screen at 1440x900", ok, detail: "input, tap and readouts above the fold after a run" });
}

async function driveTool(page, label, real) {
  // play the click track, then pause it
  const play = page.locator(".tool button.play");
  await play.scrollIntoViewIfNeeded();
  await play.click();
  await page.waitForTimeout(400);
  const playing = await page.evaluate(() => {
    const b = document.querySelector(".tool button.play");
    return { pressed: b.getAttribute("aria-pressed"), label: b.textContent || "" };
  });
  await play.click();
  await page.waitForTimeout(200);
  const stopped = await page.evaluate(() => document.querySelector(".tool button.play")?.getAttribute("aria-pressed"));
  controls.push({ name: `play/pause (${label})`, ok: playing.pressed === "true" && stopped === "false", detail: `aria-pressed ${playing.pressed} -> ${stopped}` });

  // tap tempo
  await page.locator(".btn-tap").scrollIntoViewIfNeeded();
  for (let i = 0; i < 8; i++) { await page.locator(".btn-tap").click(); await page.waitForTimeout(450); }
  const tapText = await page.locator(".tap .count").textContent();
  const tapBpm = parseFloat((tapText || "").match(/(\d{2,3}(?:\.\d)?)/)?.[1] || "0");
  controls.push({ name: `tap tempo (${label})`, ok: tapBpm > 90 && tapBpm < 150, detail: `tap readout ${tapText?.trim()} (${tapBpm})` });

  // dropzone hover/keyboard reachability
  const dzFocus = await page.evaluate(() => {
    const b = document.querySelector(".tool .dropzone");
    b.focus();
    return document.activeElement === b;
  });
  controls.push({ name: `dropzone keyboard reachable (${label})`, ok: dzFocus, detail: "focus lands on the pick-file button" });

  if (real) await checkFirstScreen(page);
}

async function phoneCore(browserType, label) {
  const ctx = await browserType.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => { delete Navigator.prototype.gpu; });
  const page = await ctx.newPage();
  track(page, label);
  await page.goto(SITE, { waitUntil: "load" });
  const wavPath = wavFile();
  const r = await runTool(page, wavPath, 120000);
  controls.push({
    name: `tool core job (${label})`,
    ok: r.bpm > 110 && r.bpm < 130,
    detail: `bpm=${r.bpm} key=${r.key}`,
  });
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  if (sw > 395) overflow.push(`${label}: scrollWidth ${sw} > 390`);
  for (const route of ["/pricing/", "/contact/"]) {
    await page.goto(new URL(route, SITE).href, { waitUntil: "load" });
    const sw2 = await page.evaluate(() => document.documentElement.scrollWidth);
    if (sw2 > 395) overflow.push(`${label} ${route}: scrollWidth ${sw2} > 390`);
  }
  await ctx.close();
}

const tmp = mkdtempSync(join(tmpdir(), "bpmcheck-"));
function wavFile() {
  const p = join(tmp, "click-120.wav");
  writeFileSync(p, makeClickWav());
  return p;
}

const chromiumBrowser = await chromium.launch();
{
  const ctx = await chromiumBrowser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  track(page, "chromium");
  await page.goto(SITE, { waitUntil: "load" });

  // REAL input FIRST: the full song from the platform fixtures
  if (realFixture) {
    const realPath = join(process.cwd(), manifest.dir, realFixture.fixture ? manifest.fixtures[realFixture.fixture].file : realFixture.file);
    const truth = (manifest.fixtures[realFixture.fixture] || realFixture).truth;
    try {
      const r = await runTool(page, realPath, 480000);
      let truthOk = null;
      if (truth?.bpm) {
        const cands = [truth.bpm, ...(truth.bpmAlso || [])];
        truthOk = cands.some((b) => Math.abs(r.bpm - b) <= 2);
      }
      realInput = { tool: "bpm-key-detector", fixtures: [realFixture.fixture], ok: truthOk !== false, finished: true, seconds: Math.round(r.seconds), detail: `${r.bpm} BPM, key ${r.key} (truth ${truth?.bpm} BPM)` };
      await driveTool(page, "chromium real input", true);
    } catch (e) {
      realInput = { tool: "bpm-key-detector", fixtures: [realFixture.fixture], ok: false, finished: false, seconds: -1, detail: String(e).slice(0, 120) };
    }
  }

  // short synthetic sample
  const r = await runTool(page, wavFile(), 120000);
  controls.push({ name: "tool short sample", ok: r.bpm > 110 && r.bpm < 130, detail: `120 BPM click -> ${r.bpm} BPM, key ${r.key}` });

  await ctx.close();
  await phoneCore(chromiumBrowser, "chromium phone");
}
await chromiumBrowser.close();

const webkitBrowser = await webkit.launch();
{
  const ctx = await webkitBrowser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  track(page, "webkit");
  await page.goto(SITE, { waitUntil: "load" });
  const r = await runTool(page, wavFile(), 180000);
  controls.push({ name: "tool short sample (webkit)", ok: r.bpm > 110 && r.bpm < 130, detail: `120 BPM click -> ${r.bpm} BPM, key ${r.key}` });
  await driveTool(page, "webkit", false);
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  if (sw > 1445) overflow.push(`webkit desktop: scrollWidth ${sw} > 1440`);
  await ctx.close();
}
await webkitBrowser.close();

const okAll = controls.every((c) => c.ok) && overflow.length === 0 && consoleErrors.length === 0 && failedRequests.length === 0 && (!realInput || realInput.ok);
console.log("VERIFY_LIVE " + JSON.stringify({ v: 1, controls, realInput: [realInput], overflow, consoleErrors, failedRequests }));
process.exit(okAll ? 0 : 1);
