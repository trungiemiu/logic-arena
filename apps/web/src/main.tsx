import { GuestForm, GuestList } from "./components/Guests";
import { UsersRound } from "lucide-react";
import { Profile } from "./components/Profile";
import { record, activityTimer } from "./services/records";
import { clearProgress } from "./services/storage";

import { Rules } from "./components/Rules";
import { useState, useEffect, useRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  Trophy,
  Swords,
  Settings2,
  Grid2X2,
  CalendarDays,
  Infinity as Loop,
  SlidersHorizontal,
  Map,
  ChevronRight,
  ArrowLeft,
  Copy,
  Check,
  Lock,
  Play,
  Globe2,
} from "lucide-react";
import { valid, grades, fingerprint, type Puzzle } from "@arena/engine";
import type { Action, Settings } from "../../../packages/engine/src/room";
import type { Live, Session } from "./services/peer";
import { GameBoard, type Match } from "./components/GameBoard";
import {
  CityReveal,
  FireworksOverlay,
  type City,
} from "./components/CityReveal";
import { bag, day, clock, read, save } from "./services/storage";
import { chapter, draw } from "./services/bank";
import "./styles.css";
let cloud: typeof import("./services/cloud") | undefined;
const modes = ["Đấu 1v1", "Chiến dịch", "Hằng ngày", "Vô tận", "Tùy chỉnh"];
const icons = [Swords, Map, CalendarDays, Loop, SlidersHorizontal];
const tips = [
  "Tạo phòng riêng hoặc nhập mã",
  "3.700 màn chơi",
  "Thử thách UTC",
  "Chơi liên tục",
  "Bảng 5–12",
];
const sizes = [5, 6, 7, 8, 9, 10, 11, 12],
  chapters = [6, 8, 10, 12],
  bases = [0, 700, 1800, 2900, 3700];
const initial = { size: 6, difficulty: "Easy", help: true } as Settings;
const prefs = {
  skin: "🐧",
  sound: true,
  background: true,
  reveal: true,
  motion: true,
};
const invite = () => location.hash.match(/^#\/room\/([A-Z2-9]{6})$/)?.[1] || "";
type Result = { match: Match; ms: number };
const dateIndex = () => Math.floor(Date.now() / 86400000) % 3700;
async function level(i: number) {
  const k = bases.findIndex((b) => b > i) - 1;
  return (await chapter(chapters[k]))[i - bases[k]];
}
async function fresh(s: Settings, used: string[]) {
  const worker = new Worker(new URL("./workers/new.ts", import.meta.url), {
    type: "module",
  });
  const p = await new Promise<Puzzle | null>((resolve) => {
    const t = setTimeout(() => resolve(null), 2600);
    worker.onmessage = (e) => {
      clearTimeout(t);
      resolve(e.data);
    };
    worker.onerror = () => {
      clearTimeout(t);
      resolve(null);
    };
    worker.postMessage({
      ...s,
      seed: crypto.getRandomValues(new Uint32Array(1))[0],
      used,
    });
  });
  worker.terminate();
  if (p) return p;
  await chapter(s.size);
  return draw(s, used);
}
function App({
  cities,
  homeCity: initialCity,
  reloadGuest,
}: {
  cities: City[];
  homeCity: string;
  reloadGuest: () => void;
}) {
  const [homeCity, setHomeCity] = useState(initialCity);
  const drawCity = () => bag(cities.map((c) => c.id));
  const [page, show] = useState(invite() ? modes[0] : "home"),
    [msg, warn] = useState(""),
    [busy, wait] = useState(false);
  const [options, opt] = useState(() => read("prefs", prefs)),
    [s, configure] = useState<Settings>(() => read("config", initial));
  const [name, nick] = useState(() => read("nickname", "")),
    [code, setCode] = useState(invite);
  const [roomAlias, setRoomAlias] = useState<string>();
  const roomName = roomAlias ?? name;
  const [live, update] = useState<Live>(),
    session = useRef<Session | null>(null);
  const [match, setMatch] = useState<Match>(),
    [result, finish] = useState<Result>();
  const [best, records] = useState<Record<string, number>>(() =>
    read("best", {}),
  );
  const [unlocked, unlock] = useState(() => read("unlocked", 1)),
    [number, num] = useState(() => read("unlocked", 1));
  const [help, assist] = useState(false),
    [count, increment] = useState(0);
  const [online, network] = useState(navigator.onLine);
  const room = live?.state,
    me = live?.who ?? 0;
  const resume = read<Match | null>("resume", null);
  const city = cities.find(
    (x) => x.id === (result?.match.city || match?.city || homeCity),
  )!;
  const toast = useRef(0);
  function tell(s: string) {
    warn(s);
    clearTimeout(toast.current);
    toast.current = window.setTimeout(() => warn(""), 4200);
  }
  useEffect(() => {
    if (page === "play" && match) return activityTimer(match.start);
  }, [page, match?.saveKey]);
  useEffect(() => {
    function failed() {
      tell("Không đủ bộ nhớ lưu tiến độ. Dữ liệu mới chỉ có trong phiên này.");
    }
    window.addEventListener("arena-storage-full", failed);
    return () => window.removeEventListener("arena-storage-full", failed);
  }, []);
  function home() {
    connecting.current++;
    session.current?.close();
    session.current = null;
    update(undefined);
    finish(undefined);
    setMatch(undefined);
    setRoomAlias(undefined);
    show("home");
    warn("");
    wait(false);
    history.replaceState(null, "", location.pathname);
  }
  useEffect(() => {
    const check = () => network(navigator.onLine);
    const route = () => {
      const code = invite();
      home();
      if (code) {
        setCode(code);
        show(modes[0]);
      }
    };
    window.addEventListener("online", check);
    window.addEventListener("offline", check);
    window.addEventListener("hashchange", route);
    return () => {
      window.removeEventListener("online", check);
      window.removeEventListener("offline", check);
      window.removeEventListener("hashchange", route);
    };
  }, []);
  function change(o: Partial<typeof prefs>) {
    const next = { ...options, ...o };
    opt(next);
    save("prefs", next);
  }
  function setting(next: Settings) {
    configure(next);
    save("config", next);
  }
  async function task(fn: () => Promise<void>) {
    wait(true);
    try {
      await fn();
    } catch (e) {
      tell((e as Error).message);
    } finally {
      wait(false);
    }
  }
  function begin(m: Match) {
    setHomeCity(m.city);
    setMatch(m);
    finish(undefined);
    show("play");
    if (m.mode !== modes[0]) {
      save("resume", m);
      if (m.date) save("daily-" + m.date, m);
    }
  }
  function solo(
    p: Puzzle,
    mode: string,
    assisted: boolean,
    l?: number,
    date?: string,
  ) {
    const start = Date.now();
    begin({
      p,
      mode,
      help: assisted,
      city: drawCity(),
      start,
      saveKey: "board-" + start,
      level: l,
      date,
      practice: !!date && !!best[date],
    });
  }
  function campaign(i: number) {
    task(async () => {
      const p = await level(i - 1);
      solo(p, modes[1], p.difficulty === "Easy" || help, i);
    });
  }
  function another(mode: string) {
    task(async () => {
      const used = read<string[]>("used", []),
        p = await fresh(s, used);
      save("used", [...used, p.id, fingerprint(p)].slice(-300));
      solo(p, mode, s.help);
    });
  }
  function submit(cats: number[], ms: number) {
    if (room) {
      send("submit", { cats });
      return;
    }
    const m = match!;
    if (!valid(m.p, cats)) {
      tell("Bảng chưa đúng, bạn thử lại nhé.");
      return;
    }
    const key =
      m.date ||
      (m.level ? m.p.id : m.mode + "-" + m.p.size + m.p.difficulty + m.help);
    record(m, ms);
    if (!m.practice) {
      const times = { ...best, [key]: Math.min(ms, best[key] ?? Infinity) };
      save("best", times);
      records(times);
      save("done-" + key, {
        schemaVersion: 1,
        completedAt: Date.now(),
        puzzleId: m.p.id,
        elapsedMillis: ms,
        hintsUsed: read(m.saveKey + "hints", 0),
      });
    }
    if (m.level) {
      const next = Math.min(3700, Math.max(unlocked, m.level + 1));
      save("unlocked", next);
      unlock(next);
      num(next);
    }
    if (m.mode === modes[3]) {
      increment(count + 1);
      save("streak", Math.max(count + 1, read("streak", 0)));
    }
    if (m.date) save("daily-" + m.date, null);
    save("resume", null);
    save(m.saveKey, null);
    finish({ match: m, ms });
    show("result");
  }
  const connecting = useRef(0);
  async function connect(host: boolean, rejoin = false) {
    if (!roomName.trim()) return tell("Nhập biệt danh trước nhé.");
    if (!host && !/^[A-HJ-NP-Z2-9]{6}$/.test(code))
      return tell("Mã phòng gồm 6 ký tự.");
    session.current?.close();
    wait(true);

    const attempt = ++connecting.current;
    const fail = (message: string) => {
      if (connecting.current === attempt) {
        wait(false);
        tell(message);
      }
    };
    try {
      const transport =
        (import.meta.env.VITE_FIREBASE_PROJECT_ID &&
          import.meta.env.VITE_FIREBASE_ROOMS === "true") ||
        (import.meta.env.DEV && import.meta.env.VITE_USE_EMULATORS === "true")
          ? await import("./services/firebase")
          : await import("./services/peer");
      const id = host && !rejoin ? transport.makeCode() : code;
      setCode(id);
      const receive = (l: Live) => {
        if (connecting.current !== attempt) return;
        wait(false);
        warn("");
        update(l);
        const r = l.state;
        history.replaceState(null, "", "#/room/" + id);
        if (!r.puzzle) {
          setMatch(undefined);
          finish(undefined);
          show("lobby");
          return;
        }
        const key = "race-" + id + "-" + r.starts + "-" + l.who;
        const m: Match = {
          p: r.puzzle,
          mode: modes[0],
          help: r.settings.help,
          city: read(key + "city", "") || drawCity(),
          start: r.starts,
          saveKey: key,
        };
        save(key + "city", m.city);
        setHomeCity(m.city);
        setMatch(m);
        if (r.winner >= 0) {
          record(m, r.elapsed, {
            won: r.winner === l.who,
            opponent: r.players[1 - l.who].name,
          });
          finish({ match: m, ms: r.elapsed });
          show("result");
        } else show("play");
      };
      const handle = await transport.connect(
        id,
        host,
        roomName.trim(),
        s,
        receive,
        fail,
      );
      if (connecting.current === attempt) session.current = handle;
      else handle.close();
    } catch (e) {
      fail((e as Error).message);
    }
  }
  function send(op: Action["op"], data: Partial<Action> = {}) {
    if (!room || busy) return;
    wait(true);
    session.current?.send({ op, round: room.round, ...data });
    setTimeout(() => wait(false), 2500);
  }
  let streak = 0;
  for (let i = best[day()] ? 0 : 1; best[day(-i)]; i++) streak++;
  const settings = (cfg: Settings, set: (s: Settings) => void) => (
    <div className="fields">
      <label>
        Kích thước
        <select
          value={cfg.size}
          onChange={(e) => set({ ...cfg, size: +e.target.value })}
        >
          {sizes.map((n) => (
            <option key={n} value={n}>
              {n} × {n}
            </option>
          ))}
        </select>
      </label>
      <label>
        Độ khó
        <select
          value={cfg.difficulty}
          onChange={(e) =>
            set({
              ...cfg,
              difficulty: e.target.value as Settings["difficulty"],
              help: e.target.value === "Easy",
            })
          }
        >
          {grades.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={cfg.help}
          onChange={() => set({ ...cfg, help: !cfg.help })}
        />{" "}
        Beginner · Đánh dấu ×
      </label>
    </div>
  );
  const picker = useRef<HTMLDivElement>(null);
  const skins = (
    <div className="skins" role="group" aria-label="Chọn biểu tượng">
      {["🐧", "🐱", "🐶", "🐰", "🦊", "🐼", "❤️", "⭐", "🌙", "🌸", "🌍"].map(
        (x, i) => (
          <button
            key={x}
            aria-label={
              [
                "Chim cánh cụt",
                "Mèo",
                "Chó",
                "Thỏ",
                "Cáo",
                "Gấu trúc",
                "Trái tim",
                "Ngôi sao",
                "Mặt trăng",
                "Hoa",
                "Trái đất",
              ][i]
            }
            aria-pressed={x === options.skin}
            onClick={() => {
              change({ skin: x });
              picker.current?.hidePopover();
            }}
          >
            {x}
          </button>
        ),
      )}
    </div>
  );
  const primary = (label: string, fn: () => void, disabled = false) => (
    <button className="primary wide" disabled={busy || disabled} onClick={fn}>
      {label}
      <ChevronRight size={18} />
    </button>
  );
  const status = room && (
    <div className="players">
      {[0, 1].map((i) => {
        const p = room.players[i];
        return (
          <div key={i}>
            <b>
              {p?.name || "Chờ bạn…"} {i === me ? "(bạn)" : ""}
            </b>
            <small>
              {p
                ? room.puzzle
                  ? p.score + " điểm"
                  : p.ready
                    ? "✓ Sẵn sàng"
                    : "Đang chờ"
                : "Chưa tham gia"}
            </small>
          </div>
        );
      })}
    </div>
  );
  function panel(title: string, content: ReactNode) {
    return (
      <section className="card stack">
        <h2>{title}</h2>
        {content}
      </section>
    );
  }
  const user = cloud?.displayName();
  if (!name.trim() && !user)
    return (
      <>
        <CityReveal city={city} visible={options.background} result={false} />
        <main>
          <GuestForm first done={() => nick(read("nickname", ""))} />
        </main>
        {msg && <aside role="alert">{msg}</aside>}
      </>
    );
  const front = page === "home",
    m = result?.match;
  return (
    <>
      <CityReveal
        city={city}
        visible={result ? options.reveal : options.background}
        result={!!result}
      />
      <header>
        <button
          className="brand"
          onClick={() => {
            if (!room || confirm("Rời phòng hiện tại?")) {
              connecting.current++;
              home();
            }
          }}
        >
          {front ? <Grid2X2 /> : <ArrowLeft />}
          {front ? "Logic Arena" : "Trang chủ"}
        </button>
        <nav>
          {!online && <span>Ngoại tuyến</span>}
          {front && (
            <>
              <button
                title="Kỷ lục"
                aria-label="Kỷ lục"
                className="trophy"
                onClick={() => show("profile")}
              >
                <Trophy />
              </button>
              <Rules skin={options.skin} onStart={() => campaign(unlocked)} />
              <button title="Cài đặt" onClick={() => show("settings")}>
                <Settings2 />
              </button>
            </>
          )}
        </nav>
      </header>
      <main className={front ? "welcome" : result ? "won" : ""}>
        {front && (
          <>
            <div className="hero">
              <div className="eyebrow">
                <Globe2 size={16} /> WORLD TOUR &nbsp; / &nbsp; 100 THÀNH PHỐ
              </div>
              <h1>
                Logic <br />
                <em>Arena</em>
                <span>✦</span>
              </h1>
              <button
                className="greeting"
                title={user ? "Hồ sơ" : "Chuyển hồ sơ"}
                onClick={() => show(user ? "profile" : "guests")}
              >
                <span>
                  {options.skin} Xin chào, {name || user}!
                </span>
                <UsersRound size={17} />
              </button>
            </div>
            <section className="card menu">
              <div className="row">
                <h2>Chọn chế độ</h2>
                <button
                  className="avatar"
                  aria-label="Chọn biểu tượng"
                  title="Chọn biểu tượng"
                  popoverTarget="skin-picker"
                >
                  {options.skin}
                </button>
                <div
                  ref={picker}
                  id="skin-picker"
                  className="choose"
                  popover="auto"
                >
                  <div className="row">
                    <b>Chọn biểu tượng</b>
                    <button
                      aria-label="Đóng"
                      popoverTarget="skin-picker"
                      popoverTargetAction="hide"
                    >
                      ×
                    </button>
                  </div>
                  {skins}
                </div>
              </div>
              {resume && (!resume.date || resume.date === day()) && (
                <button className="continue" onClick={() => begin(resume)}>
                  <Play size={16} /> Tiếp tục · {resume.mode}
                </button>
              )}
              <div className="modes">
                {modes.map((x, i) => {
                  const Icon = icons[i];
                  return (
                    <button
                      key={x}
                      className={"mode m" + i}
                      onClick={() => {
                        show(x);
                        if (i === 3) increment(0);
                      }}
                    >
                      <span>
                        <Icon />
                      </span>
                      <div>
                        <b>{x}</b>
                        <small>{tips[i]}</small>
                      </div>
                      {i === 0 && <ChevronRight />}
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        )}
        {page === modes[0] &&
          panel(
            "Đấu 1v1",
            <>
              <label>
                Biệt danh
                <input
                  maxLength={22}
                  value={roomName}
                  onChange={(e) => setRoomAlias(e.target.value)}
                  placeholder="Tên của bạn"
                />
              </label>
              <div className="join">
                <input
                  aria-label="Mã phòng"
                  placeholder="Mã phòng"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase().trim())}
                />
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => connect(false)}
                >
                  Vào phòng
                </button>
              </div>
              {code &&
                read("peer-" + code, null) &&
                primary("Kết nối lại với tư cách chủ phòng", () =>
                  connect(true, true),
                )}
              <div className="divider">hoặc tạo phòng riêng</div>
              {settings(s, setting)}
              {primary(busy ? "Đang kết nối…" : "Tạo phòng riêng", () =>
                connect(true),
              )}
              <small>
                Hai người bắt đầu với cùng một bảng trống. Chỉ chia sẻ mã với
                người bạn muốn mời. Giữ tab mở trong suốt trận.
              </small>
            </>,
          )}
        {page === "lobby" &&
          room &&
          panel(
            "Phòng riêng",
            <>
              <button
                className="code"
                title="Sao chép liên kết"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(location.href);
                    tell("Đã sao chép link mời");
                  } catch {
                    prompt("Link mời", location.href);
                  }
                }}
              >
                {room.code}
                <Copy size={20} />
              </button>
              <small>Chạm mã để sao chép link mời</small>
              {status}
              {me === 0 ? (
                settings(room.settings, (next) =>
                  task(async () => {
                    await chapter(next.size);
                    send("settings", { settings: next });
                  }),
                )
              ) : (
                <p>
                  {room.settings.size} × {room.settings.size} ·{" "}
                  {room.settings.difficulty} ·{" "}
                  {room.settings.help ? "Beginner" : "Advanced"}
                </p>
              )}
              <button disabled={busy} onClick={() => send("ready")}>
                {room.players[me].ready ? (
                  <>
                    <Check /> Hủy sẵn sàng
                  </>
                ) : (
                  "Sẵn sàng"
                )}
              </button>
              {me === 0 &&
                primary(
                  "Bắt đầu",
                  () => send("start"),
                  !live?.connected ||
                    room.players.length < 2 ||
                    !room.players.every((p) => p.ready),
                )}
            </>,
          )}
        {page === modes[1] &&
          panel(
            "Chiến dịch",
            <>
              <div className="row">
                Đã mở {unlocked} / 3.700{" "}
                <span>
                  {
                    new Set(
                      Object.keys(best)
                        .filter((k) => /^v[123]-/.test(k))
                        .map((k) => k.slice(3)),
                    ).size
                  }{" "}
                  ✓
                </span>
              </div>
              <div className="tools">
                {chapters.map((n, i) => (
                  <button
                    key={n}
                    disabled={bases[i] >= unlocked}
                    onClick={() => num(bases[i] + 1)}
                  >
                    {n}×{n}
                    {bases[i] >= unlocked && <Lock size={12} />}
                  </button>
                ))}
              </div>
              <div className="levels">
                {Array.from(
                  { length: 20 },
                  (_, i) => Math.floor((number - 1) / 20) * 20 + 1 + i,
                ).map((k) => (
                  <button
                    key={k}
                    aria-pressed={number === k}
                    disabled={k > unlocked}
                    onClick={() => num(k)}
                  >
                    {k}
                  </button>
                ))}
              </div>
              <div className="row">
                <button
                  disabled={number <= 20}
                  onClick={() => num(number - 20)}
                >
                  Trước
                </button>
                <button onClick={() => num(unlocked)}>Mới nhất</button>
                <button
                  disabled={Math.ceil(number / 20) * 20 >= unlocked}
                  onClick={() => num(Math.min(unlocked, number + 20))}
                >
                  Sau
                </button>
              </div>
              {(() => {
                const i = bases.findIndex((x) => x >= number) - 1,
                  local = number - bases[i],
                  clues =
                    local <= 10 ? 3 : local <= 30 ? 2 : local <= 60 ? 1 : 0,
                  t = best["v3-" + chapters[i] + "-" + local];
                return (
                  <small>
                    {t ? "Kỷ lục " + clock(t) : "Chưa có kỷ lục"} ·{" "}
                    {clues ? (
                      <>
                        {clues} {options.skin} đặt sẵn
                      </>
                    ) : (
                      "Bảng trống"
                    )}
                  </small>
                );
              })()}
              <label className="check">
                <input
                  type="checkbox"
                  checked={help}
                  onChange={() => assist(!help)}
                />{" "}
                Bật Beginner cả ở màn khó
              </label>
              {primary("Chơi màn " + number, () => campaign(number))}
            </>,
          )}
        {page === modes[2] &&
          panel(
            "Thử thách hằng ngày",
            <>
              <b>
                {day()} UTC · Chuỗi {streak} ngày
              </b>
              <small>
                Đổi đề lúc{" "}
                {new Date(day(1) + "T00:00Z").toLocaleTimeString("vi")} giờ địa
                phương · Không gợi ý
              </small>
              {Object.keys(best)
                .filter((k) => /^\d{4}-/.test(k))
                .sort()
                .reverse()
                .slice(0, 7)
                .map((k) => (
                  <div key={k} className="row">
                    {k}
                    <b>{clock(best[k])}</b>
                  </div>
                ))}
              {primary(best[day()] ? "Luyện tập" : "Bắt đầu", () =>
                task(async () => {
                  const d = day(),
                    saved = read<Match | null>("daily-" + d, null);
                  if (saved) begin(saved);
                  else
                    solo(
                      await level(dateIndex()),
                      modes[2],
                      false,
                      undefined,
                      d,
                    );
                }),
              )}
            </>,
          )}
        {[modes[3], modes[4]].includes(page) &&
          panel(
            page,
            <>
              {settings(s, setting)}
              {skins}
              <small>
                {page === modes[3]
                  ? "Chuỗi tốt nhất · " + read("streak", 0)
                  : "Kỷ lục · " +
                    (best[page + "-" + s.size + s.difficulty + s.help]
                      ? clock(best[page + "-" + s.size + s.difficulty + s.help])
                      : "—")}
              </small>
              {primary("Bắt đầu", () => another(page))}
            </>,
          )}
        {page === "guests" && !user && <GuestList done={reloadGuest} />}
        {page === "profile" && (
          <Profile
            cities={cities}
            skin={options.skin}
            name={name}
            rename={nick}
            switchGuest={() => show("guests")}
            cloud={cloud}
          />
        )}
        {page === "settings" &&
          panel(
            "Cài đặt",
            <>
              {skins}
              {(["sound", "background", "reveal", "motion"] as const).map(
                (k, i) => (
                  <label key={k} className="check">
                    <input
                      type="checkbox"
                      checked={options[k]}
                      onChange={() => change({ [k]: !options[k] })}
                    />
                    {["Âm thanh", "Ảnh nền", "Ảnh khi kết thúc", "Pháo hoa"][i]}
                  </label>
                ),
              )}
              <button
                onClick={() => {
                  if (
                    confirm(
                      cloud?.displayName()
                        ? "Xóa bản lưu trên thiết bị này? Dữ liệu đã đồng bộ sẽ được tải lại."
                        : "Xóa tiến độ và cài đặt của hồ sơ đang chọn? Các hồ sơ khác vẫn được giữ.",
                    )
                  ) {
                    clearProgress();
                    location.reload();
                  }
                }}
              >
                Xóa tiến độ
              </button>
            </>,
          )}
        {page === "play" && match && (
          <div className="game">
            <Rules compact skin={options.skin} />
            {status}
            {live && !live.connected && <strong>Đang chờ kết nối lại…</strong>}
            <GameBoard
              key={match.saveKey}
              match={match}
              offset={live?.offset}
              sound={options.sound}
              skin={options.skin}
              submit={submit}
              busy={busy || (!!live && !live.connected)}
            />
          </div>
        )}
        {result && m && (
          <>
            {options.motion && <FireworksOverlay id={m.saveKey} />}
            {panel(
              room
                ? room.winner === me
                  ? "Bạn thắng!"
                  : "Bạn thua"
                : "Hoàn thành!",
              <>
                <b>
                  {room
                    ? room.players[room.winner].name + " thắng · "
                    : m.practice
                      ? "Luyện tập · "
                      : m.mode + " · "}
                  {clock(result.ms)}
                </b>
                {(!room || room.winner === me) && !m.practice && (
                  <small>📷 {city.city} · Đã lưu vào album</small>
                )}
                {status}
                {room ? (
                  primary(
                    room.players[me].vote ? "Chờ đối thủ…" : "Đấu lại",
                    () => send("vote"),
                    room.players[me].vote,
                  )
                ) : (
                  <>
                    {m.level &&
                      m.level < 3700 &&
                      primary("Màn tiếp theo", () => campaign(m.level! + 1))}
                    {m.mode === modes[3] && <small>Chuỗi {count} màn</small>}
                    {[modes[3], modes[4]].includes(m.mode) &&
                      primary("Đề mới", () => another(m.mode))}
                    <button
                      onClick={() => solo(m.p, m.mode, m.help, m.level, m.date)}
                    >
                      {m.date ? "Luyện tập" : "Chơi lại"}
                    </button>
                  </>
                )}
                <button onClick={home}>Trang chủ</button>
              </>,
            )}
          </>
        )}
      </main>
      {msg && <aside role="alert">{msg}</aside>}
    </>
  );
}
function Game({ cities }: { cities: City[] }) {
  const [session, setSession] = useState(() => ({
    key: 0,
    city: bag(cities.map((c) => c.id)),
  }));
  return (
    <App
      cities={cities}
      key={session.key}
      homeCity={session.city}
      reloadGuest={() =>
        setSession({ key: session.key + 1, city: bag(cities.map((c) => c.id)) })
      }
    />
  );
}
const root = createRoot(document.getElementById("root")!);
fetch("./backgrounds/manifest.json")
  .then((r) => r.json())
  .then(async (cities: City[]) => {
    if (
      import.meta.env.VITE_FIREBASE_PROJECT_ID ||
      (import.meta.env.DEV && import.meta.env.VITE_USE_EMULATORS === "true")
    ) {
      try {
        cloud = await import("./services/cloud");
        await cloud.boot();
      } catch {
        cloud = undefined;
      }
    }
    return cities;
  })
  .then((cities: City[]) => root.render(<Game cities={cities} />))
  .catch(() =>
    root.render(
      <button onClick={() => location.reload()}>
        Không tải được dữ liệu · Thử lại
      </button>,
    ),
  );
