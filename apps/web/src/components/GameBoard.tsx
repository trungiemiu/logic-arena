import { useEffect, useRef, useState } from "react";
import { conflict, solve, type Puzzle } from "@arena/engine";
import { Undo2, Redo2, Lightbulb, RotateCcw, Timer } from "lucide-react";
import { clock, save, read } from "../services/storage";
export type Match = {
  p: Puzzle;
  mode: string;
  help: boolean;
  city: string;
  start: number;
  saveKey: string;
  level?: number;
  date?: string;
  practice?: boolean;
};
export function GameBoard({
  match: m,
  skin,
  submit,
  busy,
  offset = 0,
  sound,
}: {
  match: Match;
  skin: string;
  submit: (cats: number[], ms: number) => void;
  busy: boolean;
  offset?: number;
  sound: boolean;
}) {
  const { p, mode, help, start, saveKey } = m,
    n = p.size,
    online = mode === "Đấu 1v1";
  const initial = () => p.regions.map((_, i) => (p.clues.includes(i) ? 2 : 0));
  const [cells, setCells] = useState<number[]>(() => read(saveKey, initial()));
  const past = useRef<number[][]>([]),
    future = useRef<number[][]>([]),
    pending = useRef(new Map<number, number>());
  const [focus, setFocus] = useState(-1),
    [ms, time] = useState(Date.now() + offset - start);
  const hints = useRef(read(saveKey + "hints", 0));
  const root = useRef<HTMLDivElement>(null);
  function cancel() {
    pending.current.forEach((t) => clearTimeout(t));
    pending.current.clear();
  }
  useEffect(() => {
    const id = setInterval(() => time(Date.now() + offset - start), 100);
    return () => {
      clearInterval(id);
      cancel();
    };
  }, [start, offset]);
  const cats = cells.flatMap((v, i) => (v === 2 ? [i] : []));
  const current = useRef(cells);
  function commit(next: number[], record = true) {
    if (record) {
      past.current.push(current.current);
      future.current = [];
    }
    current.current = next;
    setCells(next);
    save(saveKey, next);
    if (sound)
      try {
        const ctx = (audio ??= new AudioContext()),
          o = ctx.createOscillator(),
          g = ctx.createGain();
        o.frequency.value = 630;
        o.connect(g);
        g.connect(ctx.destination);
        g.gain.value = 0.045;
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.07);
        o.start();
        o.stop(ctx.currentTime + 0.08);
      } catch {
        /* optional */
      }
  }
  function move(i: number, double: boolean) {
    if (ms < 0 || busy || i < 0 || p.clues.includes(i)) return;
    const next = current.current.slice(),
      v = next[i];
    if (!double && (!help || v === 2)) return;
    next[i] = double ? (v === 2 ? 0 : 2) : 1 - v;
    commit(next);
  }
  function tap(i: number) {
    setFocus(i);
    const map = pending.current;
    if (map.has(i)) {
      clearTimeout(map.get(i));
      map.delete(i);
      move(i, true);
    } else
      map.set(
        i,
        window.setTimeout(() => {
          map.delete(i);
          move(i, false);
        }, 280),
      );
  }
  function undo(back: boolean) {
    cancel();
    const [a, b] = back ? [past, future] : [future, past],
      last = a.current.pop();
    if (last) {
      b.current.push(cells);
      commit(last, false);
    }
  }
  function hint() {
    cancel();
    const i = solve(p, 1).solutions[0].find((i) => cells[i] !== 2);
    if (i !== undefined) {
      save(saveKey + "hints", ++hints.current);
      move(i, true);
    }
  }
  const locked = ms < 0 || busy;
  return (
    <section className="boardPanel card">
      <div className="row">
        <strong>
          {mode} {m.level ? "· " + m.level : ""}
        </strong>
        <b className="timer">
          <Timer size={16} />
          {clock(Math.max(ms, 0))}
        </b>
      </div>
      <div className="row minor">
        <span>
          {n} × {n} · {p.difficulty} · {help ? "Beginner" : "Advanced"}
        </span>
        <b>
          {cats.length}/{n} {skin}
        </b>
      </div>
      {ms < 0 ? (
        <div className="count">{Math.ceil(-ms / 1000)}</div>
      ) : (
        <div
          ref={root}
          className="grid"
          style={{ gridTemplateColumns: "repeat(" + n + ",1fr)" }}
        >
          {cells.map((v, i) => {
            const r = p.regions[i],
              fixed = p.clues.includes(i),
              bad =
                help &&
                v === 2 &&
                cats.some((j) => j !== i && conflict(i, j, p));
            return (
              <button
                key={i}
                data-cell={i}
                className={
                  "cell " +
                  (bad ? "bad " : "") +
                  (fixed ? "fixed " : "") +
                  (focus === i ? "selected" : "")
                }
                style={{
                  background: colors[r],
                  fontSize: "min(" + 72 / n + "vw," + 355 / n + "px)",
                  borderTopWidth: i >= n && p.regions[i - n] !== r ? 3 : 1,
                  borderLeftWidth: i % n && p.regions[i - 1] !== r ? 3 : 1,
                  borderLeftColor:
                    i % n && p.regions[i - 1] !== r ? "#202e49" : "#fff8",
                  borderTopColor:
                    i >= n && p.regions[i - n] !== r ? "#202e49" : "#fff8",
                }}
                aria-label={
                  "Hàng " +
                  (Math.floor(i / n) + 1) +
                  ", cột " +
                  ((i % n) + 1) +
                  ", vùng " +
                  (r + 1) +
                  ", " +
                  ["trống", "đánh dấu", "biểu tượng"][v] +
                  (fixed ? ", cố định" : "") +
                  (bad ? ", lỗi" : "")
                }
                onFocus={() => setFocus(i)}
                onPointerUp={(e) => {
                  if (e.button === 0 && e.isPrimary) tap(i);
                }}
                onClick={(e) => {
                  if (e.detail === 0) move(i, true);
                }}
                onKeyDown={(e) => {
                  const delta: Record<string, number> = {
                    ArrowLeft: -1,
                    ArrowRight: 1,
                    ArrowUp: -n,
                    ArrowDown: n,
                  };
                  if (e.key in delta) {
                    e.preventDefault();
                    (
                      root.current?.children[i + delta[e.key]] as HTMLElement
                    )?.focus();
                  } else if (["Enter", " "].includes(e.key)) {
                    e.preventDefault();
                    if (!e.repeat) {
                      cancel();
                      move(i, e.key === "Enter");
                    }
                  }
                }}
              >
                {v === 2 ? skin : v ? "×" : null}
                {fixed && <small>◆</small>}
              </button>
            );
          })}
        </div>
      )}
      <div className="minor">
        {help ? "Chạm 1 lần để đánh × · " : ""}Chạm 2 lần để đặt/gỡ {skin}
      </div>
      <div className="tools">
        <button
          title="Hoàn tác"
          disabled={locked || !past.current.length}
          onClick={() => undo(true)}
        >
          <Undo2 />
        </button>
        <button
          title="Làm lại"
          disabled={locked || !future.current.length}
          onClick={() => undo(false)}
        >
          <Redo2 />
        </button>
        <button
          title="Đặt/gỡ biểu tượng"
          disabled={locked || focus < 0}
          onClick={() => {
            cancel();
            move(focus, true);
          }}
        >
          {skin}
        </button>
        {help && !online && mode !== "Hằng ngày" && (
          <button title="Gợi ý" disabled={locked} onClick={hint}>
            <Lightbulb />
          </button>
        )}
        <button
          title="Đặt lại"
          disabled={locked}
          onClick={() => {
            cancel();
            commit(initial());
          }}
        >
          <RotateCcw />
        </button>
        <button
          className="primary"
          disabled={locked}
          onClick={() => {
            cancel();
            submit(cats, ms);
          }}
        >
          Kiểm tra
        </button>
      </div>
    </section>
  );
}
let audio: AudioContext | undefined;
const colors = [
  "#ffb5a7",
  "#b1deb9",
  "#a9d4ff",
  "#ffe08d",
  "#d2bafa",
  "#88e3df",
  "#ffb9e0",
  "#deec86",
  "#ffbe7b",
  "#bccee4",
  "#e9d6bc",
  "#94aaef",
];
