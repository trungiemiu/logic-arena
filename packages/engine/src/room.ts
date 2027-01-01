import { valid, grades, type Grade, type Puzzle } from "./index";
export type Settings = { size: number; difficulty: Grade; help: boolean };
export type Player = {
  name: string;
  ready: boolean;
  score: number;
  vote: boolean;
};
export type Room = {
  code: string;
  settings: Settings;
  players: Player[];
  round: number;
  starts: number;
  winner: number;
  elapsed: number;
  puzzle: Puzzle | null;
  expires: number;
};
export type Action = {
  op: "ready" | "start" | "submit" | "vote" | "settings" | "join";
  round: number;
  name?: string;
  cats?: number[];
  settings?: Settings;
};
function clean(name?: string) {
  if (typeof name !== "string" || !name.trim() || name.length > 22)
    throw Error("Biệt danh không hợp lệ");
  return { name: name.trim(), ready: false, score: 0, vote: false };
}
export function config(s: Settings) {
  if (
    !Number.isInteger(s.size) ||
    s.size < 5 ||
    s.size > 12 ||
    !grades.includes(s.difficulty) ||
    typeof s.help !== "boolean"
  )
    throw Error("Cấu hình không hợp lệ");
  return { size: s.size, difficulty: s.difficulty, help: s.help };
}
export function createRoom(
  code: string,
  name: string,
  settings: Settings,
): Room {
  return {
    code,
    settings: config(settings),
    players: [clean(name)],
    round: 0,
    starts: 0,
    winner: -1,
    elapsed: 0,
    puzzle: null,
    expires: Date.now() + 7200000,
  };
}
export function transition(
  source: Room,
  who: number,
  a: Action,
  now: number,
  draw: (s: Settings) => Puzzle,
) {
  const r = structuredClone(source),
    ps = r.players,
    p = ps[who];
  if (now >= r.expires) throw Error("Phòng đã hết hạn");
  if (a.round !== r.round) throw Error("Ván đã thay đổi");
  if (a.op === "join" && who === 1 && !p && !r.puzzle) {
    ps.push(clean(a.name));
    return r;
  }
  if (!p) throw Error("Phòng đã đủ hai người");
  if (!r.puzzle) {
    if (a.op === "ready") p.ready = !p.ready;
    else if (a.op === "settings" && !who) {
      r.settings = config(a.settings!);
      ps.forEach((x) => (x.ready = false));
    } else if (
      a.op === "start" &&
      !who &&
      ps.length === 2 &&
      ps.every((x) => x.ready)
    ) {
      r.puzzle = draw(r.settings);
      if (r.puzzle.clues.length) throw Error("Đề 1v1 phải là bảng trống");
      r.round++;
      r.starts = now + 3000;
    } else throw Error("Cần hai người sẵn sàng");
  } else if (a.op === "submit" && now >= r.starts && r.winner === -1) {
    if (!a.cats || !valid(r.puzzle, a.cats))
      throw Error("Bảng chưa đúng, bạn thử lại nhé.");
    r.winner = who;
    r.elapsed = now - r.starts;
    p.score++;
  } else if (a.op === "vote" && r.winner !== -1) {
    p.vote = true;
    if (ps.every((x) => x.vote)) {
      ps.forEach((x) => {
        x.ready = false;
        x.vote = false;
      });
      r.puzzle = null;
      r.winner = -1;
      r.starts = 0;
      r.elapsed = 0;
    }
  } else throw Error("Ván chưa bắt đầu hoặc đã kết thúc");
  return r;
}
