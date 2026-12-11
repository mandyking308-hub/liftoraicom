/** Campaign rhythm: 4 emails, 7 days apart, then the same 4-email round every 3 months, with no end. */
export const EMAILS_PER_ROUND = 4;
export const DAYS_BETWEEN_EMAILS = 7;
export const MONTHS_BETWEEN_ROUNDS = 3;

/** Page-only retirement: preserve the pilot's records, provider state and background sync. */
export function isEmailOutreachCampaignVisible(businessId: string, campaignReference: string | number | null | undefined): boolean {
  return businessId !== "640de582-a112-4d16-a221-03c27f00c6ec" ||
    !(/(^|\D)4103531(\D|$)/.test(String(campaignReference ?? "")) ||
      campaignReference === "Kindnesss pilot test (5 people)");
}

export type ScheduledEmail = { round: number; step: number; at: Date };

const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86400000);
const addMonths = (d: Date, n: number) => { const x = new Date(d); x.setUTCMonth(x.getUTCMonth() + n); return x; };

/** Real-world changes to the plain rhythm: a founder pause with a restart date, and the stored next quarterly round. */
export type ScheduleAdjust = { pausedFrom?: Date | null; resumeAt?: Date | null; nextRoundAt?: Date | null };

/** Every email between `from` and `to` for a campaign that first sent at `start`.
 *  Emails of the current round falling on/after a pause move later by the pause length;
 *  later rounds follow the stored next round date. */
export function scheduleBetween(start: Date, from: Date, to: Date, adj: ScheduleAdjust = {}): ScheduledEmail[] {
  const out: ScheduledEmail[] = [];
  const gap = adj.pausedFrom && adj.resumeAt && adj.resumeAt > adj.pausedFrom ? adj.resumeAt.getTime() - adj.pausedFrom.getTime() : 0;
  let anchorRound = 0;
  // The stored next round is the round whose ordinary date lies closest to it.
  if (adj.nextRoundAt) {
    let best = Infinity;
    for (let r = 2; r < 400; r++) {
      const diff = Math.abs(addMonths(start, (r - 1) * MONTHS_BETWEEN_ROUNDS).getTime() - adj.nextRoundAt.getTime());
      if (diff < best) { best = diff; anchorRound = r; } else break;
    }
  }
  for (let round = 1; ; round++) {
    const roundStart = anchorRound && round >= anchorRound
      ? addMonths(adj.nextRoundAt!, (round - anchorRound) * MONTHS_BETWEEN_ROUNDS)
      : addMonths(start, (round - 1) * MONTHS_BETWEEN_ROUNDS);
    if (roundStart > to) break;
    for (let step = 1; step <= EMAILS_PER_ROUND; step++) {
      let at = addDays(roundStart, (step - 1) * DAYS_BETWEEN_EMAILS);
      const anchored = anchorRound && round >= anchorRound;
      if (gap && !anchored && at >= adj.pausedFrom!) at = new Date(at.getTime() + gap);
      if (at >= from && at <= to) out.push({ round, step, at });
    }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
}

/** The next email due after `now`. Always exists because rounds repeat forever. */
export function nextEmail(start: Date, now: Date, adj: ScheduleAdjust = {}): ScheduledEmail {
  return scheduleBetween(start, now, addMonths(now, MONTHS_BETWEEN_ROUNDS * 2 + 2), adj)[0];
}

/** Founder rule: each mailbox sends at most 25 emails a day. */
export const MAILBOX_DAILY_LIMIT = 25;

/** Most emails a set of mailboxes can send in one day. */
export const dailyEmailCapacity = (mailboxes: number) => Math.max(0, Math.floor(mailboxes)) * MAILBOX_DAILY_LIMIT;

/** New people per day so first emails plus follow-ups never pass the mailboxes' daily total. */
export const newPeoplePerDay = (mailboxes: number, emailsPerPerson = EMAILS_PER_ROUND) =>
  Math.floor(dailyEmailCapacity(mailboxes) / Math.max(1, emailsPerPerson));
