import { test, expect } from "vitest";
import {
  createRoom,
  transition,
  type Action,
} from "../../packages/engine/src/room";
import { solve, type Puzzle } from "../../packages/engine/src/index";
import bank from "../../apps/web/public/bank/6.json";
test("private room, countdown, validation, one winner, mutual rematch", () => {
  let r = createRoom("ABCDEF", "An", {
    size: 6,
    difficulty: "Easy",
    help: true,
  });
  const play = (who: number, op: Action["op"], cats?: number[], now = 4000) => {
    r = transition(
      r,
      who,
      { round: r.round, op, name: "B", cats },
      now,
      () => bank.find((p) => !p.clues.length) as Puzzle,
    );
  };
  play(1, "join");
  expect(() => play(1, "join")).toThrow();
  expect(() => play(1, "start")).toThrow();
  play(0, "ready");
  play(1, "ready");
  play(0, "start");
  const cats = solve(r.puzzle!).solutions[0];
  expect(() => play(0, "submit", cats)).toThrow();
  expect(() => play(1, "submit", [1], 8000)).toThrow();
  play(1, "submit", cats, 8200);
  expect(() => play(0, "submit", cats, 8200)).toThrow();
  expect(r.players.map((p) => p.score)).toEqual([0, 1]);
  play(0, "vote");
  expect(r.puzzle).toBeTruthy();
  play(1, "vote");
  expect(r.puzzle).toBeNull();
});
