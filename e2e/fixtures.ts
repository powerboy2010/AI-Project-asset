import { expect, type Page } from "@playwright/test";
import { th } from "../src/messages/th";

// Test-only accounts, created in asset_test by global-setup.ts.
export const E2E_ADMIN = {
  username: "e2e-admin",
  password: "e2e-admin-pass",
  fullName: "E2E Admin",
};
export const E2E_USER = { username: "e2e-user", password: "e2e-user-pass1", fullName: "E2E User" };

/** Submit the login form. Does not wait: use for attempts that are expected to fail. */
export async function submitLogin(page: Page, username: string, password: string) {
  await page.goto("/login");
  await page.getByLabel(th.auth.username).fill(username);
  await page.getByLabel(th.auth.password).fill(password);
  await page.getByRole("button", { name: th.auth.submit }).click();
}

/** Log in and wait until the app has left /login (session cookie is set). */
export async function login(page: Page, username: string, password: string) {
  await submitLogin(page, username, password);
  await expect(page).not.toHaveURL(/\/login/);
}

/** On mobile the menu lives in a drawer; open it first. */
export async function openMenu(page: Page, isMobile: boolean) {
  if (isMobile) await page.getByRole("button", { name: th.nav.openMenu }).click();
}

export async function expectOnLoginPage(page: Page) {
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole("button", { name: th.auth.submit })).toBeVisible();
}
