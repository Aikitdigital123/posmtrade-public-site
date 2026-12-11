// Moves rules of a repeated @media block into the first block with the same query, rule by rule, only when no rule
// between the destination and the rule's place sets a property of the same family (cascade cannot change).
import { readFileSync, writeFileSync } from "node:fs";
import postcss from "postcss";
const FILE = "src/styles/main.css";
const root = postcss.parse(readFileSync(FILE, "utf8"));
const fam = (p) => (p.startsWith("--") ? p : p.replace(/^-(webkit|moz)-/, "").split("-")[0]);
let moved = 0, kept = 0;
const blocks = root.nodes.filter((n) => n.type === "atrule" && n.name === "media");
const firstOf = new Map();
for (const b of blocks) {
  if (!firstOf.has(b.params)) { firstOf.set(b.params, b); continue; }
  const dest = firstOf.get(b.params);
  for (const r of [...b.nodes]) {
    if (r.type !== "rule") { kept++; continue; }
    const families = new Set(r.nodes.filter((n) => n.type === "decl").map((d) => fam(d.prop)));
    // every rule (any context) after the destination block and before this rule
    const all = []; root.walkRules((x) => all.push(x));
    const from = all.indexOf(dest.last && dest.last.type === "rule" ? dest.last : dest.first);
    const to = all.indexOf(r);
    const clash = all.slice(from + 1, to).some((x) => x !== r && !dest.nodes.includes(x) && x.nodes.some((n) => n.type === "decl" && families.has(fam(n.prop))));
    if (clash) { kept++; continue; }
    dest.append(r.clone()); r.remove(); moved++;
  }
  if (!b.nodes.some((n) => n.type !== "comment")) b.remove();
}
writeFileSync(FILE, root.toString());
console.log(`moved ${moved} rules, kept ${kept} in place`);
