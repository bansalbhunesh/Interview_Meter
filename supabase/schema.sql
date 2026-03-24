create table if not exists public.analyses (
  id text primary key,
  created_at timestamptz not null default now(),
  candidate_name text not null,
  target_role text not null,
  source text not null check (source in ('deterministic', 'ai')),
  is_public boolean not null default true,
  score integer not null,
  band text not null,
  action text not null,
  share_text text not null,
  analysis_input jsonb not null,
  analysis_result jsonb not null
);

alter table public.analyses enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'analyses'
      and policyname = 'Allow public read for shared analyses'
  ) then
    create policy "Allow public read for shared analyses"
    on public.analyses
    for select
    using (is_public = true);
  end if;
end $$;
