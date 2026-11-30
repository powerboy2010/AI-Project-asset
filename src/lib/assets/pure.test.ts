// @vitest-environment node
import { describe, expect, it } from "vitest";
import { normalizeMac, parseMacList } from "./mac";
import { DEFAULT_PARAMS, parseListParams, toSearchParams } from "./list-params";

describe("normalizeMac", () => {
  it.each([
    ["aa:bb:cc:dd:ee:ff", "AA:BB:CC:DD:EE:FF"],
    ["AA-BB-CC-DD-EE-FF", "AA:BB:CC:DD:EE:FF"],
    ["aabb.ccdd.eeff", "AA:BB:CC:DD:EE:FF"],
    ["AABBCCDDEEFF", "AA:BB:CC:DD:EE:FF"],
    ["  01:23:45:67:89:ab ", "01:23:45:67:89:AB"],
  ])("normalizes %s", (input, expected) => {
    expect(normalizeMac(input)).toBe(expected);
  });

  it.each(["", "AA:BB:CC:DD:EE", "GG:BB:CC:DD:EE:FF", "AA:BB:CC:DD:EE:FF:00"])(
    "rejects %s",
    (input) => {
      expect(normalizeMac(input)).toBeNull();
    },
  );
});

describe("parseMacList", () => {
  it("splits on new lines, commas and spaces, de-duplicates and reports invalid values", () => {
    const { macs, invalid } = parseMacList(
      "aa:bb:cc:dd:ee:ff\nAABBCCDDEEFF, 11-22-33-44-55-66 bad-mac",
    );
    expect(macs).toEqual(["AA:BB:CC:DD:EE:FF", "11:22:33:44:55:66"]);
    expect(invalid).toEqual(["bad-mac"]);
  });

  it("accepts an empty list", () => {
    expect(parseMacList("  \n ")).toEqual({ macs: [], invalid: [] });
  });
});

describe("asset list params", () => {
  it("falls back to defaults for missing or invalid values", () => {
    expect(
      parseListParams({ sort: "passwordHash", page: "-3", pageSize: "7", statusId: "x" }),
    ).toEqual(DEFAULT_PARAMS);
  });

  it("parses filters, search, sort and paging", () => {
    const p = parseListParams({
      q: "  notebook ",
      statusId: "2",
      departmentId: "5",
      loanable: "yes",
      sort: "createdAt",
      dir: "desc",
      page: "3",
      pageSize: "50",
    });
    expect(p).toEqual({
      q: "notebook",
      filters: { statusId: 2, departmentId: 5 },
      loanable: true,
      sort: "createdAt",
      dir: "desc",
      page: 3,
      pageSize: 50,
    });
  });

  it("round-trips through the URL and omits defaults", () => {
    expect(toSearchParams(DEFAULT_PARAMS).toString()).toBe("");
    const p = parseListParams({ q: "x", brandId: "4", sort: "brand", dir: "desc", page: "2" });
    expect(parseListParams(Object.fromEntries(toSearchParams(p)))).toEqual(p);
  });
});
