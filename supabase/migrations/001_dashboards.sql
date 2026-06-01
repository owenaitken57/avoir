-- Run this in the Supabase SQL editor to create the dashboards table.

create table if not exists public.dashboards (
  id uuid primary key default gen_random_uuid(),
  user_identifier text not null,
  name text not null,
  spec jsonb not null,
  columns jsonb not null,
  rows jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists dashboards_user_identifier_idx
  on public.dashboards (user_identifier);

alter table public.dashboards enable row level security;

create policy "Allow anonymous insert on dashboards"
  on public.dashboards
  for insert
  to anon, authenticated
  with check (true);

create policy "Allow anonymous select on dashboards"
  on public.dashboards
  for select
  to anon, authenticated
  using (true);
