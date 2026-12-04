import { describe, expect, it } from "vitest";
import { conversationStatus, isFollowUpDue } from "./conversationStatus";

const t = "2026-12-04T10:00:00Z";
describe("conversationStatus", () => {
  it("closed stays closed", () => {
    expect(conversationStatus({ closed: true, lastInboundAt: t, outbound: [] })).toBe("closed");
  });
  it("new message with nothing sent needs a reply", () => {
    expect(conversationStatus({ closed: false, lastInboundAt: t, outbound: [] })).toBe("needs_reply");
  });
  it("unsent draft is draft waiting", () => {
    expect(conversationStatus({ closed: false, lastInboundAt: t, outbound: [{ status: "approved", at: null }] })).toBe("draft_waiting");
  });
  it("reply sent after their message is replied", () => {
    expect(conversationStatus({ closed: false, lastInboundAt: t, outbound: [{ status: "sent", at: "2026-12-04T11:00:00Z" }] })).toBe("replied");
  });
  it("they wrote again after our reply: needs reply", () => {
    expect(conversationStatus({ closed: false, lastInboundAt: t, outbound: [{ status: "sent", at: "2026-12-03T11:00:00Z" }] })).toBe("needs_reply");
  });
});

describe("isFollowUpDue", () => {
  const today = new Date("2026-12-04T12:00:00Z");
  it("due today or overdue for open deals", () => {
    expect(isFollowUpDue({ stage: "interested", follow_up_on: "2026-12-04" }, today)).toBe(true);
    expect(isFollowUpDue({ stage: "proposal_sent", follow_up_on: "2026-12-01" }, today)).toBe(true);
  });
  it("not due in future or when won/lost", () => {
    expect(isFollowUpDue({ stage: "interested", follow_up_on: "2026-12-05" }, today)).toBe(false);
    expect(isFollowUpDue({ stage: "won", follow_up_on: "2026-12-01" }, today)).toBe(false);
  });
});
