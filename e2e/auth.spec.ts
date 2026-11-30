import { expect, test } from "@playwright/test";
import { hashPassword } from "../src/lib/auth/password";
import { th } from "../src/messages/th";
import { e2eDb } from "./db";
import { E2E_ADMIN, E2E_USER, expectOnLoginPage, login, openMenu, submitLogin } from "./fixtures";

test("redirects to the login page when not signed in", async ({ page }) => {
  await page.goto("/users");
  await expectOnLoginPage(page);
  await expect(page).toHaveURL(/next=%2Fusers/);
});

test("shows one generic message for a wrong password", async ({ page }, info) => {
  await submitLogin(page, `nobody-${info.project.name}`, "wrong-password");
  await expect(page.getByText(th.auth.invalid)).toBeVisible();
});

test("a normal user cannot open admin pages and does not see admin menus", async ({
  page,
  isMobile,
}) => {
  await login(page, E2E_USER.username, E2E_USER.password);
  await expect(page.getByText(`${th.home.greeting} ${E2E_USER.fullName}`)).toBeVisible();

  await openMenu(page, isMobile);
  await expect(page.getByRole("link", { name: th.nav.catalog })).toBeVisible();
  await expect(page.getByRole("link", { name: th.nav.users })).toHaveCount(0);

  await page.goto("/users");
  await expect(page.getByRole("heading", { name: th.common.forbiddenTitle })).toBeVisible();
});

test("admin creates a user, who must change the password on first login", async ({
  page,
}, info) => {
  const username = `new-${info.project.name}`;
  await login(page, E2E_ADMIN.username, E2E_ADMIN.password);

  await page.goto("/users/new");
  await page.getByLabel(th.users.username).fill(username);
  await page.getByLabel(th.users.fullName).fill("ผู้ใช้ใหม่ ทดสอบ");
  await page.getByLabel(th.users.initialPassword).fill("first-pass-123");
  await page.getByRole("button", { name: th.common.save }).click();
  await expect(page.getByText(th.users.created)).toBeVisible();

  await page.context().clearCookies();
  await login(page, username, "first-pass-123");
  await expect(page).toHaveURL(/\/account\/password/);
  await expect(page.getByText(th.account.mustChange)).toBeVisible();

  await page.getByLabel(th.account.currentPassword).fill("first-pass-123");
  await page.getByLabel(th.account.newPassword, { exact: true }).fill("second-pass-456");
  await page.getByLabel(th.account.confirmPassword).fill("second-pass-456");
  await page.getByRole("button", { name: th.common.save }).click();

  await expect(page.getByText(`${th.home.greeting} ผู้ใช้ใหม่ ทดสอบ`)).toBeVisible();
});

test("a user blocked during an open session is signed out on the next request", async ({
  page,
}, info) => {
  const db = e2eDb();
  const username = `blockme-${info.project.name}`;
  await db.user.create({
    data: { username, fullName: "Block Me", passwordHash: await hashPassword("block-me-pass") },
  });

  try {
    await login(page, username, "block-me-pass");
    await expect(page.getByText(`${th.home.greeting} Block Me`)).toBeVisible();

    await db.user.updateMany({ where: { username }, data: { status: "BLOCKED" } });

    await page.reload();
    await expectOnLoginPage(page);

    await submitLogin(page, username, "block-me-pass");
    await expect(page.getByText(th.auth.blocked)).toBeVisible();
  } finally {
    await db.$disconnect();
  }
});

test("logout ends the session", async ({ page, isMobile }) => {
  await login(page, E2E_ADMIN.username, E2E_ADMIN.password);
  await expect(page.getByText(`${th.home.greeting} ${E2E_ADMIN.fullName}`)).toBeVisible();

  await openMenu(page, isMobile);
  await page.getByRole("button", { name: th.auth.logout }).click();
  await expectOnLoginPage(page);

  await page.goto("/");
  await expectOnLoginPage(page);
});
