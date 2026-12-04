/** Shared conversation status rules for Latest replies and Website enquiries. */
export type ConversationStatus = "needs_reply" | "draft_waiting" | "replied" | "closed";

export type OutboundItem = { status: string; at: string | null };

const OPEN_DRAFT = new Set(["draft", "approved", "sending", "send_unknown"]);

/**
 * Closed always wins. A reply sent after their latest message means Replied.
 * Otherwise an unsent draft means Draft waiting, else Needs reply.
 */
export function conversationStatus(input: { closed: boolean; lastInboundAt: string; outbound: OutboundItem[] }): ConversationStatus {
  if (input.closed) return "closed";
  const inbound = new Date(input.lastInboundAt).getTime();
  const answered = input.outbound.some((o) => o.status === "sent" && o.at && new Date(o.at).getTime() >= inbound);
  if (answered) return "replied";
  if (input.outbound.some((o) => OPEN_DRAFT.has(o.status))) return "draft_waiting";
  return "needs_reply";
}

export const STATUS_LABEL: Record<ConversationStatus, string> = {
  needs_reply: "Needs reply", draft_waiting: "Draft waiting", replied: "Replied", closed: "Closed",
};
export const STATUS_TONE: Record<ConversationStatus, string> = {
  needs_reply: "red", draft_waiting: "amber", replied: "green", closed: "grey",
};
const ORDER: Record<ConversationStatus, number> = { needs_reply: 0, draft_waiting: 1, replied: 2, closed: 3 };
export const byStatusPriority = (a: ConversationStatus, b: ConversationStatus) => ORDER[a] - ORDER[b];

export type PipelineStage = "interested" | "proposal_sent" | "won" | "lost";
export const PIPELINE_STAGES: { value: PipelineStage; label: string }[] = [
  { value: "interested", label: "Interested" },
  { value: "proposal_sent", label: "Proposal sent" },
  { value: "won", label: "Won" },
  { value: "lost", label: "Lost" },
];

/** A follow-up is due when it is an open deal with a date on or before today. */
export function isFollowUpDue(deal: { stage: PipelineStage; follow_up_on: string | null }, today = new Date()): boolean {
  if (!deal.follow_up_on || deal.stage === "won" || deal.stage === "lost") return false;
  const iso = today.toISOString().slice(0, 10);
  return deal.follow_up_on <= iso;
}
