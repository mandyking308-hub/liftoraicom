import { describe, it, expect } from "vitest";
import { scheduleBetween, nextEmail, isEmailOutreachCampaignVisible } from "./campaignSchedule";

const start = new Date("2026-11-24T10:00:00Z");

describe("Email outreach pilot retirement", () => {
  const kindnesss = "640de582-a112-4d16-a221-03c27f00c6ec";
  it("excludes pilot 4103531 including its calendar booking references", () => {
    expect(isEmailOutreachCampaignVisible(kindnesss, 4103531)).toBe(false);
    expect(isEmailOutreachCampaignVisible(kindnesss, "Smartlead 4103531 — Pilot 6")).toBe(false);
    expect(isEmailOutreachCampaignVisible(kindnesss, "Kindnesss pilot test (5 people)")).toBe(false);
  });
  it("keeps main campaign 4664652 and unrelated campaigns visible", () => {
    expect(isEmailOutreachCampaignVisible(kindnesss, 4664652)).toBe(true);
    expect(isEmailOutreachCampaignVisible("other-business", 4103531)).toBe(true);
    expect(isEmailOutreachCampaignVisible(kindnesss, null)).toBe(true);
  });
});

describe("campaign rhythm", () => {
  it("each round has 4 emails, 7 days apart", () => {
    const r1 = scheduleBetween(start, start, new Date("2027-01-01Z")).filter((e) => e.round === 1);
    expect(r1.map((e) => e.at.toISOString().slice(0, 10))).toEqual(["2026-11-24", "2026-12-01", "2026-12-08", "2026-12-15"]);
  });
  it("next round starts 3 months later", () => {
    const r2 = scheduleBetween(start, start, new Date("2027-03-31Z")).find((e) => e.round === 2)!;
    expect(r2.at.toISOString().slice(0, 10)).toBe("2027-02-24");
  });
  it("keeps repeating with no end", () => {
    expect(nextEmail(start, new Date("2031-06-01Z")).round).toBeGreaterThan(18);
  });
});

import { dailyEmailCapacity, newPeoplePerDay, MAILBOX_DAILY_LIMIT } from "./campaignSchedule";
describe("mailbox sending limit", () => {
  it("each mailbox sends at most 25 a day", () => expect(MAILBOX_DAILY_LIMIT).toBe(25));
  it("180 mailboxes can send at most 4,500 emails a day", () => expect(dailyEmailCapacity(180)).toBe(4500));
  it("with a 4-email sequence, 180 mailboxes take 1,125 new people a day", () => expect(newPeoplePerDay(180, 4)).toBe(1125));
});

describe("pause with a restart date", () => {
  const start = new Date("2026-11-24T10:00:00Z");
  const adj = { pausedFrom: new Date("2026-12-11T10:00:00Z"), resumeAt: new Date("2027-01-12T10:00:00Z"), nextRoundAt: new Date("2027-03-29T10:00:00Z") };
  it("moves unsent emails of the current round to after the restart", () => {
    const r1 = scheduleBetween(start, start, new Date("2027-02-28Z"), adj).filter((e) => e.round === 1).map((e) => e.at.toISOString().slice(0, 10));
    expect(r1).toEqual(["2026-11-24", "2026-12-01", "2026-12-08", "2027-01-16"]);
  });
  it("starts the next quarterly round on the stored date", () => {
    const r2 = scheduleBetween(start, start, new Date("2027-04-30Z"), adj).find((e) => e.round === 2)!;
    expect(r2.at.toISOString().slice(0, 10)).toBe("2027-03-29");
  });
});
