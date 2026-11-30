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
