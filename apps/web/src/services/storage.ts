let prefix = "cat1:";
let listener: ((key: string) => void) | undefined;
export function useAccount(uid: string, notify?: (key: string) => void) {
  prefix = uid ? "arenaUser:" + uid + ":" : "cat1:";
  memory.clear();
  listener = notify;
}
export function clearProgress() {
  Object.keys(localStorage)
    .filter((k) => k.startsWith(prefix))
    .forEach((k) => localStorage.removeItem(k));
  memory.clear();
}
const memory = new Map<string, string>();
export function read<T>(key: string, fallback: T): T {
  try {
    return (
      JSON.parse(
        memory.get(key) ?? localStorage.getItem(prefix + key) ?? "null",
      ) ?? fallback
    );
  } catch {
    return JSON.parse(memory.get(key) ?? "null") ?? fallback;
  }
}
export function save(key: string, value: unknown) {
  const raw = JSON.stringify(value);
  memory.set(key, raw);
  try {
    localStorage.setItem(prefix + key, raw);
    memory.delete(key);
  } catch {
    if (typeof window !== "undefined")
      window.dispatchEvent(new Event("arena-storage-full"));
  }
  listener?.(key);
}
export const clock = (ms: number) =>
  [Math.floor(ms / 60000), Math.floor(ms / 1000) % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
export const day = (offset = 0) =>
  new Date(Date.now() + 86400000 * offset).toISOString().slice(0, 10);
export function bag(ids: string[]) {
  // Keep a short history across shuffle boundaries as well.
  const recent = read<string[]>("cityHistory", [read("last", "")]);
  let pool = read<string[]>("bag", []).filter((i) => ids.includes(i));
  if (!pool.length) pool = ids.slice();
  const fresh = pool.filter((id) => !recent.includes(id));
  const candidates = fresh.length ? fresh : pool;
  const id = candidates[Math.floor(Math.random() * candidates.length)];
  save(
    "bag",
    pool.filter((x) => x !== id),
  );
  save("cityHistory", [...recent, id].slice(-Math.min(15, ids.length - 1)));
  return id;
}
