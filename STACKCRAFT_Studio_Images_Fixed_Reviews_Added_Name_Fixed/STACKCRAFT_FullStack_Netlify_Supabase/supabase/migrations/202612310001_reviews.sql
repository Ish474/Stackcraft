create extension if not exists pgcrypto;


-- Public website reviews. New submissions remain pending until an administrator
-- approves them; the public API only returns APPROVED records.
create table if not exists public.reviews (
 id uuid primary key default gen_random_uuid(),
 name text not null check (char_length(name) between 1 and 80),
 company text,
 rating smallint not null check (rating between 1 and 5),
 message text not null check (char_length(message) between 15 and 1500),
 status text not null default 'PENDING' check (status in ('PENDING','APPROVED','REJECTED')),
 admin_notes text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists reviews_status_created_idx
 on public.reviews(status, created_at desc);
alter table public.reviews enable row level security;
-- No anon/authenticated policies. Netlify Functions access this table with the
-- server-only service key. Do not expose SUPABASE_SERVICE_ROLE_KEY in the browser.
