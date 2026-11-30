import { describe, expect, it } from "vitest";
import { isActive, navItemsFor } from "./navigation";

describe("navItemsFor", () => {
  it("shows admin-only menus to ADMIN", () => {
    const hrefs = navItemsFor("ADMIN").map((i) => i.href);
    expect(hrefs).toEqual(expect.arrayContaining(["/assets", "/users", "/stocktake", "/loans"]));
  });

  it("hides admin-only menus from USER", () => {
    const hrefs = navItemsFor("USER").map((i) => i.href);
    expect(hrefs).toEqual(["/", "/catalog", "/my-requests"]);
  });
});

describe("isActive", () => {
  it("matches the root only exactly", () => {
    expect(isActive("/", "/")).toBe(true);
    expect(isActive("/assets", "/")).toBe(false);
  });

  it("matches nested routes but not prefixes of other words", () => {
    expect(isActive("/assets/123", "/assets")).toBe(true);
    expect(isActive("/assets-archive", "/assets")).toBe(false);
  });
});
