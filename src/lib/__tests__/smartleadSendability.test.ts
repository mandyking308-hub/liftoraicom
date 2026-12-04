import { describe, expect, it } from "vitest";
import {
  evaluateOutboundSendability,
  mergeProviderTruthSafely,
  type SendabilityContact,
} from "../../../supabase/functions/_shared/outboundSendability";

describe("outbound sendability", () => {
  const base: SendabilityContact = {
    id: "c1",
    email: "jane@example.com",
    sendable_status: "sendable",
    email_verified_status: "verified",
  };

  it("allows a clean contact", () => {
    const r = evaluateOutboundSendability(base);
    expect(r.sendable).toBe(true);
    expect(r.blockers).toEqual([]);
    expect(r.hard_blockers).toEqual([]);
  });

  it("hard-blocks globally suppressed", () => {
    const r = evaluateOutboundSendability({ ...base, is_globally_suppressed: true });
    expect(r.sendable).toBe(false);
    expect(r.blockers).toContain("globally_suppressed");
    expect(r.hard_blockers).toContain("globally_suppressed");
  });

  it("hard-blocks DNC, unsubscribed, hard-bounced", () => {
    expect(evaluateOutboundSendability({ ...base, do_not_contact_at: "2026-01-01T00:00:00Z" }).sendable).toBe(false);
    expect(evaluateOutboundSendability({ ...base, unsubscribed_at: "2026-01-01T00:00:00Z" }).sendable).toBe(false);
    expect(evaluateOutboundSendability({ ...base, hard_bounced: true }).sendable).toBe(false);
  });

  it("blocks invalid or missing email", () => {
    expect(evaluateOutboundSendability({ ...base, email: "" }).blockers).toContain("missing_email");
    expect(evaluateOutboundSendability({ ...base, email: "not-an-email" }).blockers).toContain("invalid_email");
  });

  it("blocks risky verified status", () => {
    expect(evaluateOutboundSendability({ ...base, email_verified_status: "catch_all_risky" }).blockers).toContain("email_not_verified");
  });

  it("blocks bad sendable status and compliance", () => {
    expect(evaluateOutboundSendability({ ...base, sendable_status: "not_sendable" }).sendable).toBe(false);
    expect(evaluateOutboundSendability({ ...base, compliance_status: "blocked" }).sendable).toBe(false);
    expect(evaluateOutboundSendability({ ...base, status: "bounced" }).sendable).toBe(false);
  });

  it("optionally requires reveal", () => {
    expect(evaluateOutboundSendability({ ...base }, { require_reveal: true }).sendable).toBe(true);
    expect(evaluateOutboundSendability({ ...base, reveal_status: "pending" }, { require_reveal: true }).sendable).toBe(false);
  });

  it("provider truth only escalates suppression", () => {
    const patch = mergeProviderTruthSafely(base, { hard_bounced: true });
    expect(patch.hard_bounced).toBe(true);
    expect(mergeProviderTruthSafely({ ...base, hard_bounced: true }, { hard_bounced: false }).hard_bounced).toBeUndefined();
  });

  const scope = { business_id: "640de582-a112-4d16-a221-03c27f00c6ec", campaign_id: "4664652" };
  const approved: SendabilityContact = {
    ...base, source: "crm_upload", email_verified_status: "unknown", sendable_status: "needs_review",
    tags: [`email-risk-approved:${scope.business_id}:${scope.campaign_id}`],
  };

  it("accepts explicitly approved catch-all uncertainty only in the existing campaign", () => {
    const contact = { ...approved, email_verified_status: "catch_all_risky" };
    expect(evaluateOutboundSendability(contact, scope).sendable).toBe(true);
    expect(evaluateOutboundSendability(contact).sendable).toBe(false);
    expect(evaluateOutboundSendability(contact, { ...scope, campaign_id: "4103531" }).sendable).toBe(false);
    expect(evaluateOutboundSendability(contact, { ...scope, business_id: "other-business" }).sendable).toBe(false);
    expect(evaluateOutboundSendability({ ...contact, tags: [] }, scope).sendable).toBe(false);
    expect(evaluateOutboundSendability({ ...contact, source: "research" }, scope).sendable).toBe(false);
  });

  it("accepts reviewed unverified uploaded email without inventing verification", () => {
    const result = evaluateOutboundSendability(approved, scope);
    expect(result.sendable).toBe(true);
    expect(result.snapshot.email_verified_status).toBe("unknown");
    expect(result.snapshot.sendable_status).toBe("needs_review");
    expect(result.snapshot.email_risk_approval_scope).toBe(approved.tags?.[0]);
  });

  it("never reuses bounced data even with the same founder risk approval", () => {
    const result = evaluateOutboundSendability({ ...approved, hard_bounced: true }, scope);
    expect(result.sendable).toBe(false);
    expect(result.hard_blockers).toContain("hard_bounced");
  });

  it("never resends to an unsubscribed person even with founder risk approval", () => {
    const result = evaluateOutboundSendability({ ...approved, unsubscribed_at: "2026-12-03T10:28:12Z" }, scope);
    expect(result.sendable).toBe(false);
    expect(result.hard_blockers).toContain("unsubscribed");
  });

  it("risk approval cannot override invalid emails, suppression or compliance", () => {
    expect(evaluateOutboundSendability({ ...approved, email_verified_status: "invalid" }, scope).sendable).toBe(false);
    expect(evaluateOutboundSendability({ ...approved, email: "bad-address" }, scope).sendable).toBe(false);
    expect(evaluateOutboundSendability({ ...approved, is_globally_suppressed: true }, scope).sendable).toBe(false);
    expect(evaluateOutboundSendability({ ...approved, do_not_contact_at: "2026-12-03T10:28:12Z" }, scope).sendable).toBe(false);
    expect(evaluateOutboundSendability({ ...approved, compliance_status: "blocked" }, scope).sendable).toBe(false);
  });
});
