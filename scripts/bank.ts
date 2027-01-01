import {
  adjacent,
  layout,
  grades,
  random,
  fingerprint,
  solve,
  validPuzzle,
  valid,
  type Puzzle,
} from "../packages/engine/src/index";
import { writeFileSync } from "node:fs";

// Cross-check the row-based solver with a search visiting the most constrained
// region first. Every branch beyond a forced step adds to the difficulty score.
function assess(p: Puzzle) {
  const n = p.size,
    groups: number[][] = Array.from({ length: n }, () => []);
  const fixed = new Map(p.clues.map((i) => [p.regions[i], i]));
  p.regions.forEach((r, i) => {
    if (!fixed.has(r) || fixed.get(r) === i) groups[r].push(i);
  });
  groups.sort((a, b) => a.length - b.length);
  const rows = new Int32Array(n + 2);
  let solutions = 0,
    nodes = 0,
    branches = 0;
  function visit(todo: number, cols: number) {
    nodes++;
    if (!todo) {
      solutions++;
      return;
    }
    let min = Infinity,
      choice = 0;
    for (let mask = todo; mask; mask &= mask - 1) {
      const r = 31 - Math.clz32(mask & -mask);
      let count = 0;
      for (const i of groups[r]) {
        const y = 1 + Math.floor(i / n),
          b = 1 << (i % n);
        if (
          !rows[y] &&
          !(cols & b) &&
          !((rows[y - 1] | rows[y + 1]) & ((b << 1) | (b >> 1)))
        )
          count++;
        if (count >= min) break;
      }
      if (!count) return;
      if (count < min) {
        min = count;
        choice = r;
        if (count === 1) break;
      }
    }
    if (min > 1) branches++;
    for (const i of groups[choice]) {
      const y = 1 + Math.floor(i / n),
        b = 1 << (i % n);
      if (
        rows[y] ||
        cols & b ||
        (rows[y - 1] | rows[y + 1]) & ((b << 1) | (b >> 1))
      )
        continue;
      rows[y] = b;
      visit(todo ^ (1 << choice), cols | b);
      rows[y] = 0;
      if (solutions >= 2) return;
    }
  }
  visit((1 << n) - 1, 0);
  return { solutions, score: nodes + branches * 3 };
}
// Move boundary cells from large regions into small ones, without moving
// the intended solution, disconnecting a region or creating another solution.
function balance(p: Puzzle, target: number[], rng: () => number) {
  const { size: n, regions } = p;
  const counts = Array(n).fill(0);
  for (const r of regions) counts[r]++;
  for (let t = 0; t < n * 7; t++) {
    const r = Math.floor(rng() * n);
    if (counts[r] >= n) continue;
    const boundary: number[] = [];
    for (let i = 0; i < regions.length; i++)
      if (regions[i] === r) {
        for (const j of adjacent(i, n))
          if (counts[regions[j]] > counts[r] + 2 && !target.includes(j))
            boundary.push(j);
      }
    if (!boundary.length) continue;
    const i = boundary[Math.floor(rng() * boundary.length)],
      old = regions[i];
    regions[i] = r;
    if (validPuzzle(p) && assess(p).solutions === 1) {
      counts[r]++;
      counts[old]--;
    } else regions[i] = old;
  }
}
const dir = "apps/web/public/bank/",
  report = [];
for (let n = 5; n <= 12; n++) {
  const rng = random(3561 + n),
    seen = new Set<string>();
  const counts =
    n === 6
      ? [200, 200, 200, 100]
      : n === 12
        ? [200, 200, 200, 200]
        : n % 2
          ? [35, 35, 35, 35]
          : [300, 300, 300, 200];
  const total = counts.reduce((a, b) => a + b),
    bank: Puzzle[] = [];
  let rejects = 0,
    duplicates = 0;
  for (const clues of [3, 2, 1, 0]) {
    const needed =
      n % 2 ? (clues ? 0 : total) : clues ? (4 - clues) * 10 : total - 60;
    const pool: { p: Puzzle; score: number }[] = [];
    let attempts = 0;
    while (pool.length < Math.ceil(needed * 1.15)) {
      if (++attempts > 300000)
        throw Error("Too few layouts: " + [n, clues, pool.length]);
      const board = layout(n, rng, true);
      if (!board) {
        rejects++;
        continue;
      }
      const p: Puzzle = {
        size: n,
        regions: board.regions,
        clues: board.target.slice(0, clues),
        id: "",
        difficulty: "Easy",
        generatorVersion: 3,
      };
      const result = assess(p);
      if (result.solutions !== 1) {
        rejects++;
        continue;
      }
      balance(p, board.target, rng);
      const key = fingerprint({ ...p, clues: [] });
      if (seen.has(key)) {
        duplicates++;
        continue;
      }
      seen.add(key);
      pool.push({ p, score: assess(p).score });
    }
    pool.sort((a, b) => a.score - b.score);
    for (let i = 0; i < needed; i++) {
      const { p } = pool[Math.floor((i * pool.length) / needed)];
      p.id = "v3-" + n + "-" + (bank.length + 1);
      let j = 0,
        k = bank.length;
      while (k >= counts[j]) k -= counts[j++];
      p.difficulty = grades[j];
      const s = solve(p).solutions;
      if (!validPuzzle(p) || s.length !== 1 || !valid(p, s[0]))
        throw Error(p.id);
      bank.push(p);
    }
  }
  report.push({
    size: n,
    counts,
    checked: bank.length,
    rejects,
    duplicates,
    discarded: seen.size - total,
    clues: [0, 1, 2, 3].map(
      (c) => bank.filter((p) => p.clues.length === c).length,
    ),
  });
  console.log(report.at(-1));
  writeFileSync(dir + n + ".json", JSON.stringify(bank));
}
writeFileSync(dir + "report.json", JSON.stringify(report, null, 2));
