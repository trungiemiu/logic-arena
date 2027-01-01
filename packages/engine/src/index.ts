export const grades = ["Easy", "Normal", "Hard", "Expert"] as const;
export type Grade = (typeof grades)[number];
export type Puzzle = {
  id: string;
  size: number;
  regions: number[];
  clues: number[];
  difficulty: Grade;
  generatorVersion: number;
};
export function adjacent(i: number, n: number) {
  return [i - n, i + n, i - 1, i + 1].filter(
    (j) =>
      j >= 0 &&
      j < n * n &&
      (Math.floor(i / n) === Math.floor(j / n) || i % n === j % n),
  );
}
export function validRegionSizes(regions: number[], n: number) {
  const counts = Array<number>(n).fill(0);
  for (const r of regions) counts[r]++;
  return (
    counts.every((x) => x > 0) && counts.filter((x) => x === 1).length <= 1
  );
}
export function validPuzzle(p: Puzzle) {
  const { size: n, regions: r, clues } = p;
  if (
    !Number.isInteger(n) ||
    n < 5 ||
    n > 12 ||
    r.length !== n * n ||
    !validRegionSizes(r, n) ||
    !r.every((x) => Number.isInteger(x) && x >= 0 && x < n) ||
    new Set(clues).size !== clues.length ||
    !clues.every((x) => Number.isInteger(x) && x >= 0 && x < n * n)
  )
    return false;
  const seen = new Set<number>();
  for (let k = 0; k < n; k++) {
    const start = r.indexOf(k);
    if (start === -1) return false;
    const stack = [start];
    while (stack.length) {
      const i = stack.pop()!;
      if (seen.has(i)) continue;
      seen.add(i);
      stack.push(...adjacent(i, n).filter((j) => r[j] === k));
    }
  }
  return seen.size === n * n;
}
export function conflict(a: number, b: number, p: Puzzle) {
  const n = p.size,
    dy = Math.abs(Math.floor(a / n) - Math.floor(b / n)),
    dx = Math.abs((a % n) - (b % n));
  return !dx || !dy || (dx === 1 && dy === 1) || p.regions[a] === p.regions[b];
}
export function valid(p: Puzzle, cats: number[]) {
  return (
    Array.isArray(cats) &&
    cats.length === p.size &&
    p.clues.every((i) => cats.includes(i)) &&
    Array.from(cats).every(
      (i, k) =>
        Number.isInteger(i) &&
        i >= 0 &&
        i < p.size ** 2 &&
        !cats.slice(0, k).some((j) => conflict(i, j, p)),
    )
  );
}
// Exhaust rows with a bit mask for occupied columns and regions. Stop at the second solution.
export function solve(p: Puzzle, limit = 2) {
  const n = p.size,
    all = (1 << n) - 1,
    allowed = Array(n).fill(all),
    path: number[] = [],
    solutions: number[][] = [];
  let nodes = 0;
  for (const i of p.clues) allowed[Math.floor(i / n)] &= 1 << (i % n);
  function visit(row: number, cols: number, regions: number, prev: number) {
    nodes++;
    if (row === n) {
      solutions.push(path.slice());
      return;
    }
    let mask = allowed[row] & ~(cols | (prev << 1) | (prev >> 1));
    while (mask && solutions.length < limit) {
      const b = mask & -mask;
      mask -= b;
      const i = row * n + 31 - Math.clz32(b),
        r = 1 << p.regions[i];
      if (regions & r) continue;
      path[row] = i;
      visit(row + 1, cols | b, regions | r, b);
    }
  }
  visit(0, 0, 0, 0);
  return { solutions, nodes };
}
export function fingerprint(p: Puzzle) {
  const n = p.size;
  return Array.from({ length: 8 }, (_, k) => {
    const labels = new Map<number, number>(),
      out: string[] = [];
    for (let i = 0; i < n * n; i++) {
      let x = i % n,
        y = Math.floor(i / n);
      if (k & 1) x = n - 1 - x;
      if (k & 2) y = n - 1 - y;
      const j = k & 4 ? x * n + y : y * n + x,
        r = p.regions[j];
      if (!labels.has(r)) labels.set(r, labels.size);
      out.push(labels.get(r)!.toString(16) + (p.clues.includes(j) ? "*" : ""));
    }
    return out.join("");
  }).sort()[0];
}
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function layout(n: number, rng: () => number, compact = false) {
  const pick = (k: number) => Math.floor(rng() * k);
  const shuffle = (a: number[]) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = pick(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const target: number[] = [];
  function place(row: number): boolean {
    if (row === n) return true;
    for (const x of shuffle(Array.from({ length: n }, (_, i) => i))) {
      if (
        target.some((i) => i % n === x) ||
        Math.abs((target[row - 1] % n) - x) <= 1
      )
        continue;
      target.push(row * n + x);
      if (place(row + 1)) return true;
      target.pop();
    }
    return false;
  }
  place(0);
  const regions = Array(n * n).fill(-1),
    front: number[][] = [];
  function grow(i: number, r: number) {
    regions[i] = r;
    for (const j of adjacent(i, n)) if (regions[j] < 0) front.push([j, r]);
  }
  // Reserve at most one single-cell region and expand every other seed before random growth.
  const seeds = shuffle(target.slice()),
    delay = pick(2);
  seeds.forEach((i, r) => (regions[i] = r));
  for (const i of seeds.slice(delay)) {
    const options = adjacent(i, n).filter((j) => regions[j] < 0);
    if (!options.length) return null;
    grow(i, regions[i]);
    grow(options[pick(options.length)], regions[i]);
  }
  // Keep several dominoes intact so that the smallest regions can constrain
  // a blank board. Release a new frontier if growth leaves an isolated pocket.
  if (compact) {
    const active = delay + 2 + pick(Math.max(1, Math.floor(n / 2) - 1));
    for (let k = front.length - 1; k >= 0; k--)
      if (front[k][1] >= active) front.splice(k, 1);
  }
  do {
    while (front.length) {
      const k = pick(front.length),
        [i, r] = front[k];
      front[k] = front[front.length - 1];
      front.pop();
      if (regions[i] < 0) grow(i, r);
    }
    if (!compact || !regions.includes(-1)) break;
    for (let i = 0; i < regions.length; i++)
      if (regions[i] === -1) {
        for (const j of adjacent(i, n))
          if (regions[j] >= delay) front.push([i, regions[j]]);
      }
  } while (front.length);
  if (!validRegionSizes(regions, n)) return null;
  return { regions, target: shuffle(target) };
}
export function candidate(n: number, rng: () => number) {
  const board = layout(n, rng);
  if (!board) return null;
  const { regions, target } = board;
  const p: Puzzle = {
    size: n,
    id: "",
    regions,
    clues: [],
    difficulty: "Easy",
    generatorVersion: 2,
  };
  for (const i of target) {
    const { solutions, nodes } = solve(p);
    if (solutions.length === 1)
      return { p, nodes, weight: Math.log2(nodes / n) - 2 * p.clues.length };
    if (p.clues.length >= Math.floor(n / 2)) break;
    p.clues.push(i);
  }
  return null;
}
