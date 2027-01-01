import { test, expect } from "vitest";
import { bag } from "../../../apps/web/src/services/storage";
test("all cities appear once per cycle and recent cities stay out of the next draws", () => {
  const cities = Array.from({ length: 100 }, (_, i) => "city-" + i);
  const draws = Array.from({ length: 300 }, () => bag(cities));
  for (let i = 0; i < 300; i += 100)
    expect(new Set(draws.slice(i, i + 100))).toEqual(new Set(cities));
  for (let i = 1; i < 300; i++)
    expect(draws.slice(Math.max(0, i - 15), i)).not.toContain(draws[i]);
});
