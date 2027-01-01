const memory = new Map<string, string>();
export function read<T>(key: string, fallback: T): T {
  try {
    return (
      JSON.parse(
        memory.get(key) ?? localStorage.getItem("cat1:" + key) ?? "null",
      ) ?? fallback
    );
  } catch {
    return fallback;
  }
}
export function save(key: string, value: unknown) {
  const raw = JSON.stringify(value);
  memory.set(key, raw);
  try {
    localStorage.setItem("cat1:" + key, raw);
  } catch {
    /* session only */
  }
}
export const clock = (ms: number) =>
  [Math.floor(ms / 60000), Math.floor(ms / 1000) % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
export const day = (offset = 0) =>
  new Date(Date.now() + 86400000 * offset).toISOString().slice(0, 10);
export function bag(ids: string[]) {
  const old = read("last", "");
  let pool = read<string[]>("bag", []).filter((i) => ids.includes(i));
  if (!pool.length) pool = ids.slice();
  let i = Math.floor(Math.random() * pool.length);
  if (pool[i] === old && pool.length > 1) i = (i + 1) % pool.length;
  const id = pool.splice(i, 1)[0];
  save("bag", pool);
  save("last", id);
  return id;
}
