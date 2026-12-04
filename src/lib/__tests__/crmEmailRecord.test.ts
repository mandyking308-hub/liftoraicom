import { describe, expect, it } from "vitest";
import { crmEmailRecord } from "../crmEmailRecord";

describe("CRM recorded email facts, separate from campaign approval", () => {
  const email = "education@example.org";
  it("does not block an older Apollo address solely for unknown status", () => {
    expect(crmEmailRecord({ email, email_verified_status: "unknown" })).toEqual({ block: null, assessment: "not_recorded" });
  });
  it("does not block a catch-all label alone", () => {
    expect(crmEmailRecord({ email, email_verified_status: "catch_all_risky" })).toEqual({ block: null, assessment: "catch_all" });
  });
  it("keeps bounced addresses blocked even if verified", () => {
    expect(crmEmailRecord({ email, email_verified_status: "verified", hard_bounced: true }).block).toBe("bounced");
  });
  it("keeps unsubscribed addresses blocked", () => {
    expect(crmEmailRecord({ email, unsubscribed_at: "2026-12-04T08:07:00Z" }).block).toBe("unsubscribed");
  });
  it("keeps explicitly suppressed addresses blocked", () => {
    expect(crmEmailRecord({ email, is_globally_suppressed: true }).block).toBe("do_not_contact");
  });
  it("keeps do-not-contact addresses blocked", () => {
    expect(crmEmailRecord({ email, do_not_contact_at: "2026-12-04T08:07:00Z" }).block).toBe("do_not_contact");
  });
  it("does not treat an empty email as available", () => {
    expect(crmEmailRecord({ email: "  " }).block).toBe("missing_email");
  });
});