// Merges a later rule into the first rule with the same selector in the same @media context, but only when no rule
// anywhere between the two sets a property of the same family (padding*, border*, grid*, …). Then the cascade
// result cannot change: nothing in between competes with the moved declarations. node build/audit/css-merge.mjs
import { readFileSync, writeFileSync } from "node:fs";
import postcss from "postcss";

const FILE = "src/styles/main.css";
const root = postcss.parse(readFileSync(FILE, "utf8"));
const ctx = (n) => { const a = []; for (let p = n.parent; p && p.type !== "root"; p = p.parent) if (p.type === "atrule") a.unshift(`@${p.name} ${p.params}`); return a.join("/"); };
const fam = (p) => (p.startsWith("--") ? p : p.replace(/^-(webkit|moz)-/, "").split("-")[0]);
const isKf = (r) => r.parent.type === "atrule" && /keyframes/.test(r.parent.name);
let merged = 0;
let changed = true;
while (changed) {
  changed = false;
  const rules = [];
  root.walkRules((r) => { if (!isKf(r)) rules.push(r); });
  const first = new Map();
  for (let i = 0; i < rules.length; i++) {
    const r = rules[i];
    const key = `${ctx(r)}|${r.selector.replace(/\s+/g, " ")}`;
    if (!first.has(key)) { first.set(key, i); continue; }
    const j = first.get(key);
    const families = new Set(r.nodes.filter((n) => n.type === "decl").map((d) => fam(d.prop)));
    const between = rules.slice(j + 1, i);
    const clash = between.some((b) => b.nodes.some((n) => n.type === "decl" && families.has(fam(n.prop))));
    if (clash || r.nodes.some((n) => n.type !== "decl" && n.type !== "comment")) { first.set(key, i); continue; }
    const target = rules[j];
    for (const n of [...r.nodes]) if (n.type === "decl") { target.walkDecls(n.prop, (d) => d.remove()); target.append(n.clone()); }
    r.remove();
    merged++;
    changed = true;
    break;
  }
}
let removed;
do { removed = 0; root.walkAtRules((a) => { if (a.nodes && !a.nodes.some((n) => n.type !== "comment")) { a.remove(); removed++; } }); } while (removed);
writeFileSync(FILE, root.toString());
console.log(`merged ${merged} rules`);
