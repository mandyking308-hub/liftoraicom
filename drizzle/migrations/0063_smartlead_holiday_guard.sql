create table public.smartlead_holiday_guard (
  provider_campaign_id text primary key,
  enabled boolean not null default true,
  token text not null default encode(gen_random_bytes(32), 'hex'),
  paused_by_guard boolean not null default false,
  paused_at timestamptz,
  resumed_at timestamptz,
  last_checked_at timestamptz,
  last_result jsonb
);
grant select on public.smartlead_holiday_guard to authenticated;
grant all on public.smartlead_holiday_guard to service_role;
alter table public.smartlead_holiday_guard enable row level security;
revoke select (token) on public.smartlead_holiday_guard from authenticated;
create policy "founder admin read holiday guard" on public.smartlead_holiday_guard for select to authenticated
using ((select public.has_role((select auth.uid()), 'founder')) or (select public.has_role((select auth.uid()), 'admin')));
insert into public.smartlead_holiday_guard (provider_campaign_id) values ('4664652');

select cron.schedule('smartlead-holiday-guard-daily', '30 6 * * *', $$
  SELECT net.http_post(url := 'https://oiwbletmjhrhqksosphi.supabase.co/functions/v1/smartlead-holiday-guard',
    headers := jsonb_build_object('Content-Type','application/json','x-liftor-sync-token',(SELECT token FROM public.smartlead_holiday_guard WHERE provider_campaign_id='4664652' AND enabled)),
    body := '{"stage":"holiday"}'::jsonb, timeout_milliseconds := 60000);
$$);