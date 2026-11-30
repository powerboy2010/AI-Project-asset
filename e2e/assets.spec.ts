import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { th } from "../src/messages/th";
import { E2E_ADMIN, E2E_USER, login } from "./fixtures";

const t = th.assets;
const f = t.fields;

test("admin adds reference data, then registers, edits and photographs an asset", async ({
  page,
}, info) => {
  const suffix = info.project.name;
  const dept = `แผนกทดสอบ-${suffix}`;
  const itNo = `E2E-${suffix}-001`;

  await login(page, E2E_ADMIN.username, E2E_ADMIN.password);

  // Reference data: add a department.
  await page.goto("/settings?kind=department");
  await page.getByLabel(`${th.reference.add} ${th.reference.kinds.department}`).fill(dept);
  await page.getByRole("button", { name: th.reference.add, exact: true }).click();
  await expect(page.getByLabel(`${th.reference.rename} ${dept}`)).toBeVisible();

  // Create an asset.
  await page.goto("/assets/new");
  await page.getByLabel(`${f.itNo} *`).fill(itNo);
  await page.getByLabel(`${f.assetType} *`).selectOption({ label: "Notebook" });
  await page.getByLabel(f.department).selectOption({ label: dept });
  await page.getByLabel(f.serialNo).fill(`SN-${suffix}`);
  await page.getByLabel(f.macs).fill("aa-bb-cc-dd-ee-0" + (suffix === "desktop" ? "1" : "2"));
  await page.getByRole("button", { name: th.common.save }).click();

  await expect(page.getByText(t.created)).toBeVisible();
  await expect(page.getByRole("heading", { name: itNo })).toBeVisible();
  await expect(page.getByText(/AA:BB:CC:DD:EE:0[12]/)).toBeVisible();

  // A duplicate IT No. is rejected next to the field, keeping what was typed.
  await page.goto("/assets/new");
  await page.getByLabel(`${f.itNo} *`).fill(itNo);
  await page.getByLabel(`${f.assetType} *`).selectOption({ label: "Monitor" });
  await page.getByLabel(f.remark).fill("ข้อความที่ไม่ควรหาย");
  await page.getByRole("button", { name: th.common.save }).click();
  await expect(page.getByText(t.errors.itNoTaken)).toBeVisible();
  await expect(page.getByLabel(f.remark)).toHaveValue("ข้อความที่ไม่ควรหาย");

  // Find it in the list by searching, then edit its status.
  await page.goto(`/assets?q=${encodeURIComponent(itNo)}`);
  await page.getByRole("link", { name: itNo }).click();
  await page.getByRole("link", { name: t.edit }).click();
  await page.getByLabel(`${f.status} *`).selectOption({ label: "Spare" });
  await page.getByRole("button", { name: th.common.save }).click();
  await expect(page.getByText(t.updated)).toBeVisible();

  // History shows the change.
  const history = page.locator("ol");
  await expect(history.getByText(t.auditAction.UPDATE, { exact: true })).toBeVisible();
  await expect(history.locator("ul > li", { hasText: `${f.status}:` })).toContainText(
    "In use → Spare",
  );

  // Upload a photo.
  const png = await sharp({
    create: { width: 800, height: 600, channels: 3, background: "#2266aa" },
  })
    .png()
    .toBuffer();
  await page
    .locator("#photo-input")
    .setInputFiles({ name: "front.png", mimeType: "image/png", buffer: png });
  const img = page.getByRole("img", { name: "front.png" });
  await expect(img).toBeVisible();
  // The image really loads through the protected route.
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(400);
});

test("a normal user cannot open the asset register or photos API", async ({ page }) => {
  await login(page, E2E_USER.username, E2E_USER.password);
  await page.goto("/assets");
  await expect(page.getByRole("heading", { name: th.common.forbiddenTitle })).toBeVisible();

  const res = await page.request.post("/api/assets/1/photos", { multipart: { x: "y" } });
  expect(res.status()).toBe(403);
});

test("photos are not served without a session", async ({ request }) => {
  const res = await request.get("/api/photos/1");
  expect(res.status()).toBe(401);
});
