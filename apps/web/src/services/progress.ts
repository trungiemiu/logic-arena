import { day, read, save } from "./storage";
import type { Activity, History } from "./records";
import type { Match } from "../components/GameBoard";

type Saved = { match: Match; cells: number[] | null; hints: number };
function board(key: string): Saved | null {
  const match = read<Match | null>(key, null);
  if (!match) return null;
  return {
    match,
    cells: read(match.saveKey, null),
    hints: read(match.saveKey + "hints", 0),
  };
}
export function snapshot() {
  return {
    best: read<Record<string, number>>("best", {}),
    unlocked: read("unlocked", 1),
    streak: read("streak", 0),
    history: read<History>("history", {}),
    activity: read<Activity>("activity", {}),
    settings: {
      at: read("settingsAt", 0),
      prefs: read("prefs", null),
      config: read("config", null),
      nickname: read("nickname", ""),
    },
    current: {
      at: read("boardAt", 0),
      resume: board("resume"),
      daily: board("daily-" + day()),
    },
  };
}
export type Progress = ReturnType<typeof snapshot>;
export function merge(a: Progress, b: Progress): Progress {
  const best = { ...a.best };
  for (const [k, t] of Object.entries(b.best))
    best[k] = Math.min(t, best[k] ?? Infinity);
  const activity = { ...a.activity };
  for (const [k, t] of Object.entries(b.activity))
    activity[k] = Math.max(t, activity[k] ?? 0);
  const history = { ...a.history, ...b.history };
  const current = { ...(a.current.at > b.current.at ? a.current : b.current) };
  if (current.resume && history[current.resume.match.saveKey])
    current.resume = null;
  if (
    current.daily &&
    (current.daily.match.date !== day() || history[current.daily.match.saveKey])
  )
    current.daily = null;
  return {
    best,
    activity,
    history,
    unlocked: Math.max(a.unlocked, b.unlocked),
    streak: Math.max(a.streak, b.streak),
    settings: a.settings.at > b.settings.at ? a.settings : b.settings,
    current,
  };
}
export function restore(p: Progress) {
  for (const key of [
    "best",
    "history",
    "unlocked",
    "streak",
    "activity",
  ] as const)
    save(key, p[key]);
  if (p.settings.at >= read("settingsAt", 0)) {
    save("settingsAt", p.settings.at);
    for (const key of ["nickname", "prefs", "config"] as const)
      save(key, p.settings[key]);
  }
  if (p.current.at >= read("boardAt", 0)) {
    save("boardAt", p.current.at);
    for (const key of ["resume", "daily"] as const) {
      const state = p.current[key];
      save(key === "resume" ? key : key + "-" + day(), state?.match ?? null);
      if (state && /^board-\d+$/.test(state.match.saveKey)) {
        save(state.match.saveKey, state.cells);
        save(state.match.saveKey + "hints", state.hints);
      }
    }
  }
}
