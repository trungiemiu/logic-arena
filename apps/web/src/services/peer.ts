import Peer, { type DataConnection } from "peerjs";
import {
  createRoom,
  transition,
  type Room,
  type Settings,
  type Action,
} from "../../../../packages/engine/src/room";
import { chapter, draw } from "./bank";
import { read, save } from "./storage";
export type Live = {
  state: Room;
  who: number;
  offset: number;
  connected: boolean;
};
export type Session = { send: (a: Action) => void; close: () => void };
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const makeCode = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(6)),
    (x) => alphabet[x % 32],
  ).join("");
export function connect(
  code: string,
  host: boolean,
  name: string,
  settings: Settings,
  update: (l: Live) => void,
  error: (s: string) => void,
): Session {
  const id = "catlogic-v1-" + code,
    key = "peer-" + code;
  const token = read(key + "token", crypto.randomUUID());
  save(key + "token", token);
  const peer = host ? new Peer(id) : new Peer();
  let state = host ? read(key, createRoom(code, name, settings)) : null;
  let guest = host ? read(key + "guest", "") : "";
  let channel: DataConnection | undefined,
    closed = false,
    offset = 0,
    connected = false;
  const emit = () => {
    if (state && !closed)
      update({ state, who: host ? 0 : 1, offset, connected });
  };
  const broadcast = () => {
    save(key, state);
    save(key + "guest", guest);
    emit();
    if (channel?.open)
      channel.send({ state, time: Date.now(), connected: true });
  };
  function apply(who: number, a: Action) {
    try {
      if (!connected && a.op !== "ready" && a.op !== "settings")
        throw Error("Chờ kết nối lại");
      state = transition(state!, who, a, Date.now(), (s) =>
        draw(s, read(key + "past", [])),
      );
      if (a.op === "start")
        save(
          key + "past",
          [...read<string[]>(key + "past", []), state.puzzle!.id].slice(-20),
        );
      broadcast();
    } catch (e) {
      const message = (e as Error).message;
      if (who) channel?.send({ error: message });
      else error(message);
    }
  }
  function watch(c: DataConnection) {
    c.on("close", () => {
      if (channel === c && !closed) {
        connected = false;
        emit();
        error("Mất kết nối. Đang chờ kết nối lại…");
      }
    });
    c.on("error", () => {
      if (channel === c && !closed) {
        connected = false;
        emit();
        error("Kết nối phòng bị gián đoạn");
      }
    });
  }
  function join() {
    if (closed || !peer.open || channel?.open) return;
    const c = peer.connect(id, { reliable: true, metadata: { name, token } });
    channel = c;
    watch(c);
    c.on("data", (msg: any) => {
      if (c !== channel || closed) return;
      if (msg.error) {
        error(msg.error);
        if (!state) {
          closed = true;
          peer.destroy();
        }
        return;
      }
      state = msg.state;
      connected = true;
      offset = msg.time - Date.now();
      emit();
    });
  }
  peer.on("connection", (c) => {
    if (!host) {
      c.close();
      return;
    }
    c.on("open", () => {
      try {
        if (
          !c.metadata?.token ||
          typeof c.metadata.token !== "string" ||
          (guest && guest !== c.metadata.token) ||
          channel?.open
        )
          throw Error("Phòng đã đủ hai người");
        if (!guest)
          state = transition(
            state!,
            1,
            { op: "join", name: c.metadata.name, round: state!.round },
            Date.now(),
            draw,
          );
        if (state!.expires <= Date.now()) throw Error("Phòng đã hết hạn");
        guest = c.metadata.token;
        channel = c;
        connected = true;
        watch(c);
        broadcast();
        c.on("data", (a) => {
          if (channel === c) apply(1, a as Action);
        });
      } catch (e) {
        c.send({ error: (e as Error).message });
        setTimeout(() => c.close(), 500);
      }
    });
  });
  peer.on("open", async () => {
    if (host) {
      try {
        await chapter(state!.settings.size);
        broadcast();
      } catch {
        error("Lỗi tải đề");
      }
    } else join();
  });
  peer.on("error", (e) => {
    if (!closed)
      error(
        e.type === "peer-unavailable"
          ? "Không tìm thấy phòng. Kiểm tra mã hoặc chờ chủ phòng."
          : "Không thể kết nối phòng · " + e.type,
      );
  });
  const tick = setInterval(() => {
    if (closed) return;
    if (peer.disconnected && !peer.destroyed) peer.reconnect();
    else if (!host && !connected && !channel?.open) {
      channel?.close();
      join();
    }
  }, 10000);
  return {
    send(a) {
      if (host) apply(0, a);
      else if (channel?.open) channel.send(a);
      else error("Chưa kết nối");
    },
    close() {
      closed = true;
      clearInterval(tick);
      channel?.close();
      peer.destroy();
    },
  };
}
