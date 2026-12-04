# Website enquiry recovery — 4 December 2026

## Live evidence, 08:35 UTC
- Signed-in founder opened Email outreach and pressed **Check enquiries**.
- Liftor returned HTTP 502 with safe error `kindnesss_handoff_not_configured`, source outbox status 503, aggregate feed status `ok`.
- Database readback confirms the failed snapshot at 08:35:53 UTC, source-open count six; no stored commercial enquiries recovered.
- Receiver probe with an unsigned empty body returned HTTP 401 `unknown_source`, rather than receiver-disabled HTTP 503. This proves refusal of unsigned input, not successful signed persistence.
- Desktop and 390px mobile displayed six open on Kindnesss, zero received in Liftor, transfer failure and reserved joingsm.com mailbox. Mobile had no horizontal overflow.
- Seven new transfer-outcome tests and eleven existing signed-handoff tests passed; automatic build OK.

## Diagnosis
Read-only Kindness Habits source snapshot at commit `2f2818ce` returns 503 `{enabled:false}` after worker authentication when `resolveLiftorConfig` fails. That resolver requires the explicit outbound-enable flag, allowed receiver URL and signing configuration. This result does not identify which individual configuration field is missing; no secret value or derived value was inspected.

The source worker loads stored business contact metadata but not message text; the signed event deliberately carries `message:null`. Six **open** enquiries can include historical or test records; oldest aggregate timestamp is August 20, before the November campaign. Their genuine commercial interest, consent and origin remain unverified.

## Changes made in Liftor
- Existing scheduled pull now also accepts verified founder/admin callers without exposing the locked scheduling token.
- Keeps the existing twice-daily cadence, fixed source URL, signed receiver, business isolation and external sending gates unchanged.
- Safe delivery-result validation distinguishes disabled configuration, failed counters, dead letters, invalid responses and missing outcome recording from successful delivery.
- Snapshot failure is independent of aggregate-feed health, and storage failures are returned visibly.
- Existing Website enquiries section has a manual check, transfer freshness, source-open count and clearly separate received-record count.

## Outstanding source-side work
The source project's settings and private records cannot be changed/read from this chat. The founder was given a repair request in `.lovable/reviews/kindnesss-enquiry-recovery.md` and asked for a CSV export. Source-side repair and signed end-to-end delivery must succeed before claiming recovered enquiries. A reserved mailbox and CRM link do not provide a working website reply sender; no Send control or sending gate was enabled.

No customer emails, campaign changes, migrations, private-source Data API probes, or publication were performed.