import { expect, test } from "@playwright/test";
import { th } from "../src/messages/th";
import { E2E_ADMIN, login, openMenu } from "./fixtures";

test("signed-in admin sees the Thai app shell and menu", async ({ page, isMobile }) => {
  await login(page, E2E_ADMIN.username, E2E_ADMIN.password);
  await expect(page.getByText(`${th.home.greeting} ${E2E_ADMIN.fullName}`)).toBeVisible();

  await openMenu(page, isMobile);
  await expect(page.getByRole("link", { name: th.nav.assets })).toBeVisible();
});

test("camera test page renders its start button", async ({ page }) => {
  await login(page, E2E_ADMIN.username, E2E_ADMIN.password);
  await page.goto("/camera-test");
  await expect(page.getByRole("heading", { name: th.cameraTest.title })).toBeVisible();
  await expect(page.getByRole("button", { name: th.cameraTest.start })).toBeVisible();
});
