# Older Apollo review — 4 December 2026

## Founder-approved changes
- Archived the exact 38 IDs audited outside campaigns: five missing-email records, one explicitly blocked record and 32 other contacts. Original details, relationships, correspondence and suppression remain stored. No physical deletion.
- Added dated `founder_archive:crm_review_2026_12_04` tags and `archived_at`; operation required exactly 38 matching non-Apollo, non-campaign records before proceeding.
- Retained all 911 older Apollo Education contacts. No campaign additions, provider mutations, verification changes or sending-gate changes.

## Live evidence
- Database readback: 9,073 active non-internal CRM records; 8,162 recorded in campaigns; 911 outside campaigns, all sourced from `apollo_education_csv_2026_10`, all Education, zero contact blocks.
- All 38 selected records confirmed archived; the explicitly blocked record still has its suppression flag and do-not-contact timestamp.
- “Verified email · not blocked” remains a factual subset, not a claim about the whole approved audience. Unknown and catch-all statuses are displayed separately from recorded contact blocks and campaign membership.

## Acceptance
- Reproduced `crm_people_search` HTTP 500 / statement timeout on the outside-campaign review. Added migration 0062 partial lower-email index on active Smartlead snapshots; same signed-in flow passed afterwards.
- Real founder session on desktop 1280×1800 and mobile 390×844: 911 match, first page 1–50, person sheet opened, next page 51–100, total list 9,073, Review Education contacts returned to 911. No page overflow or runtime errors.
- 16 focused email-record, recorded-history and batching tests passed. Automatic build OK.
- Source changes are ready for founder publication; this verification does not establish deployment of the updated frontend to the custom domain.