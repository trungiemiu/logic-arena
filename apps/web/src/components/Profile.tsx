import { nameError } from "../services/guests";
import { useState, useEffect, useRef } from "react";
import {
  LockKeyhole,
  Check,
  ChevronRight,
  X,
  Medal,
  MapPinned,
  Trophy,
  Swords,
  UserRound,
} from "lucide-react";
import { read, save, clock } from "../services/storage";
import { summarize, type History, type Activity } from "../services/records";
import type { City } from "./CityReveal";
import "./profile.css";
type Cloud = typeof import("../services/cloud");
const tabs = ["Kỷ lục", "1v1", "Huy hiệu", "Album", "Hồ sơ"];
const icons = [Trophy, Swords, Medal, MapPinned, UserRound];
const showTime = (ms: number) =>
  Number.isFinite(ms)
    ? clock(Math.max(1000, Math.round(ms / 1000) * 1000))
    : "—";
function duration(ms: number) {
  if (ms > 0 && ms < 1000) return "<1s";
  const h = Math.floor(ms / 3600000),
    m = Math.floor(ms / 60000) % 60;
  return h
    ? h + "g " + m + "p"
    : m
      ? m + "p " + (Math.floor(ms / 1000) % 60) + "s"
      : Math.floor(ms / 1000) + "s";
}
function Stats({ items }: { items: [string, string | number][] }) {
  return (
    <div className="metrics">
      {items.map(([label, value]) => (
        <div key={label}>
          <small>{label}</small>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}
function Album({ cities, opened }: { cities: City[]; opened: Set<string> }) {
  const [page, setPage] = useState(0),
    [selected, select] = useState<City>();
  const dialog = useRef<HTMLDialogElement>(null);
  const sorted = [...cities].sort(
    (a, b) => Number(opened.has(b.id)) - Number(opened.has(a.id)),
  );
  return (
    <>
      <div className="row">
        <h3>Album thành phố</h3>
        <b>
          {opened.size} / {cities.length}
        </b>
      </div>
      <small>
        Thắng một ván để mở ảnh nền của ván đó. Chạm vào ảnh đã mở để xem lớn.
      </small>
      <div className="album">
        {sorted.slice(page * 12, page * 12 + 12).map((c) => {
          const locked = !opened.has(c.id);
          return (
            <button
              key={c.id}
              disabled={locked}
              aria-label={c.city + (locked ? " · Chưa mở" : "")}
              onClick={() => {
                select(c);
                dialog.current?.showModal();
              }}
            >
              <img
                alt=""
                loading="lazy"
                src={"./backgrounds/" + c.mobile.path}
              />
              {locked && <LockKeyhole size={18} />}
              <span>{c.city}</span>
            </button>
          );
        })}
      </div>
      <div className="row pages">
        <button disabled={!page} onClick={() => setPage(page - 1)}>
          Trước
        </button>
        <small>
          {page + 1} / {Math.ceil(cities.length / 12)}
        </small>
        <button
          disabled={(page + 1) * 12 >= cities.length}
          onClick={() => setPage(page + 1)}
        >
          Sau
        </button>
      </div>
      <dialog
        ref={dialog}
        className="postcard"
        onClose={() => select(undefined)}
        aria-label="Ảnh thành phố"
      >
        {selected && (
          <>
            <div className="row">
              <b>
                {selected.city} · {selected.country}
              </b>
              <button
                aria-label="Đóng ảnh"
                onClick={() => dialog.current?.close()}
              >
                <X size={18} />
              </button>
            </div>
            <img
              alt={selected.alt}
              src={"./backgrounds/" + selected.desktop.path}
            />
            <small>
              <a href={selected.source} target="_blank" rel="noreferrer">
                {selected.attribution}
              </a>{" "}
              ·{" "}
              <a
                href={selected.licenseUrl || selected.source}
                target="_blank"
                rel="noreferrer"
              >
                {selected.license}
              </a>
            </small>
          </>
        )}
      </dialog>
    </>
  );
}
export function Profile({
  cities,
  skin,
  name,
  rename,
  switchGuest,
  cloud,
}: {
  cities: City[];
  skin: string;
  name: string;
  rename: (s: string) => void;
  switchGuest: () => void;
  cloud?: Cloud;
}) {
  const [tab, setTab] = useState(0),
    [alias, edit] = useState(name),
    [message, notify] = useState(""),
    [waiting, wait] = useState(false);
  const [status, setStatus] = useState(cloud?.status());
  useEffect(() => {
    if (!cloud) return;
    const t = setInterval(() => setStatus(cloud.status()), 500);
    return () => clearInterval(t);
  }, [cloud]);
  const user = cloud?.displayName();
  const s = summarize(
    read<History>("history", {}),
    read("best", {}),
    read<Activity>("activity", {}),
  );
  const earned = s.badges.filter((b) => b.value >= b.goal).length;
  async function action(fn: () => Promise<void>) {
    wait(true);
    notify("");
    try {
      await fn();
    } catch {
      notify(
        "Không thể kết nối Google. Tiến độ trên máy vẫn được giữ. Bạn có thể thử lại.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <section className="card profile">
      <div className="identity">
        <span>{skin}</span>
        <div>
          <h2>{name || user || "Người chơi"}</h2>
          <small>
            {user ? user + " · " + status : "Khách · Lưu trên thiết bị"}
          </small>
        </div>
        <button aria-label="Chỉnh sửa hồ sơ" onClick={() => setTab(4)}>
          <ChevronRight size={20} />
        </button>
      </div>
      <div className="profileTabs">
        {tabs.map((label, i) => {
          const Icon = icons[i];
          return (
            <button
              key={label}
              aria-pressed={tab === i}
              onClick={() => {
                setTab(i);
                notify("");
              }}
            >
              <Icon size={19} />
              {label}
            </button>
          );
        })}
      </div>
      {tab === 0 && (
        <>
          <div className="row">
            <h3>Kỷ lục cá nhân</h3>
            <span className="badgeCount">🏅 {earned} / 6</span>
          </div>
          <Stats
            items={[
              ["Màn chiến dịch", s.completed + " / 3.700"],
              ["Thời gian chơi", duration(s.totalMs)],
              ["Giải nhanh nhất", showTime(s.fastest)],
              ["Chuỗi hiện tại", s.current + " ngày"],
              ["Chuỗi dài nhất", s.longest + " ngày"],
              ["Thành phố", s.cities.size + " / 100"],
            ]}
          />
          <h3>Theo kích thước bảng</h3>
          <table>
            <thead>
              <tr>
                <th>Bảng</th>
                <th>Nhanh nhất</th>
                <th>Trung bình</th>
                <th>Chiến dịch</th>
              </tr>
            </thead>
            <tbody>
              {s.sizes.map((x) => (
                <tr key={x.n}>
                  <th>
                    {x.n}×{x.n}
                  </th>
                  <td>{showTime(x.fastest)}</td>
                  <td>{showTime(x.average)}</td>
                  <td>
                    {x.done}/{x.total.toLocaleString("vi")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <small>
            Thời gian chơi chỉ tính khi bàn chơi đang hiển thị. Với màn cũ chưa
            có lịch sử, bảng dùng kỷ lục đã lưu. Chuỗi ngày tính theo UTC.
          </small>
        </>
      )}
      {tab === 1 && (
        <>
          <h3>Đối đầu 1v1</h3>
          <Stats
            items={[
              ["Thắng", s.won],
              ["Thua", s.races.length - s.won],
              [
                "Tỷ lệ thắng",
                s.races.length
                  ? Math.round((100 * s.won) / s.races.length) + "%"
                  : "—",
              ],
              ["Chuỗi thắng dài nhất", s.recordRun],
              ["Thắng nhanh nhất", showTime(s.fastRace)],
              ["Tổng số trận", s.races.length],
            ]}
          />
          <h3>Lịch sử theo biệt danh</h3>
          {!s.races.length && (
            <p>Chơi một trận 1v1 để xem kết quả đối đầu tại đây.</p>
          )}
          {[...s.opponents].map(([name, games]) => {
            const won = games.filter((g) => g.won).length;
            return (
              <details key={name}>
                <summary>
                  {name} · {won} thắng, {games.length - won} thua
                </summary>
                {games
                  .slice()
                  .reverse()
                  .map((g, i) => (
                    <div className="row versus" key={i}>
                      <small>
                        {new Date(g.at).toLocaleDateString("vi")} · {g.size}×
                        {g.size}
                      </small>
                      <b>
                        {g.won ? "Thắng" : "Thua"} · {showTime(g.ms)}
                      </b>
                    </div>
                  ))}
              </details>
            );
          })}
        </>
      )}
      {tab === 2 && (
        <>
          <div className="row">
            <h3>Huy hiệu</h3>
            <b>{earned} / 6</b>
          </div>
          {s.badges.map((b) => (
            <div
              className={"award " + (b.value >= b.goal ? "earned" : "")}
              key={b.title}
            >
              <span>{b.icon}</span>
              <div>
                <b>{b.title}</b>
                <small>{b.text}</small>
              </div>
              {b.value >= b.goal ? (
                <Check aria-label="Đã đạt" size={20} />
              ) : (
                <small>
                  {b.value}/{b.goal}
                </small>
              )}
            </div>
          ))}
        </>
      )}
      {tab === 3 && <Album cities={cities} opened={s.cities} />}
      {tab === 4 && (
        <>
          <h3>Hồ sơ người chơi</h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const value = alias.trim();
              if (!user) {
                const error = nameError(value, true);
                if (error) {
                  notify(error);
                  return;
                }
              }
              rename(value);
              save("nickname", value);
              notify("Đã lưu biệt danh.");
            }}
          >
            <label>
              Biệt danh
              <input
                placeholder="Tên của bạn"
                value={alias}
                maxLength={22}
                onChange={(e) => edit(e.target.value)}
              />
            </label>
            <button className="primary">Lưu</button>
          </form>
          {!user && <button onClick={switchGuest}>Chuyển hồ sơ</button>}
          {cloud ? (
            user ? (
              <>
                <small>
                  Tiến độ, kỷ lục và album được đồng bộ với Google. Đăng xuất để
                  quay lại hồ sơ khách trên máy.
                </small>
                <button
                  disabled={waiting}
                  onClick={() =>
                    action(async () => {
                      await cloud.sync();
                      location.reload();
                    })
                  }
                >
                  Đồng bộ ngay
                </button>
                <button disabled={waiting} onClick={() => action(cloud.logout)}>
                  Đăng xuất
                </button>
              </>
            ) : (
              <>
                <small>
                  Đăng nhập để đồng bộ tiến độ, biệt danh và lịch sử đối đầu
                  trên thiết bị khác. Bạn có thể chọn gộp tiến độ khách sau khi
                  đăng nhập.
                </small>
                <button
                  className="primary"
                  disabled={waiting}
                  onClick={() => action(cloud.login)}
                >
                  Đăng nhập bằng Google
                </button>
              </>
            )
          ) : (
            <p>
              Đang chơi với tư cách khách. Tiến độ được lưu trong trình duyệt
              này. Đăng nhập Google chưa được bật.
            </p>
          )}
          {message && <small role="status">{message}</small>}
        </>
      )}
    </section>
  );
}
