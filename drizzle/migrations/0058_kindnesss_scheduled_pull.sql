create table public.kindnesss_summary_snapshots (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  summary jsonb,
  status text not null check (status in ('ok','failed')),
  error_code text,
  outbox_status integer,
  fetched_at timestamptz not null default now()
);
grant select on public.kindnesss_summary_snapshots to authenticated;
grant all on public.kindnesss_summary_snapshots to service_role;
alter table public.kindnesss_summary_snapshots enable row level security;
create policy "founder admin read kindnesss summary snapshots"
on public.kindnesss_summary_snapshots for select to authenticated
using ((select public.has_role((select auth.uid()), 'founder')) or (select public.has_role((select auth.uid()), 'admin')));
create index kindnesss_summary_snapshots_business_fetched on public.kindnesss_summary_snapshots (business_id, fetched_at desc);

create table public.kindnesss_pull_schedule (
  id integer primary key check (id = 1),
  token text not null default encode(gen_random_bytes(32), 'hex'),
  enabled boolean not null default true
);
grant all on public.kindnesss_pull_schedule to service_role;
alter table public.kindnesss_pull_schedule enable row level security;
insert into public.kindnesss_pull_schedule (id) values (1);

select cron.schedule('kindnesss-pull-12h', '0 6,18 * * *', $$
  SELECT net.http_post(url := 'https://oiwbletmjhrhqksosphi.supabase.co/functions/v1/kindnesss-scheduled-pull',
    headers := jsonb_build_object('Content-Type','application/json','x-liftor-sync-token',(SELECT token FROM public.kindnesss_pull_schedule WHERE id=1 AND enabled)),
    body := '{}'::jsonb, timeout_milliseconds := 60000);
$$);