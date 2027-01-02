import { getApps, initializeApp } from "firebase/app";
import { getAuth, connectAuthEmulator, signInAnonymously } from "firebase/auth";
import {
  getFirestore,
  connectFirestoreEmulator,
  doc,
  onSnapshot,
} from "firebase/firestore";
import {
  getFunctions,
  connectFunctionsEmulator,
  httpsCallable,
} from "firebase/functions";
import type { Live, Session } from "./peer";
import type { Settings } from "../../../../packages/engine/src/room";
export { makeCode } from "./peer";
const env = import.meta.env,
  local = env.DEV && env.VITE_USE_EMULATORS === "true";
const app =
  getApps()[0] ??
  initializeApp({
    apiKey: local ? "demo-key" : env.VITE_FIREBASE_API_KEY,
    projectId: local ? "demo-catlogic" : env.VITE_FIREBASE_PROJECT_ID,
    authDomain: local
      ? "demo-catlogic.firebaseapp.com"
      : env.VITE_FIREBASE_AUTH_DOMAIN,
    appId: env.VITE_FIREBASE_APP_ID,
  });
export const auth = getAuth(app),
  db = getFirestore(app),
  functions = getFunctions(
    app,
    env.VITE_FIREBASE_FUNCTIONS_REGION || "us-central1",
  );
if (local) {
  connectAuthEmulator(auth, "http://127.0.0.1:9099");
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  connectFunctionsEmulator(functions, "127.0.0.1", 5001);
}
const call = httpsCallable<unknown, { id: string; who: number; now: number }>(
  functions,
  "arena",
);
export async function connect(
  code: string,
  host: boolean,
  name: string,
  settings: Settings,
  update: (l: Live) => void,
  error: (s: string) => void,
): Promise<Session> {
  await auth.authStateReady();
  if (!auth.currentUser) await signInAnonymously(auth);
  const {
    data: { id, who, now },
  } = await call({ op: host ? "create" : "join", name, code, settings });
  const offset = now - Date.now();
  const stop = onSnapshot(
    doc(db, "rooms", id),
    (snap) => {
      const state = snap.data()?.state;
      if (!state || state.expires <= Date.now() + offset) {
        error("Phòng đã hết hạn");
        return;
      }
      update({ state, who, offset, connected: state.players.length === 2 });
    },
    (e) => error(e.message),
  );
  return {
    send(a) {
      call({ ...a, code }).catch((e) => error(e.message));
    },
    close: stop,
  };
}
