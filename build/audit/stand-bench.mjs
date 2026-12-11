// Controlled 3D-stand benchmark (2026-12-11, stage 2): same device profile (Pixel 7, CPU ×4), same film moment,
// same scroll speed, several runs; separately with the stand animating on screen and with it off screen.
// Usage: node build/audit/stand-bench.mjs <port> [runs=5] [out.json]
import { writeFileSync } from "node:fs";
import { chromium, devices } from "@playwright/test";

const [port, runsArg = "5", out] = process.argv.slice(2);
const RUNS = +runsArg;
const url = `http://localhost:${port}/posmtrade-public-site/`;
const b = await chromium.launch();
const metric = async (cdp) => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));

async function run(scenario) {
  const c = await b.newContext(devices["Pixel 7"]);
  const p = await c.newPage();
  await p.route("https://api.web3forms.com/**", (r) => r.abort());
  await p.addInitScript(() => {
    window.__noMailApp = true;
    window.__frames = [];
    let last = 0;
    const tick = (t) => { if (window.__rec) window.__frames.push(t - last); last = t; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  const cdp = await c.newCDPSession(p);
  await p.goto(url, { waitUntil: "load" });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await cdp.send("Performance.enable");
  const stage = p.locator("[data-stand3d]");
  const standY = await stage.evaluate((s) => s.getBoundingClientRect().top + scrollY);
  // the stand in view, then wait for the same moment of its film
  await p.evaluate((y) => scrollTo(0, y - 150), standY);
  await p.waitForFunction(() => document.querySelector("[data-stand3d]").standState().t >= 3, null, { timeout: 60000 });
  if (scenario === "inactive") {
    await p.evaluate(() => scrollTo(0, document.querySelector("#services").offsetTop));
    await p.waitForTimeout(500);
  }
  const from = await p.evaluate(() => scrollY);
  const a = await metric(cdp);
  const t0 = await p.evaluate(() => { window.__frames = []; window.__rec = true; return document.querySelector("[data-stand3d]").standState().t; });
  // 3 s of steady scrolling: 6 px per 16 ms down and back (the stand stays in view in "active")
  for (let i = 0; i < 180; i++) { await p.mouse.wheel(0, i < 90 ? 6 : -6); await p.waitForTimeout(16); }
  const z = await metric(cdp);
  const r = await p.evaluate(() => { window.__rec = false; return [window.__frames, document.querySelector("[data-stand3d]").standState().t]; });
  const fr = r[0].slice(1);
  const d = (k) => Math.round((z[k] - a[k]) * 1000);
  await c.close();
  const sorted = [...fr].sort((x, y) => x - y);
  return {
    task: d("TaskDuration"), script: d("ScriptDuration"), style: d("RecalcStyleDuration"), layout: d("LayoutDuration"),
    frames: fr.length, p50: +sorted[Math.floor(sorted.length / 2)]?.toFixed(1), p95: +sorted[Math.floor(sorted.length * 0.95)]?.toFixed(1),
    long: fr.filter((f) => f > 50).length, filmT: [+t0.toFixed(2), +r[1].toFixed(2)], from,
  };
}

const res = {};
for (const sc of (process.env.SC || "active,inactive").split(",")) {
  res[sc] = [];
  for (let i = 0; i < RUNS; i++) res[sc].push(await run(sc));
  const med = (k) => [...res[sc].map((x) => x[k])].sort((x, y) => x - y)[Math.floor(RUNS / 2)];
  console.log(port, sc.padEnd(8), "median task", med("task"), "script", med("script"), "style", med("style"), "| frames", med("frames"), "p50", med("p50"), "p95", med("p95"), "long>50ms", med("long"), "| runs task", res[sc].map((x) => x.task).join(" "));
}
if (out) writeFileSync(out, JSON.stringify(res, null, 1));
await b.close();
