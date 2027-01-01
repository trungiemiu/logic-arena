import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  grades,
  valid,
  solve,
  validPuzzle,
  fingerprint,
  type Puzzle,
} from "../src/index";
test("complete bank, valid connected regions, canonical fingerprints and unique solutions", () => {
  const seen = new Set<string>();
  for (let n = 5; n <= 12; n++) {
    const bank: Puzzle[] = JSON.parse(
      readFileSync("apps/web/public/bank/" + n + ".json", "utf8"),
    );
    const expected =
      n % 2
        ? [35, 35, 35, 35]
        : n === 6
          ? [200, 200, 200, 100]
          : n === 12
            ? [200, 200, 200, 200]
            : [300, 300, 300, 200];
    expect(
      grades.map((g) => bank.filter((p) => p.difficulty === g).length),
    ).toEqual(expected);
    for (const p of bank) {
      const singles = [...new Set(p.regions)].filter(
        (r) => p.regions.indexOf(r) === p.regions.lastIndexOf(r),
      );
      if (singles.length > 1)
        throw Error("Too many singleton regions in " + p.id);
      const key = fingerprint(p);
      if (seen.has(key) || !validPuzzle(p)) throw Error(p.id);
      seen.add(key);
      const { solutions } = solve(p);
      if (
        solutions.length !== 1 ||
        !valid(p, solutions[0]) ||
        valid(p, Array(n).fill(0))
      )
        throw Error(p.id);
    }
  }
  expect(seen.size).toBe(4260);
}, 60000);
