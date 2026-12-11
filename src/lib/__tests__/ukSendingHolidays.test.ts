import { describe, it, expect } from "vitest";
import { isSendingHoliday, shouldAttemptCampaignResume, ukDate } from "../../../supabase/functions/_shared/ukSendingHolidays";

describe("sending holidays", () => {
  it("pauses from 21 December", () => expect(isSendingHoliday("2026-12-21").holiday).toBe(true));
  it("still sends on 18 December", () => expect(isSendingHoliday("2026-12-18").holiday).toBe(false));
  it("pauses on 4 January", () => expect(isSendingHoliday("2027-01-04").holiday).toBe(true));
  it("sends again on 5 January", () => expect(isSendingHoliday("2027-01-05").holiday).toBe(false));
  it("pauses on Good Friday and Easter Monday 2027", () => {
    expect(isSendingHoliday("2027-03-26").reason).toBe("bank_holiday");
    expect(isSendingHoliday("2027-03-29").reason).toBe("bank_holiday");
  });
  it("pauses on the May and August bank holidays 2027", () => {
    for (const d of ["2027-05-03", "2027-05-31", "2027-08-30"]) expect(isSendingHoliday(d).holiday).toBe(true);
  });
  it("uses UK dates", () => expect(ukDate(new Date("2026-12-20T23:30:00Z"))).toBe("2026-12-20"));
});

describe("scheduled campaign resume", () => {
  const scheduledResumeOn = "2027-01-12";

  it("keeps a manually paused campaign stopped before 12 January 2027", () => {
    expect(shouldAttemptCampaignResume({ day: "2027-01-11", providerStatus: "PAUSED", pausedByGuard: false, scheduledResumeOn })).toBe(false);
  });

  it("resumes the paused campaign on 12 January 2027", () => {
    expect(shouldAttemptCampaignResume({ day: "2027-01-12", providerStatus: "PAUSED", pausedByGuard: false, scheduledResumeOn })).toBe(true);
  });

  it("does not resume an active campaign again", () => {
    expect(shouldAttemptCampaignResume({ day: "2027-01-12", providerStatus: "ACTIVE", pausedByGuard: false, scheduledResumeOn })).toBe(false);
  });

  it("waits for a non-holiday when the scheduled date is blocked", () => {
    expect(shouldAttemptCampaignResume({ day: "2027-01-01", providerStatus: "PAUSED", pausedByGuard: false, scheduledResumeOn: "2027-01-01" })).toBe(false);
  });

  it("lets a future founder restart date override the guard's automatic resume", () => {
    expect(shouldAttemptCampaignResume({ day: "2027-01-05", providerStatus: "PAUSED", pausedByGuard: true, scheduledResumeOn })).toBe(false);
  });
});
