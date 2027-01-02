import { solve } from "../packages/engine/src/index";
import { test, expect, type Page } from "@playwright/test";
test.skip(!process.env.ARENA_EMULATOR, "Firebase emulators only");
const click = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).click();
async function profile(p: Page) {
  await p.locator(".trophy").click();
  await click(p, "Hồ sơ");
}
async function login(p: Page, email: string, add: boolean, include: boolean) {
  await profile(p);
  p.once("dialog", (dialog) => (include ? dialog.accept() : dialog.dismiss()));
  const popup = p.waitForEvent("popup");
  await click(p, "Đăng nhập bằng Google");
  const form = await popup;
  if (add) {
    await form.getByText("Add new account").click();
    if (!(await form.locator("#email-input").isVisible()))
      await form.getByText("Add new account").click();
    await form.locator("#email-input").fill(email);
    await form.locator("#display-name-input").fill("Test Player");
    await form.getByText("Sign in with Google.com", { exact: true }).click();
  } else await form.getByText(email, { exact: true }).click();
  await p.locator(".menu").waitFor({ timeout: 24000 });
}
test("merge guest, sync to second browser, isolate accounts", async ({
  browser,
  baseURL,
}) => {
  if (!baseURL?.startsWith("http://127.0.0.1:"))
    throw Error("Local emulator only");
  const a = await browser.newPage(),
    b = await browser.newPage();
  for (const p of [a, b]) {
    p.on("pageerror", (e) => console.log(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 130));
    });
  }
  const email = "player-" + Date.now() + "@example.test";
  await a.goto(baseURL);
  await click(a, "Chơi với tư cách khách");
  await a.locator(".greeting").click();
  await click(a, "Thêm hồ sơ");
  await click(a, "Tạo tên ngẫu nhiên");
  await profile(a);
  await a.locator(".profile input").fill("Minh");
  await click(a, "Lưu");
  await a.locator(".brand").click();
  await a.locator(".m1").click();
  await click(a, "Chơi màn 1");
  await a.locator(".grid").waitFor();
  const puzzle = await a.evaluate(
    () =>
      JSON.parse(
        localStorage.getItem(
          JSON.parse(localStorage.getItem("arena.activeGuest")!) + "resume",
        )!,
      ).p,
  );
  for (const i of solve(puzzle).solutions[0])
    if (!puzzle.clues.includes(i))
      await a.locator('[data-cell="' + i + '"]').press("Enter");
  await click(a, "Kiểm tra");
  await click(a, "Màn tiếp theo");
  await a.locator(".cell:not(.fixed)").first().press("Enter");
  await a.locator(".brand").click();
  await login(a, email, true, true);
  await expect(a.locator(".continue")).toBeVisible();
  await b.goto(baseURL);
  await click(b, "Chơi với tư cách khách");
  await login(b, email, false, false);
  await expect(b.locator(".continue")).toBeVisible({ timeout: 8500 });
  await b.locator(".continue").click();
  await expect(b.locator(".cell:not(.fixed)").first()).toHaveText("🐧");
  await b.locator(".brand").click();
  await profile(b);
  await expect(b.locator(".profile input")).toHaveValue("Minh");
  await click(b, "Kỷ lục");
  await expect(b.locator(".metrics strong").first()).toHaveText("1 / 3.700");
  await click(b, "Album");
  await expect(b.locator(".album button:enabled")).toHaveCount(1);
  await click(b, "Hồ sơ");
  await click(b, "Đăng xuất");
  await b.locator(".menu").waitFor();
  await expect(b.locator(".continue")).toHaveCount(0);
  await login(b, "other-" + email, true, false);
  await expect(b.locator(".continue")).toHaveCount(0);
  await profile(b);
  await expect(b.locator(".profile input")).toHaveValue("");
  await click(b, "Album");
  await expect(b.locator(".album button:enabled")).toHaveCount(0);
  const uid = await a.evaluate(
    () =>
      Object.keys(localStorage)
        .find((k) => k.startsWith("arenaUser:"))!
        .split(":")[1],
  );
  const denied = await b.evaluate(async (owner) => {
    const path = "/src/services/firebase.ts";
    const { auth } = await import(path);
    const token = await auth.currentUser.getIdToken();
    const url =
      "http://127.0.0.1:8080/v1/projects/demo-catlogic/databases/(default)/documents/profiles/" +
      owner;
    return Promise.all(
      ["GET", "DELETE"].map(
        async (method) =>
          (
            await fetch(url, {
              method,
              headers: { Authorization: "Bearer " + token },
            })
          ).status,
      ),
    );
  }, uid);
  expect(denied).toEqual([403, 403]);
  await a.close();
  await b.close();
});
