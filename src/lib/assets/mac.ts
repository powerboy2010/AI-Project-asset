/**
 * Normalize a MAC address to AA:BB:CC:DD:EE:FF.
 * Accepts ":", "-", "." or no separators (e.g. aa-bb-cc-dd-ee-ff, aabb.ccdd.eeff, AABBCCDDEEFF).
 * Returns null when it is not a valid 48-bit MAC.
 */
export function normalizeMac(input: string): string | null {
  const hex = input.trim().replace(/[\s:.\-]/g, "");
  if (!/^[0-9a-fA-F]{12}$/.test(hex)) return null;
  return hex.toUpperCase().match(/.{2}/g)!.join(":");
}

/** Split free text (new lines, commas, semicolons, spaces) into MAC candidates. */
export function splitMacList(text: string): string[] {
  return text
    .split(/[\n\r,;\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Parse a list of MACs: normalized and de-duplicated, plus any values that were invalid. */
export function parseMacList(text: string): { macs: string[]; invalid: string[] } {
  const macs: string[] = [];
  const invalid: string[] = [];
  for (const raw of splitMacList(text)) {
    const mac = normalizeMac(raw);
    if (!mac) invalid.push(raw);
    else if (!macs.includes(mac)) macs.push(mac);
  }
  return { macs, invalid };
}
