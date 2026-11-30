/** Badge colour for a status, by its fixed system meaning. Usable from server and client. */
export function statusVariant(meaning: string) {
  if (meaning === "BROKEN" || meaning === "REJECT") return "destructive" as const;
  if (meaning === "SPARE") return "secondary" as const;
  return "outline" as const;
}
