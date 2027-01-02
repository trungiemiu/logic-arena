import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from "firebase/auth";
import { doc, runTransaction, Bytes } from "firebase/firestore";
import { auth, db } from "./firebase";
import { save, useAccount } from "./storage";
import { snapshot, restore, merge, type Progress } from "./progress";

let uid = "",
  timer = 0,
  revision = 0,
  applying = false;
let pending: Promise<void> | undefined;
export function displayName() {
  return uid ? auth.currentUser?.displayName || "Google" : "";
}
export function status() {
  return !uid
    ? "Lưu trên thiết bị"
    : pending
      ? "Đang đồng bộ…"
      : revision
        ? "Chờ đồng bộ"
        : "Đã đồng bộ";
}
async function encode(p: Progress) {
  const compressed = new Blob([JSON.stringify(p)])
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  const data = new Uint8Array(await new Response(compressed).arrayBuffer());
  if (data.length > 950000) throw Error("Hồ sơ đã vượt dung lượng đồng bộ");
  return Bytes.fromUint8Array(data);
}
async function decode(bytes: Bytes): Promise<Progress> {
  const unzipped = new Blob([new Uint8Array(bytes.toUint8Array())])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  return new Response(unzipped).json();
}
async function exchange() {
  const ref = doc(db, "profiles", uid);
  const local = snapshot(),
    version = revision;
  const result = await runTransaction(db, async (tx) => {
    const remote = await tx.get(ref);
    const combined = remote.exists()
      ? merge(await decode(remote.get("payload")), local)
      : local;
    if (version || !remote.exists())
      tx.set(ref, { schema: 1, payload: await encode(combined) });
    return combined;
  });
  applying = true;
  try {
    restore(merge(result, snapshot()));
  } finally {
    applying = false;
  }
  if (revision === version) revision = 0;
}
export async function sync() {
  if (!uid) return;
  clearTimeout(timer);
  if (!navigator.onLine) throw Error("Đang ngoại tuyến");
  if (pending) {
    await pending;
    if (!revision) return;
  }
  pending = exchange();
  try {
    await pending;
  } finally {
    pending = undefined;
  }
  if (revision) schedule();
}
function schedule() {
  clearTimeout(timer);
  timer = window.setTimeout(() => {
    sync().catch(() => {
      revision++;
    });
  }, 1200);
}
function changed(key: string) {
  if (applying) return;
  if (["nickname", "prefs", "config"].includes(key))
    save("settingsAt", Date.now());
  else if (/^(resume|board-|daily-)/.test(key)) save("boardAt", Date.now());
  else if (!["history", "unlocked", "best", "activity", "streak"].includes(key))
    return;
  revision++;
  schedule();
}
function select(id: string) {
  uid = id;
  useAccount(uid, changed);
  window.addEventListener("online", schedule);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && revision)
      sync().catch(() => {
        revision++;
      });
  });
}
export async function boot() {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (user && !user.isAnonymous) {
    select(user.uid);
    revision++;
    await Promise.race([
      sync().catch(() => {
        revision++;
      }),
      new Promise((resolve) => setTimeout(resolve, 4500)),
    ]);
  }
  onAuthStateChanged(auth, (next) => {
    if (uid && next?.uid !== uid) location.reload();
  });
}
export async function login() {
  const { user } = await signInWithPopup(auth, new GoogleAuthProvider());
  const guest = snapshot();
  const include = confirm(
    "Gộp tiến độ khách trên thiết bị này vào tài khoản Google? Chọn Hủy để giữ riêng hai hồ sơ.",
  );
  select(user.uid);
  if (include) {
    guest.settings.at = Date.now();
    if (guest.current.resume) guest.current.at = Date.now();
    restore(merge(snapshot(), guest));
  }
  revision++;
  try {
    await sync();
  } finally {
    location.reload();
  }
}
export async function logout() {
  if (revision || pending) {
    try {
      await sync();
    } catch {
      if (!confirm("Còn dữ liệu chỉ lưu trên máy. Vẫn đăng xuất?")) return;
    }
  }
  await signOut(auth);
  location.reload();
}
