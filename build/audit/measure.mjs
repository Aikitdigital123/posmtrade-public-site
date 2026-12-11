// Same-conditions measurement of a served build (lab numbers, localhost, Chromium):
// node build/audit/measure.mjs <port> <out.json>
// - page height and section heights at 320/390/430/768/1024/1440/1920 in uk/cs/en
// - DOM elements, LCP, CLS, long tasks, CPU time (CDP), layout/style recalcs while scrolling,
//   rAF callbacks per second with the 3D stand off screen, JS heap
import { writeFileSync } from "node:fs";
import { chromium, devices } from "@playwright/test";

const [port = "4850", out = "measure.json"] = process.argv.slice(2);
const URL = `http://localhost:${port}/posmtrade-public-site/`;
const b = await chromium.launch();
const res = { url: URL, at: new Date().toISOString(), heights: [], perf: {} };

for (const w of [320, 390, 430, 768, 1024, 1440, 1920]) {
  for (const [l, d] of [["uk", ""], ["cs", "cs/"], ["en", "en/"]]) {
    const p = await b.newPage({ viewport: { width: w, height: w < 600 ? 844 : 900 }, reducedMotion: "reduce" });
    await p.goto(URL + d);
    await p.waitForTimeout(300);
    const r = await p.evaluate(() => ({
      total: document.documentElement.scrollHeight,
      dom: document.getElementsByTagName("*").length,
      sections: [...document.querySelectorAll("main > *, body > footer")].map((s) => ({ id: s.id || s.className.split(" ")[0], h: Math.round(s.getBoundingClientRect().height) })),
      contactY: Math.round((document.querySelector("#contact")?.getBoundingClientRect().top ?? 0) + scrollY),
    }));
    res.heights.push({ w, l, ...r });
    await p.close();
  }
}

for (const [name, opt] of [["desktop", { viewport: { width: 1440, height: 900 } }], ["mobile", devices["Pixel 7"]], ["mobile-slow", devices["Pixel 7"]]]) {
  const runs = [];
  for (let i = 0; i < 3; i++) {
    const c = await b.newContext(opt);
    const p = await c.newPage();
    const cdp = await c.newCDPSession(p);
    if (name === "mobile-slow") await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await cdp.send("Performance.enable");
    await p.addInitScript(() => {
      window.__m = { cls: 0, lcp: 0, long: 0, longMs: 0 };
      new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__m.cls += e.value; })).observe({ type: "layout-shift", buffered: true });
      new PerformanceObserver((l) => (window.__m.lcp = l.getEntries().at(-1).startTime)).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((l) => l.getEntries().forEach((e) => { window.__m.long++; window.__m.longMs += e.duration - 50; })).observe({ type: "longtask", buffered: true });
      const raf = window.requestAnimationFrame.bind(window);
      window.__raf = 0;
      window.requestAnimationFrame = (f) => raf((t) => { window.__raf++; f(t); });
    });
    await p.route("https://api.web3forms.com/**", (r) => r.abort());
    await p.goto(URL, { waitUntil: "load" });
    await p.waitForTimeout(1500);
    const m0 = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
    // scroll the whole page like a visitor (wheel steps)
    const H = await p.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < H; y += 500) { await p.evaluate((y) => window.scrollTo(0, y), y); await p.waitForTimeout(60); }
    const m1 = Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
    // 3D stand off screen: rAF callbacks per second while parked at the footer
    await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await p.waitForTimeout(2500); // counters that started at the footer count up for 1.8 s
    const r0 = await p.evaluate(() => window.__raf);
    await p.waitForTimeout(2000);
    const r1 = await p.evaluate(() => window.__raf);
    const m = await p.evaluate(() => ({ ...window.__m, bytes: [...performance.getEntriesByType("navigation"), ...performance.getEntriesByType("resource")].reduce((s, e) => s + e.decodedBodySize, 0), requests: performance.getEntriesByType("resource").length + 1 }));
    runs.push({
      lcp: Math.round(m.lcp), cls: +m.cls.toFixed(4), longTasks: m.long, tbt: Math.round(m.longMs), kB: Math.round(m.bytes / 1024), requests: m.requests,
      scrollLayouts: m1.LayoutCount - m0.LayoutCount, scrollStyleRecalcs: m1.RecalcStyleCount - m0.RecalcStyleCount,
      scrollScriptMs: Math.round((m1.ScriptDuration - m0.ScriptDuration) * 1000), scrollTaskMs: Math.round((m1.TaskDuration - m0.TaskDuration) * 1000),
      rafPerSecOffscreen: Math.round((r1 - r0) / 2), heapMB: +(m1.JSHeapUsedSize / 1048576).toFixed(1), listeners: m1.JSEventListeners, nodes: m1.Nodes,
    });
    await c.close();
  }
  const med = (k) => { const v = runs.map((r) => r[k]).sort((a, b) => a - b); return v[1]; };
  res.perf[name] = Object.fromEntries(Object.keys(runs[0]).map((k) => [k, med(k)]));
}
await b.close();
writeFileSync(out, JSON.stringify(res, null, 1));
console.log(JSON.stringify(res.perf, null, 1));
for (const h of res.heights.filter((h) => h.l === "uk")) console.log(h.w, h.total, h.dom, "contact@" + h.contactY);
