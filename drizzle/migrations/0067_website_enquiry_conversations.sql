alter table public.kindnesss_commercial_enquiries add column message text;

create table public.website_enquiry_messages (
  id uuid primary key default gen_random_uuid(),
  enquiry_row_id uuid not null references public.kindnesss_commercial_enquiries(id) on delete restrict,
  business_id uuid not null references public.businesses(id) on delete restrict,
  contact_id uuid,
  direction text not null check (direction in ('outbound','inbound')),
  status text not null check (status in ('draft','approved','sending','sent','send_unknown','failed','rejected','received')),
  subject text not null default '',
  body text not null default '',
  from_email text,
  to_email text not null,
  ai_generated boolean not null default false,
  provider_message_id text,
  error text,
  created_by uuid,
  approved_by uuid,
  approved_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.website_enquiry_messages to authenticated;
grant all on public.website_enquiry_messages to service_role;
alter table public.website_enquiry_messages enable row level security;
create policy "founder admin read website enquiry messages"
on public.website_enquiry_messages for select to authenticated
using ((select public._is_founder_or_admin()));
create index website_enquiry_messages_enquiry on public.website_enquiry_messages (enquiry_row_id, created_at);
create unique index website_enquiry_messages_one_open_draft on public.website_enquiry_messages (enquiry_row_id)
  where status in ('draft','approved','sending','send_unknown');