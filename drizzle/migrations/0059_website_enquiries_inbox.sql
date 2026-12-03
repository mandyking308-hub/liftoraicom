alter table public.kindnesss_commercial_enquiries add column contact_id uuid;
create index kindnesss_commercial_enquiries_contact on public.kindnesss_commercial_enquiries (contact_id);

create table public.website_enquiry_settings (
  id integer primary key check (id = 1),
  reply_mailbox_email text not null,
  sending_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);
grant select on public.website_enquiry_settings to authenticated;
grant all on public.website_enquiry_settings to service_role;
alter table public.website_enquiry_settings enable row level security;
create policy "founder admin read website enquiry settings"
on public.website_enquiry_settings for select to authenticated
using ((select public._is_founder_or_admin()));
insert into public.website_enquiry_settings (id, reply_mailbox_email) values (1, 'global.solutions.management@joingsm.com');

create or replace function public.crm_link_website_enquiries()
returns integer language plpgsql security definer set search_path = public as $$
declare v_rows jsonb; n int := 0;
begin
  if not public._is_founder_or_admin() then raise exception 'forbidden'; end if;
  select jsonb_agg(jsonb_build_object(
    'email', e.contact_email,
    'first_name', split_part(coalesce(e.contact_name,''), ' ', 1),
    'last_name', nullif(trim(substr(coalesce(e.contact_name,''), length(split_part(coalesce(e.contact_name,''), ' ', 1)) + 1)), ''),
    'company', e.organisation_name, 'role', e.role_title, 'country', e.country))
  into v_rows
  from public.kindnesss_commercial_enquiries e where e.contact_id is null;
  if v_rows is null then return 0; end if;
  perform public.crm_import_contacts(v_rows, 'Website enquiry', 'kindnesss_website_enquiry');
  update public.kindnesss_commercial_enquiries e set contact_id = c.id
  from public.contacts c
  where e.contact_id is null and lower(c.email) = lower(e.contact_email);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.crm_link_website_enquiries() from public, anon;
grant execute on function public.crm_link_website_enquiries() to authenticated;