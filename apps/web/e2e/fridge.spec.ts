import { expect, test, type Page } from "@playwright/test";
import { join } from "node:path";

const PHOTO = join(import.meta.dirname, "../public/samples/traveler.jpg");

test.beforeEach(() => {
  test.skip(test.info().project.name !== "desktop", "the same at every size, so run once");
});

async function readAndShare(page: Page): Promise<string> {
  await page.goto("/");
  await page.locator(".hero input[type=file]:not([capture])").setInputFiles(PHOTO);
  await expect(page).toHaveURL(/\/visit\//, { timeout: 20_000 });
  const [res] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/api/share") && r.ok()),
    page.getByRole("button", { name: "Share a link" }).click(),
  ]);
  await expect(page.getByRole("button", { name: "Share a link" })).toBeEnabled();
  return ((await res.json()) as { path: string }).path;
}

test("a reading stays on the fridge until its shared link is really gone", async ({ page, request }) => {
  const link = await readAndShare(page);
  await page.goto("/fridge");
  await page.route("**/api/share/*", (r) => r.abort());
  await page.getByRole("button", { name: "Delete this reading" }).click();
  await expect(page.locator(".toast")).toContainText("couldn't take its shared link down");
  await expect(page.locator(".visit")).toHaveCount(1);
  expect((await request.get(link)).status()).toBe(200);

  await page.unroute("**/api/share/*");
  await page.getByRole("button", { name: "Delete this reading" }).click();
  await expect(page.locator(".visit")).toHaveCount(0);
  expect((await request.get(link)).status()).toBe(404);
});

test("clearing the fridge keeps only the readings whose links are still up", async ({ page, request }) => {
  page.on("dialog", (d) => d.accept());
  const link = await readAndShare(page);
  await page.goto("/");
  await page.locator(".hero input[type=file]:not([capture])").setInputFiles(PHOTO);
  await expect(page).toHaveURL(/\/visit\//, { timeout: 20_000 });

  await page.goto("/fridge");
  await expect(page.locator(".visit")).toHaveCount(2);
  await page.route("**/api/share/*", (r) => r.abort());
  await page.getByRole("button", { name: "Clear everything from this device" }).click();
  await expect(page.locator(".toast")).toContainText("wouldn't come down");
  await expect(page.locator(".visit")).toHaveCount(1);

  // A link that's already gone is no reason to hold on to the reading.
  await page.unroute("**/api/share/*");
  await page.route("**/api/share/*", (r) => r.fulfill({ status: 404, json: { error: "not_found", message: "gone" } }));
  await page.getByRole("button", { name: "Clear everything from this device" }).click();
  await expect(page.locator(".visit")).toHaveCount(0);
  expect((await request.get(link)).status()).toBe(200);
});

test("leaving while she's looking keeps you where you went, and the reading still arrives", async ({ page }) => {
  let answer = () => {};
  const asked = new Promise<void>((seen) =>
    page.route("**/api/read", async (r) => {
      const go = new Promise<void>((ok) => (answer = ok));
      seen();
      await go;
      await r.continue();
    }),
  );
  await page.goto("/");
  await page.locator(".hero input[type=file]:not([capture])").setInputFiles(PHOTO);
  await asked;
  await page.getByRole("link", { name: "Fridge" }).click();
  await expect(page.getByRole("heading", { name: "The fridge" })).toBeVisible();
  await expect(page.locator(".visit")).toHaveCount(0);
  answer();
  await expect(page.locator(".visit")).toHaveCount(1);
  await expect(page).toHaveURL(/\/fridge$/);
});
