-- Agative — Supabase schema
-- Run this in the Supabase SQL editor (or via the CLI) once per project.
-- The backend connects with the SERVICE ROLE key, which bypasses RLS.
-- RLS is enabled with NO public policies so the anon/public key cannot
-- read or write these tables directly from the browser.

-- ── generations ────────────────────────────────────────
create table if not exists public.generations (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  prompt      text not null,
  result      jsonb not null,
  model       text,
  ip          text
);

create index if not exists generations_created_at_idx
  on public.generations (created_at desc);

alter table public.generations enable row level security;
-- No policies => only the service role (backend) can access it.

-- ── waitlist ───────────────────────────────────────────
create table if not exists public.waitlist (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  email       text not null unique,
  source      text
);

alter table public.waitlist enable row level security;
-- No policies => browser clients can't enumerate emails; backend upserts via service role.
