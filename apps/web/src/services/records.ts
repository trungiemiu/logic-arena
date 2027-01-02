import { read, save, day } from "./storage";
import type { Match } from "../components/GameBoard";

export type Entry = {
  at: number;
  ms: number;
  size: number;
  city: string;
  expert: boolean;
  puzzle: string;
  level?: number;
  opponent?: string;
  won?: boolean;
};
export type History = Record<string, Entry>;
export function record(
  m: Match,
  ms: number,
  race?: { won: boolean; opponent: string },
) {
  const log = read<History>("history", {});
  if (log[m.saveKey] || m.practice) return;
  log[m.saveKey] = {
    at: race ? m.start + ms : Date.now(),
    ms: Math.max(1, Math.round(ms)),
    city: m.city,
    size: m.p.size,
    expert: m.p.difficulty === "Expert",
    puzzle: m.p.id,
    level: m.level,
    ...race,
  };
  save("history", log);
}

export type Activity = Record<string, number>;
export function activityTimer(start: number) {
  let last = Date.now();
  const id = crypto.randomUUID();
  function tick() {
    const now = Date.now(),
      delta = Math.min(15000, now - Math.max(last, start));
    last = now;
    if (delta <= 0) return;
    const activity = read<Activity>("activity", {});
    const key = day() + "/" + id;
    activity[key] = (activity[key] || 0) + delta;
    save("activity", activity);
  }
  let active = !document.hidden;
  function visibility() {
    if (active) tick();
    last = Date.now();
    active = !document.hidden;
  }
  document.addEventListener("visibilitychange", visibility);
  const timer = setInterval(() => {
    if (active) tick();
  }, 10000);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", visibility);
    if (active) tick();
  };
}

export function summarize(
  log: History,
  best: Record<string, number>,
  activity: Activity,
) {
  const all = Object.values(log).sort((a, b) => a.at - b.at);
  const wins = all.filter((x) => x.won !== false);
  const races = all.filter((x) => x.won !== undefined);
  const cities = new Set(wins.map((x) => x.city));
  const experts = new Set(wins.filter((x) => x.expert).map((x) => x.puzzle))
    .size;
  const completed = new Map<string, number>();
  const times = new Map<number, number[]>();
  const days = new Set(Object.keys(activity).map((k) => k.split("/")[0]));
  // Old clients kept one personal best per level, not full replay logs.
  for (const [key, ms] of Object.entries(best)) {
    const level = /^v\d+-(\d+)-(\d+)$/.exec(key);
    if (level) {
      const id = level[1] + "-" + level[2];
      completed.set(id, Math.min(ms, completed.get(id) ?? Infinity));
    } else if (/^\d{4}-\d\d-\d\d$/.test(key)) days.add(key);
  }
  const played = new Set<string>();
  for (const entry of wins) {
    if (entry.level) played.add(entry.puzzle.replace(/^v\d+-/, ""));
    const values = times.get(entry.size) ?? [];
    values.push(entry.ms);
    times.set(entry.size, values);
  }
  for (const [id, ms] of completed)
    if (!played.has(id)) {
      const n = Number(id.split("-")[0]);
      times.set(n, [...(times.get(n) ?? []), ms]);
    }
  for (const entry of all)
    days.add(new Date(entry.at).toISOString().slice(0, 10));
  let current = 0;
  for (let i = days.has(day()) ? 0 : 1; days.has(day(-i)); i++) current++;
  let longest = 0,
    run = 0,
    prev = 0;
  for (const date of [...days].sort()) {
    const stamp = Date.parse(date);
    run = stamp - prev === 86400000 ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = stamp;
  }
  let sequence = 0,
    recordRun = 0,
    won = 0,
    fastRace = Infinity;
  const opponents = new Map<string, Entry[]>();
  for (const race of races) {
    if (race.won) {
      won++;
      sequence++;
      fastRace = Math.min(fastRace, race.ms);
    } else sequence = 0;
    recordRun = Math.max(sequence, recordRun);
    const name = race.opponent!;
    if (!opponents.has(name)) opponents.set(name, []);
    opponents.get(name)!.push(race);
  }
  const fastest = [...Object.values(best), ...wins.map((e) => e.ms)].reduce(
    (t, x) => Math.min(t, x),
    Infinity,
  );
  const badges = [
    {
      icon: "🐣",
      title: "Khởi đầu",
      text: "Giải màn đầu tiên",
      value: Number(wins.length > 0 || Object.keys(best).length > 0),
      goal: 1,
    },
    {
      icon: "⚡",
      title: "Tia chớp",
      text: "Giải một màn dưới 30 giây",
      value: Number(fastest < 30000),
      goal: 1,
    },
    {
      icon: "🔥",
      title: "Bền bỉ",
      text: "Chơi 7 ngày liên tiếp",
      value: longest,
      goal: 7,
    },
    {
      icon: "🧠",
      title: "Bậc thầy",
      text: "Giải 100 đề Expert khác nhau",
      value: experts,
      goal: 100,
    },
    {
      icon: "🌍",
      title: "Nhà du hành",
      text: "Mở khóa 100 thành phố",
      value: cities.size,
      goal: 100,
    },
    {
      icon: "👑",
      title: "Nhà vô địch",
      text: "Thắng 10 trận 1v1 liên tiếp",
      value: recordRun,
      goal: 10,
    },
  ];
  const sizes = [6, 8, 10, 12].map((n, i) => {
    const values = times.get(n) ?? [];
    return {
      n,
      done: [...completed.keys()].filter((k) => k.startsWith(n + "-")).length,
      total: [700, 1100, 1100, 800][i],
      fastest: values.reduce((a, b) => Math.min(a, b), Infinity),
      average: values.length
        ? values.reduce((a, b) => a + b, 0) / values.length
        : Infinity,
    };
  });
  return {
    completed: completed.size,
    totalMs: Object.values(activity).reduce((sum, x) => sum + x, 0),
    fastest,
    current,
    longest,
    cities,
    badges,
    sizes,
    recordRun,
    won,
    fastRace,
    races,
    opponents,
  };
}
