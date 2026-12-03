create table public.kindnesss_commercial_enquiries (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  enquiry_id uuid not null unique,
  event_id uuid not null unique,
  contact_name text,
  contact_email text not null,
  organisation_name text,
  role_title text,
  country text,
  enquiry_type text,
  consent_contact boolean not null,
  occurred_at timestamptz not null,
  received_at timestamptz not null default now(),
  campaign_eligible boolean not null default false check (campaign_eligible = false)
);
grant select on public.kindnesss_commercial_enquiries to authenticated;
grant all on public.kindnesss_commercial_enquiries to service_role;
alter table public.kindnesss_commercial_enquiries enable row level security;
create policy "founder admin read kindnesss enquiries"
on public.kindnesss_commercial_enquiries for select to authenticated
using ((select public.has_role((select auth.uid()), 'founder')) or (select public.has_role((select auth.uid()), 'admin')));
create index kindnesss_commercial_enquiries_business_received on public.kindnesss_commercial_enquiries (business_id, received_at desc);
create index unified_inbound_receipts_auth_business on public.unified_inbound_receipts (authenticated_business_id);