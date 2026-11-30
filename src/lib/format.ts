const dateTime = new Intl.DateTimeFormat("th-TH", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Bangkok",
});

/** e.g. "30 พ.ย. 2569 23:05" (Thai Buddhist calendar, Bangkok time). */
export function formatDateTime(d: Date): string {
  return dateTime.format(d);
}
