// No campaign sending over the Christmas break (21 Dec – 4 Jan, every year) or on
// England & Wales bank holidays. Founder decision 4 Dec 2026. Dates are UK (Europe/London).
export const UK_BANK_HOLIDAYS = new Set([
  "2026-12-25", "2026-12-28",
  "2027-01-01", "2027-03-26", "2027-03-29", "2027-05-03", "2027-05-31", "2027-08-30", "2027-12-27", "2027-12-28",
  "2028-01-03", "2028-04-14", "2028-04-17", "2028-05-01", "2028-05-29", "2028-08-28", "2028-12-25", "2028-12-26",
]);
export const BANK_HOLIDAYS_KNOWN_UNTIL = "2028-12-31";

export function ukDate(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function isSendingHoliday(day: string): { holiday: boolean; reason: string | null } {
  const [, m, d] = day.split("-").map(Number);
  if ((m === 12 && d >= 21) || (m === 1 && d <= 4)) return { holiday: true, reason: "christmas_break" };
  if (UK_BANK_HOLIDAYS.has(day)) return { holiday: true, reason: "bank_holiday" };
  return { holiday: false, reason: null };
}

export function shouldAttemptCampaignResume({
  day,
  providerStatus,
  pausedByGuard,
  scheduledResumeOn,
}: {
  day: string;
  providerStatus: string;
  pausedByGuard: boolean;
  scheduledResumeOn: string | null;
}): boolean {
  if (providerStatus !== "PAUSED" || isSendingHoliday(day).holiday) return false;
  if (scheduledResumeOn) return day >= scheduledResumeOn;
  return pausedByGuard;
}
