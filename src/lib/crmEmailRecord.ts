export type EmailRecord = {
  email?: string | null;
  email_verified_status?: string | null;
  hard_bounced?: boolean | null;
  unsubscribed_at?: string | null;
  do_not_contact_at?: string | null;
  is_globally_suppressed?: boolean | null;
};

// Recorded email quality is independent of campaign membership or approval.
export function crmEmailRecord(record: EmailRecord) {
  const block = record.unsubscribed_at ? "unsubscribed"
    : record.hard_bounced ? "bounced"
    : record.do_not_contact_at || record.is_globally_suppressed ? "do_not_contact"
    : !record.email?.trim() ? "missing_email" : null;
  const status = record.email_verified_status;
  const assessment = status === "verified" ? "verified"
    : status === "catch_all" || status === "catch_all_risky" ? "catch_all"
    : status === "provided_by_contact" ? "provided_by_contact"
    : !status || status === "unknown" ? "not_recorded" : status;
  return { block, assessment };
}