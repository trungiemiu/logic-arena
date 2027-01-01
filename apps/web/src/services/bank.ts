import { type Puzzle } from "@arena/engine";
import type { Settings } from "../../../../packages/engine/src/room";
const cache = new Map<number, Puzzle[]>();
export async function chapter(n: number) {
  if (!cache.has(n)) {
    const res = await fetch("./bank/" + n + ".json?v=3");
    if (!res.ok) throw Error("Không tải được chương này");
    cache.set(n, await res.json());
  }
  return cache.get(n)!;
}
export function draw(s: Settings, exclude: string[] = []) {
  const pool = cache
    .get(s.size)
    ?.filter(
      (p) =>
        !p.clues.length &&
        p.difficulty === s.difficulty &&
        !exclude.includes(p.id),
    );
  if (!pool?.length) throw Error("Chưa có đề phù hợp");
  return pool[Math.floor(Math.random() * pool.length)];
}
