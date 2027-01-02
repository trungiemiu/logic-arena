import { expect, test } from "vitest";
import {
  summarize,
  type History,
  record,
} from "../../../apps/web/src/services/records";
import { read, day } from "../../../apps/web/src/services/storage";
import { snapshot, merge } from "../../../apps/web/src/services/progress";
import type { Match } from "../../../apps/web/src/components/GameBoard";
test("deduplicate reconnect and exclude loss or daily practice from album", () => {
  const m = {
    saveKey: "race-1",
    p: { size: 6, id: "test" },
    start: Date.now(),
    city: "c1",
  } as Match;
  record(m, 12000, { won: false, opponent: "Mai" });
  record(m, 12000, { won: false, opponent: "Mai" });
  record({ ...m, saveKey: "practice", practice: true }, 12000);
  const s = summarize(read("history", {}), {}, {});
  expect(s.races).toHaveLength(1);
  expect(s.cities.size).toEqual(0);
  expect(s.fastest).toBe(Infinity);
});
test("unlock all six badges and retain the longest winning run", () => {
  const log: History = {};
  for (let i = 0; i < 101; i++)
    log[i] = {
      at: Date.now() - (100 - i) * 86400000,
      ms: 22000,
      expert: true,
      puzzle: "p" + i,
      size: 8,
      city: "c" + i,
      won: i !== 100,
      opponent: "Vy",
    };
  const r = summarize(
    log,
    { "v2-6-1": 35000, "v3-6-1": 31000 },
    { [day() + "/session"]: 12000 },
  );
  expect(r.badges.every((b) => b.value >= b.goal)).toBe(true);
  expect(r.recordRun).toBe(100);
  expect(r.won).toBe(100);
  expect(r.totalMs).toBe(12000);
  expect(r.completed).toBe(1);
  expect(r.current).toBe(101);
  expect(r.sizes[0].average).toBe(31000);
});
test("merge keeps fastest times, distinct games and maximum progress", () => {
  const a = snapshot(),
    b = snapshot();
  a.best = { x: 15000 };
  b.best = { x: 4000, y: 2000 };
  a.unlocked = 90;
  b.unlocked = 3;
  a.activity = { a: 25 };
  b.activity = { a: 20, b: 2 };
  const merged = merge(a, b);
  expect(merged.best).toEqual({ x: 4000, y: 2000 });
  expect(merged.activity).toEqual({ a: 25, b: 2 });
  expect(merged.unlocked).toBe(90);
  expect(merge(merged, b)).toEqual(merged);
});
