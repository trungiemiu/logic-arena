import { test, expect, type Page } from "@playwright/test";
import { solve } from "../packages/engine/src/index";
const hit = (p: Page, text: string) =>
  p.getByRole("button", { name: text, exact: true }).click();
async function solveBoard(p: Page) {
  await p.locator(".cell").first().waitFor();
  const puzzle = await p.evaluate(() => {
    const val = (name: string) =>
      JSON.parse(localStorage.getItem("cat1:" + name) || "null");
    return location.hash
      ? val("peer-" + location.hash.split("/").pop()).puzzle
      : val("resume").p;
  });
  for (const i of solve(puzzle).solutions[0])
    if (!puzzle.clues.includes(i))
      await p.locator('[data-cell="' + i + '"]').press("Enter");
  await hit(p, "Kiểm tra");
}
test("solo", async ({ page: p }) => {
  await p.goto("./");
  await hit(p, "Chơi với tư cách khách");
  await p.locator(".menu").waitFor();
  for (const width of [1280, 320, 390]) {
    await p.setViewportSize({ width, height: 820 });
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
      width,
    );
    await p.screenshot({ path: "test-results/home-" + width + ".png" });
  }
  await p.locator(".m1").click();
  await hit(p, "Chơi màn 1");
  await expect(p.locator(".cell.fixed")).toHaveCount(3);
  const cell = p.locator(".cell:not(.fixed)").first();
  await cell.click();
  await expect(cell).toHaveText("×");
  await cell.dblclick();
  await expect(cell).toHaveText("🐧");
  await p.getByTitle("Đặt lại").click();
  const city = await p.locator(".city").innerText();
  await p.reload();
  await p.locator(".continue").click();
  await solveBoard(p);
  await expect(p.locator(".won")).toBeVisible();
  expect(await p.locator(".city").innerText()).toBe(city);
  await expect(p.locator(".fireworks")).toHaveCount(0, { timeout: 6500 });
  await hit(p, "Màn tiếp theo");
  await expect(p.locator(".grid")).toBeVisible();
  expect(await p.locator(".city").innerText()).not.toBe(city);
  for (const i of [2, 3, 4]) {
    await p.locator(".brand").click();
    await p.locator(".m" + i).click();
    await hit(p, "Bắt đầu");
    await solveBoard(p);
    await expect(p.locator(".won")).toBeVisible();
  }
});
test("private room", async ({ browser }) => {
  const a = await browser.newPage(),
    b = await browser.newPage(),
    c = await browser.newPage();
  for (const p of [a, b, c]) {
    p.on("pageerror", (e) => console.log("ERR", e.message));
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 200));
    });
  }
  await a.goto("./");
  await a.getByPlaceholder("Nhập biệt danh").fill("Minh");
  await hit(a, "Bắt đầu chơi");
  await a.locator(".m0").click();
  await expect(a.getByPlaceholder("Tên của bạn")).toHaveValue("Minh");
  await hit(a, "Tạo phòng riêng");
  await a.locator(".code").waitFor({ timeout: 24000 });
  console.log("room created");
  for (const p of [b, c]) {
    await p.goto(a.url());
    await p.getByPlaceholder("Nhập biệt danh").fill(p === b ? "Vy" : "An");
    await hit(p, "Bắt đầu chơi");
    await expect(p.getByPlaceholder("Tên của bạn")).toHaveValue(
      p === b ? "Vy" : "An",
    );
    await hit(p, "Vào phòng");
    if (p === b) await p.locator(".code").waitFor({ timeout: 24000 });
    else
      await expect(p.locator("aside")).toContainText(/đủ|đầy/, {
        timeout: 16000,
      });
  }
  await hit(a, "Sẵn sàng");
  await hit(b, "Sẵn sàng");
  await hit(a, "Bắt đầu");
  await b.locator(".grid").waitFor();
  await expect(b.locator(".cell.fixed")).toHaveCount(0);
  await expect(a.locator(".cell.fixed")).toHaveCount(0);
  const city = await b.locator(".city").innerText();
  await b.reload();
  await hit(b, "Vào phòng");
  await b.locator(".grid").waitFor({ timeout: 20000 });
  expect(await b.locator(".city").innerText()).toBe(city);
  await hit(b, "Kiểm tra");
  await expect(b.locator("aside")).toBeVisible();
  await solveBoard(a);
  await expect(b.locator("h2")).toHaveText("Bạn thua");
  await expect(a.locator("h2")).toHaveText("Bạn thắng!");
  await hit(a, "Đấu lại");
  await hit(b, "Đấu lại");
  await expect(a.locator(".code")).toBeVisible();
  for (const [player, opponent, score] of [
    [a, "Vy", "1 thắng, 0 thua"],
    [b, "Minh", "0 thắng, 1 thua"],
  ] as const) {
    player.once("dialog", (d) => d.accept());
    await player.locator(".brand").click();
    await player.locator(".trophy").click();
    await hit(player, "1v1");
    await expect(player.locator(".profile summary")).toHaveText(
      opponent + " · " + score,
    );
    await hit(player, "Album");
    await expect(player.locator(".album button:enabled")).toHaveCount(
      player === a ? 1 : 0,
    );
  }
  for (const p of [a, b, c]) await p.close();
});

test("Logic Arena · skin and illustrated rules", async ({ page: p }) => {
  await p.setViewportSize({ width: 320, height: 760 });
  await p.goto("./");
  await hit(p, "Chơi với tư cách khách");
  await expect(p).toHaveTitle("Logic Arena");
  const avatar = p.locator(".avatar");
  const picker = p.locator("#skin-picker");
  await expect(avatar).toHaveText("🐧");
  await expect(picker).toBeHidden();
  await avatar.click();
  await expect(picker).toBeVisible();
  await p.screenshot({ path: "test-results/picker.png" });
  await p.keyboard.press("Escape");
  await expect(picker).toBeHidden();
  await avatar.click();
  await hit(p, "Mặt trăng");
  await expect(picker).toBeHidden();
  await p.reload();
  await expect(avatar).toHaveText("🌙");
  await avatar.click();
  await expect(p.getByRole("button", { name: "Mặt trăng" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await hit(p, "Đóng");
  await p.getByTitle("Luật chơi").click();
  await expect(p.locator("dialog .sample")).toHaveCount(4);
  await expect(p.locator(".sample").first()).toHaveText("🌙🌙🌙🌙");
  await p.screenshot({ path: "test-results/rules.png" });
  await hit(p, "Chơi ngay");
  await p.locator(".cell:not(.fixed)").first().press("Enter");
  await expect(p.locator(".cell:not(.fixed)").first()).toHaveText("🌙");
  await p.locator(".ruleStrip").click();
  await hit(p, "Trở lại bàn chơi");
  await expect(p.locator(".cell:not(.fixed)").first()).toHaveText("🌙");
  await p.screenshot({ path: "test-results/play.png" });
});
test("guest records, achievements and album persist", async ({ page: p }) => {
  await p.setViewportSize({ width: 320, height: 800 });
  await p.goto("./");
  await hit(p, "Chơi với tư cách khách");
  await p.locator(".trophy").click();
  await hit(p, "Hồ sơ");
  await p.locator(".profile input").fill("Linh");
  await hit(p, "Lưu");
  await p.locator(".brand").click();
  await p.locator(".m1").click();
  await hit(p, "Chơi màn 1");
  await solveBoard(p);
  await expect(p.locator(".won")).toBeVisible();
  const city = await p.locator(".city strong").textContent();
  await p.reload();
  await p.locator(".trophy").click();
  await expect(p.locator(".profile h2")).toHaveText("Linh");
  await expect(p.locator(".metrics strong").first()).toHaveText("1 / 3.700");
  await expect(p.locator(".profile tbody tr").first()).toContainText("1/700");
  await p.screenshot({ path: "test-results/profile.png", fullPage: true });
  await hit(p, "Huy hiệu");
  await expect(p.locator(".earned")).toContainText(["Khởi đầu", "Tia chớp"]);
  await hit(p, "Album");
  await expect(p.locator(".album button:enabled")).toHaveCount(1);
  await expect(p.locator(".album button:disabled")).toHaveCount(11);
  await p.locator(".album button:enabled").click();
  await expect(p.locator(".postcard")).toContainText(city!);
  await hit(p, "Đóng ảnh");
  await hit(p, "Sau");
  await expect(p.locator(".album button:enabled")).toHaveCount(0);
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
});

test("guest switch isolates records and resume without losing legacy data", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 320, height: 760 });
  await p.goto("./");
  await p.locator(".guestCard").waitFor();
  await p.screenshot({ path: "test-results/welcome.png", fullPage: true });
  await p.evaluate(() => {
    localStorage.setItem("cat1:unlocked", "2");
    localStorage.setItem("cat1:best", JSON.stringify({ "v3-6-1": 40000 }));
  });
  await p.reload();
  await p.getByPlaceholder("Nhập biệt danh").fill("An");
  await hit(p, "Bắt đầu chơi");
  await p.locator(".m1").click();
  await hit(p, "Chơi màn 2");
  await p.locator(".cell:not(.fixed)").first().press("Enter");
  await p.locator(".brand").click();
  await p.locator(".greeting").click();
  await hit(p, "Thêm hồ sơ");
  await p.getByPlaceholder("Nhập biệt danh").fill(" an ");
  await hit(p, "Tạo hồ sơ");
  await expect(p.getByRole("alert")).toContainText("đã được dùng");
  await hit(p, "Tạo tên ngẫu nhiên");
  await expect(p.locator(".greeting")).toContainText(/Penguin_\d{4}/);
  await expect(p.locator(".continue")).toHaveCount(0);
  await p.reload();
  await expect(p.locator(".greeting")).toContainText(/Penguin_\d{4}/);
  await p.locator(".trophy").click();
  await expect(p.locator(".metrics strong").first()).toHaveText("0 / 3.700");
  await hit(p, "Hồ sơ");
  await p.locator(".profile input").fill("Vy");
  await hit(p, "Lưu");
  await hit(p, "Chuyển hồ sơ");
  await p.locator(".guestList button").filter({ hasText: "An" }).click();
  await expect(p.locator(".greeting")).toContainText("An");
  await p.reload();
  await p.locator(".continue").click();
  await expect(p.locator(".cell:not(.fixed)").first()).toHaveText("🐧");
  await p.locator(".brand").click();
  await p.locator(".trophy").click();
  await expect(p.locator(".metrics strong").first()).toHaveText("1 / 3.700");
});
