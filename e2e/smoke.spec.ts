import { expect, test } from "@playwright/test";
import { th } from "../src/messages/th";

test("home page shows the app shell in Thai", async ({ page, isMobile }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: th.home.title })).toBeVisible();

  if (isMobile) {
    await page.getByRole("button", { name: th.nav.openMenu }).click();
  }
  await expect(page.getByRole("link", { name: th.nav.assets })).toBeVisible();
});

test("camera test page renders its start button", async ({ page }) => {
  await page.goto("/camera-test");
  await expect(page.getByRole("heading", { name: th.cameraTest.title })).toBeVisible();
  await expect(page.getByRole("button", { name: th.cameraTest.start })).toBeVisible();
});
