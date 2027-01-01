import { onCall, HttpsError } from "firebase-functions/v2/https";
import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { randomInt, randomUUID } from "node:crypto";
import {
  createRoom,
  transition,
  type Room,
} from "../../packages/engine/src/room";
import type { Puzzle } from "../../packages/engine/src/index";
import b5 from "../../apps/web/public/bank/5.json";
import b6 from "../../apps/web/public/bank/6.json";
import b7 from "../../apps/web/public/bank/7.json";
import b8 from "../../apps/web/public/bank/8.json";
import b9 from "../../apps/web/public/bank/9.json";
import b10 from "../../apps/web/public/bank/10.json";
import b11 from "../../apps/web/public/bank/11.json";
import b12 from "../../apps/web/public/bank/12.json";
initializeApp();
const db = getFirestore(),
  banks = [b5, b6, b7, b8, b9, b10, b11, b12] as Puzzle[][];
export const arena = onCall(async ({ auth, data }) => {
  const uid = auth?.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Cần đăng nhập");
  const { code, op, name, settings } = data;
  if (typeof code !== "string" || !/^([A-HJ-NP-Z2-9]){6}$/.test(code))
    throw new HttpsError("invalid-argument", "Mã sai");
  const ref = db.collection("roomCodes").doc(code);
  try {
    return await db.runTransaction(async (tx) => {
      const old = (await tx.get(ref)).data(),
        now = Date.now();
      if (op === "create") {
        if (old && old.expires > now) throw Error("Mã đã dùng. Hãy thử lại.");
        const id = randomUUID(),
          state = createRoom(code, name, settings);
        tx.set(ref, { id, expires: state.expires });
        tx.create(db.collection("rooms").doc(id), { state, members: [uid] });
        return { id, who: 0, now };
      }
      if (!old || old.expires <= now)
        throw Error("Không tìm thấy phòng hoặc đã hết hạn");
      const doc = db.collection("rooms").doc(old.id),
        room = (await tx.get(doc)).data()!;
      const members: string[] = room.members,
        state: Room = room.state;
      let who = members.indexOf(uid);
      if (op === "join") {
        if (who >= 0) return { id: old.id, who, now };
        if (members.length !== 1 || state.puzzle) throw Error("Phòng đã đầy");
        who = 1;
        members.push(uid);
        data.round = state.round;
      }
      if (who < 0) throw Error("Không thuộc phòng này");
      if (op === "leave") {
        tx.update(ref, { expires: now });
        tx.update(doc, { "state.expires": now });
        return { now };
      }
      const next = transition(state, who, data, Date.now(), (s) => {
        const pool = banks[s.size - 5].filter(
          (p) =>
            !p.clues.length &&
            p.difficulty === s.difficulty &&
            p.id !== room.last,
        );
        return pool[randomInt(pool.length)];
      });
      tx.set(doc, {
        members,
        state: next,
        last: next.puzzle?.id || room.last || "",
      });
      return { id: old.id, who, now };
    });
  } catch (e) {
    throw new HttpsError("failed-precondition", (e as Error).message);
  }
});
