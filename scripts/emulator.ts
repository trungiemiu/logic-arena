import { solve } from "../packages/engine/src/index";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
const code = Array.from(
  randomBytes(6),
  (x) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[x % 32],
).join("");
const endpoint = "http://127.0.0.1:5001/demo-catlogic/us-central1/arena";
async function account() {
  const r = await fetch(
    "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: '{"returnSecureToken":true}',
    },
  );
  const { idToken } = await r.json();
  assert(idToken);
  return idToken;
}
const [a, b, c] = await Promise.all([account(), account(), account()]);
async function call(token: string, op: string, round = 0, cats?: number[]) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      data: {
        op,
        code,
        round,
        cats,
        name: "Cat",
        settings: { size: 6, difficulty: "Easy", help: true },
      },
    }),
  });
  const data = await res.json();
  if (!res.ok) throw Error(JSON.stringify(data));
  return data.result;
}
const { id } = await call(a, "create");
const url =
  "http://127.0.0.1:8080/v1/projects/demo-catlogic/databases/(default)/documents/rooms/" +
  id;
const access = (token: string, method = "GET") =>
  fetch(url, { method, headers: { Authorization: "Bearer " + token } });
assert.equal((await access(c)).status, 403);
assert.equal((await access(a, "DELETE")).status, 403);
await call(b, "join");
await assert.rejects(call(c, "join"));
await call(a, "ready");
await call(b, "ready");
await call(a, "start");
async function state() {
  const r = await access(a);
  assert.equal(r.status, 200);
  return (await r.json()).fields.state.mapValue.fields;
}
const p = (await state()).puzzle.mapValue.fields;
const arr = (v: any) =>
  v.arrayValue.values?.map((x: any) => +x.integerValue) ?? [];
const cats = solve({
  size: 6,
  clues: arr(p.clues),
  regions: arr(p.regions),
  id: "test",
  difficulty: "Easy",
  generatorVersion: 1,
}).solutions[0];
await new Promise((resolve) => setTimeout(resolve, 3300));
await assert.rejects(call(b, "submit", 1, [0]));
const results = await Promise.allSettled([
  call(a, "submit", 1, cats),
  call(b, "submit", 1, cats),
]);
assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
assert.equal(
  (await state()).players.arrayValue.values.reduce(
    (n: number, x: any) => n + Number(x.mapValue.fields.score.integerValue),
    0,
  ),
  1,
);
await call(a, "vote", 1);
await call(b, "vote", 1);
assert.equal((await state()).puzzle.nullValue, null);
console.log(
  "Emulator passed: member reads, write denial, third client, simultaneous submissions, score, rematch",
);
