const TZ = "Asia/Kolkata";

export function money(amount: number, currency = "INR") {
  const whole = Number.isInteger(Number(amount));
  return new Intl.NumberFormat("en-IN", { style: "currency", currency, minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }).format(amount);
}
/** Plain YYYY-MM-DD dates are calendar days, so they are formatted in UTC to stop them shifting. */
export const day = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));
export const moment = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ }).format(new Date(iso));
/** Leaves the year out when it is this year, for lists where it would only repeat. */
export const shortMoment = (iso: string) => {
  const year = (d: Date) => new Intl.DateTimeFormat("en-GB", { year: "numeric", timeZone: TZ }).format(d);
  const at = new Date(iso);
  return year(at) !== year(new Date()) ? moment(iso) : new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ }).format(at);
};
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
export const addDays = (iso: string, n: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(`${b.slice(0, 10)}T00:00:00Z`) - Date.parse(`${a.slice(0, 10)}T00:00:00Z`)) / 86400000);
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
