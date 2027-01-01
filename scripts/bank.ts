import {
  candidate,
  grades,
  random,
  fingerprint,
  solve,
  validPuzzle,
  valid,
  type Puzzle,
} from "../packages/engine/src/index";
import { mkdirSync, writeFileSync } from "node:fs";
const dir = "apps/web/public/bank/";
mkdirSync(dir, { recursive: true });
const rng = random(801),
  seen = new Set<string>(),
  report = [],
  cuts: Record<number, number[]> = {};
for (let n = 5; n <= 12; n++) {
  const counts =
    n === 6
      ? [200, 200, 200, 100]
      : n === 12
        ? [200, 200, 200, 200]
        : n % 2 === 0
          ? [300, 300, 300, 200]
          : [35, 35, 35, 35];
  const total = counts.reduce((a, b) => a + b),
    items: NonNullable<ReturnType<typeof candidate>>[] = [],
    bank: Puzzle[] = [];
  let rejects = 0,
    duplicates = 0;
  while (items.length < total * 1.65) {
    const c = candidate(n, rng);
    if (!c) {
      rejects++;
      continue;
    }
    const key = fingerprint(c.p);
    if (seen.has(key)) {
      duplicates++;
      continue;
    }
    seen.add(key);
    items.push(c);
  }
  items.sort((a, b) => a.weight - b.weight);
  const bounds = (cuts[n] = [0.25, 0.5, 0.75].map(
    (q) => items[Math.floor(items.length * q)].weight,
  ));
  for (const [g, count] of counts.entries()) {
    const pool = items.filter(
      (c) => bounds.filter((b) => c.weight >= b).length === g,
    );
    if (pool.length < count) console.log("thin", n, g, pool.length, bounds);
    for (let i = 0; i < count; i++) {
      const c = pool[Math.floor((i * pool.length) / count)];
      if (!c || pool.length < count) throw Error("insufficient pool");
      const p = c.p;
      p.id = "v2-" + n + "-" + (bank.length + 1);
      p.difficulty = grades[g];
      const s = solve(p).solutions;
      if (!validPuzzle(p) || s.length !== 1 || !valid(p, s[0]))
        throw Error(p.id);
      bank.push(p);
    }
  }
  writeFileSync(dir + n + ".json", JSON.stringify(bank));
  report.push({
    size: n,
    counts,
    checked: bank.length,
    rejects,
    duplicates,
    discarded: items.length - total,
    bounds,
  });
  console.log(report.at(-1));
}
writeFileSync(dir + "report.json", JSON.stringify(report, null, 2));
writeFileSync("packages/engine/src/cuts.json", JSON.stringify(cuts));
