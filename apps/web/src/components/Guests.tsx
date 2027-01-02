import { useState } from "react";
import { Check, Plus, ArrowRight, UsersRound } from "lucide-react";
import {
  guests,
  selectGuest,
  createGuest,
  nameError,
} from "../services/guests";
import "./guests.css";

export function GuestForm({
  first = false,
  done,
  back,
}: {
  first?: boolean;
  done: () => void;
  back?: () => void;
}) {
  const [value, edit] = useState(""),
    [error, warn] = useState("");
  function submit(name: string) {
    const problem = name ? nameError(name) : "";
    if (problem) {
      warn(problem);
      return;
    }
    createGuest(name);
    done();
  }
  return (
    <section className="card guestCard">
      <span className="penguin" aria-hidden>
        🐧
      </span>
      <h2>
        {first ? (
          <>
            Chào mừng đến với
            <br />
            Logic Arena!
          </>
        ) : (
          "Tạo hồ sơ mới"
        )}
      </h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(value);
        }}
      >
        <label htmlFor="guestName">Bạn muốn được gọi là gì?</label>
        <input
          id="guestName"
          autoComplete="nickname"
          placeholder="Nhập biệt danh"
          maxLength={22}
          value={value}
          onChange={(e) => {
            edit(e.target.value);
            warn("");
          }}
        />
        {error && <small role="alert">{error}</small>}
        <button className="primary wide" disabled={!value.trim()}>
          {first ? "Bắt đầu chơi" : "Tạo hồ sơ"}
          <ArrowRight size={18} />
        </button>
      </form>
      <button className="autoName wide" onClick={() => submit("")}>
        {first ? "Chơi với tư cách khách" : "Tạo tên ngẫu nhiên"}
      </button>
      <small>
        Tiến độ được lưu riêng trong trình duyệt này. Bạn có thể đổi tên hoặc
        chuyển hồ sơ bất cứ lúc nào.
      </small>
      {back && <button onClick={back}>Quay lại</button>}
    </section>
  );
}
export function GuestList({ done }: { done: () => void }) {
  const [adding, set] = useState(false);
  if (adding) return <GuestForm done={done} back={() => set(false)} />;
  return (
    <section className="card stack guestList">
      <h2>
        <UsersRound /> Chuyển hồ sơ
      </h2>
      <small>
        Mỗi người có kỷ lục và album riêng. Ai dùng trình duyệt này cũng có thể
        mở các hồ sơ bên dưới.
      </small>
      {guests().map((g) => (
        <button
          key={g.id}
          aria-pressed={g.selected}
          onClick={() => {
            selectGuest(g.id);
            done();
          }}
        >
          <span>{g.skin}</span>
          <b>{g.name}</b>
          {g.selected && <Check size={18} />}
        </button>
      ))}
      <button className="newGuest" onClick={() => set(true)}>
        <Plus size={19} />
        Thêm hồ sơ
      </button>
    </section>
  );
}
