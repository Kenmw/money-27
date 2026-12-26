export function today(now = new Date()) {
  return now.toLocaleDateString("sv-SE", { timeZone: "Africa/Blantyre" });
}
export function period(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  const boundary = (offset: number) =>
    new Date(Date.UTC(y, m - (d >= 25 ? 1 : 2) + offset, 25))
      .toISOString()
      .slice(0, 10);
  return {
    start: boundary(0),
    end: boundary(1),
    year: boundary(1).slice(0, 4),
  };
}
export function amount(value: string, positive = false) {
  if (
    !/^\d{1,14}(\.\d{1,2})?$/.test(value) ||
    (positive && !/[1-9]/.test(value))
  )
    throw new Error("Invalid amount");
  return value;
}
