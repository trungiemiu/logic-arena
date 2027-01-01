import { BookOpen, X, CheckCircle2, CircleX } from "lucide-react";
import { useRef } from "react";

const examples = [
  {
    label: "Đúng cả ba luật",
    cells: [1, 7, 8, 14],
    layout: "0011001122332233",
  },
  { label: "Trùng vùng màu", cells: [0, 6], layout: "0001000122332233" },
  { label: "Trùng hàng", cells: [0, 3], layout: "0011001122332233" },
  { label: "Chạm góc", cells: [5, 10], layout: "0011001122332233" },
];
const colors = ["#ffc1ae", "#a8d6ff", "#acdfcb", "#ffe49b"];

export function Rules({
  skin,
  compact = false,
  onStart,
}: {
  skin: string;
  compact?: boolean;
  onStart?: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const open = () => dialog.current?.showModal();
  return (
    <>
      {compact ? (
        <button
          className="ruleStrip"
          onClick={open}
          title="Xem luật chơi minh họa"
        >
          <span>
            Mỗi vùng màu<b>1 {skin}</b>
          </span>
          <span>
            Mỗi hàng và cột<b>1 {skin}</b>
          </span>
          <span>
            Không chạm nhau<b>Kể cả góc</b>
          </span>
        </button>
      ) : (
        <button className="ruleLink" title="Luật chơi" onClick={open}>
          <BookOpen /> Luật chơi
        </button>
      )}
      <dialog ref={dialog} aria-label="Luật chơi" className="ruleDialog">
        <div className="row">
          <h2>Luật chơi</h2>
          <button aria-label="Đóng" onClick={() => dialog.current?.close()}>
            <X size={18} />
          </button>
        </div>
        <p>
          Đặt đúng một {skin} trong mỗi vùng màu, mỗi hàng và mỗi cột. Hai{" "}
          {skin} không được chạm cạnh hoặc chạm góc.
        </p>
        <div className="examples">
          {examples.map(({ label, cells, layout }, index) => (
            <figure key={label}>
              <div
                className="sample"
                role="img"
                aria-label={
                  label +
                  " · " +
                  cells
                    .map(
                      (i) =>
                        "hàng " +
                        (Math.floor(i / 4) + 1) +
                        " cột " +
                        ((i % 4) + 1),
                    )
                    .join(", ")
                }
              >
                {Array.from(layout, (r, i) => (
                  <span
                    key={i}
                    style={{
                      background: colors[Number(r)],
                      borderTopColor:
                        i >= 4 && layout[i - 4] !== r ? "#283552" : "#ffffffaa",
                      borderLeftColor:
                        i % 4 && layout[i - 1] !== r ? "#283552" : "#ffffffaa",
                    }}
                  >
                    {cells.includes(i) ? skin : ""}
                  </span>
                ))}
              </div>
              <figcaption>
                {index === 0 ? (
                  <CheckCircle2 color="#177458" size={16} />
                ) : (
                  <CircleX color="#bd4039" size={16} />
                )}
                {label}
              </figcaption>
            </figure>
          ))}
        </div>
        <p>
          Chạm hai lần hoặc nhấn Enter để đặt hay gỡ {skin}. Ô có ◆ là ô cố
          định. Trong Beginner, chạm một lần hoặc nhấn Space để đánh dấu ×.
        </p>
        <small>
          Đấu 1v1 dùng cùng một đề. Ai bấm <strong>Kiểm tra</strong> với đáp án đúng trước sẽ được 1 điểm.
        </small>
        <button
          className="primary wide"
          onClick={() => {
            dialog.current?.close();
            onStart?.();
          }}
        >
          {onStart ? "Chơi ngay" : "Trở lại bàn chơi"}
        </button>
      </dialog>
    </>
  );
}
