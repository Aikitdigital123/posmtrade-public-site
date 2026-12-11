// CSS statistics and safe-cleanup candidates: node build/audit/css-report.mjs [--fix]
// --fix removes only (1) rules whose every selector names a class/id that appears nowhere in the built pages or in
// any string of the JS sources, (2) declarations overridden later by the same property under the same selector in
// the same @media/@supports context (not when the later value is a modern-unit fallback pair), (3) exact duplicate
// declarations inside one rule, (4) rules left empty. Everything else is reported, not touched.
import { readFileSync, readdirSync, writeFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import postcss from "postcss";
import selParser from "postcss-selector-parser";

const FILE = "src/styles/main.css";
const fix = process.argv.includes("--fix");
const src = readFileSync(FILE, "utf8");
const root = postcss.parse(src);

// every token that may be a class or id at run time
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const used = new Set();
for (const f of walk("dist").filter((f) => f.endsWith(".html"))) {
  const h = readFileSync(f, "utf8");
  for (const m of h.matchAll(/\b(?:class|id)="([^"]+)"/g)) m[1].split(/\s+/).forEach((t) => used.add(t));
}
for (const f of [...walk("src").filter((f) => f.endsWith(".js")), "build/render.mjs", "build/icons.mjs", "build/scenes.mjs", "build/iso.mjs", "build/agent-icons.mjs"]) {
  for (const m of readFileSync(f, "utf8").matchAll(/[A-Za-z][\w-]*/g)) used.add(m[0]);
}

const ctx = (node) => { const a = []; for (let p = node.parent; p && p.type !== "root"; p = p.parent) if (p.type === "atrule") a.unshift(`@${p.name} ${p.params}`); return a.join(" / "); };
const deadSel = (sel) => { let dead = false; selParser((s) => s.walk((n) => { if ((n.type === "class" || n.type === "id") && !used.has(n.value)) dead = true; })).processSync(sel); return dead; };

const stats = { lines: src.split("\n").length, rawKB: +(src.length / 1024).toFixed(1), gzKB: +(gzipSync(src).length / 1024).toFixed(1), rules: 0, decls: 0, important: 0, media: new Map(), dupSelectors: 0 };
const seen = new Map();
const deadRules = [];
root.walkRules((r) => {
  if (r.parent.type === "atrule" && /keyframes/.test(r.parent.name)) return;
  stats.rules++;
  const key = `${ctx(r)} | ${r.selector.replace(/\s+/g, " ")}`;
  if (seen.has(key)) stats.dupSelectors++;
  seen.set(key, (seen.get(key) || 0) + 1);
  if (r.selectors.every(deadSel)) deadRules.push(r);
});
root.walkDecls((d) => { stats.decls++; if (d.important) stats.important++; });
root.walkAtRules("media", (a) => stats.media.set(a.params, (stats.media.get(a.params) || 0) + 1));

// overridden declarations
const MODERN = /dvh|svh|lvh|dvw|clamp\(|min\(|max\(|color-mix|oklch|:has|-webkit-|-moz-/;
const overridden = [];
const last = new Map(); // ctx|selector|prop -> decl (walk in order, later wins)
root.walkDecls((d) => {
  const r = d.parent;
  if (r.type !== "rule" || (r.parent.type === "atrule" && /keyframes/.test(r.parent.name))) return;
  const key = `${ctx(r)} | ${r.selector.replace(/\s+/g, " ")} | ${d.prop}`;
  const prev = last.get(key);
  if (prev && (!prev.important || d.important) && !MODERN.test(d.value) && !MODERN.test(prev.value) && !d.prop.startsWith("--")) {
    // inside one rule only exact duplicates; across rules any later value wins
    if (prev.parent !== r || prev.value === d.value) overridden.push(prev);
  }
  last.set(key, d);
});

const out = {
  lines: stats.lines, rawKB: stats.rawKB, gzKB: stats.gzKB, rules: stats.rules, decls: stats.decls, important: stats.important,
  mediaQueries: stats.media.size, mediaBlocks: [...stats.media.values()].reduce((a, b) => a + b, 0),
  duplicateSelectorRules: stats.dupSelectors, deadRules: deadRules.length, overriddenDecls: overridden.length,
  topMedia: [...stats.media.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15),
  deadSample: deadRules.slice(0, 40).map((r) => r.selector.replace(/\s+/g, " ").slice(0, 90)),
};
console.log(JSON.stringify(out, null, 1));
if (fix) {
  deadRules.forEach((r) => r.remove());
  overridden.forEach((d) => d.parent && d.remove());
  let removed;
  do { removed = 0; root.walk((n) => { if ((n.type === "rule" || (n.type === "atrule" && n.name !== "import" && n.name !== "font-face")) && n.nodes && n.nodes.filter((c) => c.type !== "comment").length === 0) { n.remove(); removed++; } }); } while (removed);
  writeFileSync(FILE, root.toString());
  console.log("fixed");
}
