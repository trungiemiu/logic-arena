import { readAt, writeAt, switchStore } from "./storage";

// The first guest owns the original namespace. No copying or deleting saves.
const first = "cat1:";
const guestKey = "arena.activeGuest";
const listKey = "arena.guestIds";
const ids = () =>
  Array.from(
    new Set([
      first,
      ...readAt<string[]>(listKey, []).filter((id) =>
        /^arenaGuest:[a-f0-9-]+:$/.test(id),
      ),
    ]),
  );
function initialGuest() {
  let id = readAt(guestKey, first);
  try {
    id = sessionStorage.getItem(guestKey) || id;
  } catch {
    /* Private mode */
  }
  return ids().includes(id) ? id : first;
}
let active = initialGuest();
switchStore(active);
export function guests() {
  return ids()
    .map((id) => ({
      id,
      name: readAt(id + "nickname", ""),
      skin: readAt(id + "prefs", { skin: "🐧" }).skin,
      selected: id === active,
    }))
    .filter((x) => x.name.trim());
}
export function nameError(value: string, editing = false) {
  if (!value.trim()) return "Hãy nhập biệt danh.";
  const normalized = (name: string) =>
    name.trim().normalize().toLocaleLowerCase("vi");
  if (
    guests().some(
      (g) =>
        (!editing || !g.selected) && normalized(g.name) === normalized(value),
    )
  )
    return "Biệt danh đã được dùng trên máy này. Hãy chọn tên khác.";
  return "";
}
export function selectGuest(id: string) {
  if (!ids().includes(id)) return;
  active = id;
  switchStore(id);
  writeAt(guestKey, id);
  try {
    sessionStorage.setItem(guestKey, id);
  } catch {
    /* Private mode */
  }
}
export function createGuest(value: string) {
  let name = value.trim();
  if (!name) {
    const taken = new Set(guests().map((g) => g.name.toLowerCase()));
    do {
      name = "Penguin_" + Math.floor(1000 + Math.random() * 9000);
    } while (taken.has(name.toLowerCase()));
  }
  const id = readAt(active + "nickname", "").trim()
    ? "arenaGuest:" + crypto.randomUUID() + ":"
    : active;
  writeAt(id + "nickname", name);
  writeAt(listKey, [...new Set([...ids(), id])]);
  selectGuest(id);
}
