-- STACKCRAFT Studio CRM schema. Safe for the existing initial inquiries table.
create extension if not exists pgcrypto;

-- Keep the already-created inquiries table and add fields needed by the CRM.
alter table public.inquiries add column if not exists updated_at timestamptz not null default now();
alter table public.inquiries add column if not exists source text not null default 'website';
alter table public.inquiries add column if not exists admin_notes text;

create table if not exists public.clients (
 id uuid primary key default gen_random_uuid(),
 company text not null,
 contact_name text not null,
 email text not null,
 phone text,
 source_inquiry_id uuid unique references public.inquiries(id) on delete set null,
 notes text,
 created_at timestamptz not null default now()
);

create table if not exists public.projects (
 id uuid primary key default gen_random_uuid(),
 project_number text not null unique,
 client_id uuid not null references public.clients(id),
 inquiry_id uuid unique references public.inquiries(id) on delete set null,
 name text not null,
 scope text not null,
 total numeric(14,2) not null check(total > 0),
 status text not null default 'ACTIVE' check(status in ('ACTIVE','ON_HOLD','COMPLETED','CANCELLED')),
 start_date date,
 due_date date,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);

create table if not exists public.milestones (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.projects(id) on delete cascade,
 title text not null,
 percentage numeric(5,2) not null check(percentage > 0 and percentage <= 100),
 amount numeric(14,2) not null check(amount >= 0),
 status text not null default 'PENDING' check(status in ('PENDING','DUE','PAID')),
 sort_order integer not null default 1,
 due_date date,
 created_at timestamptz not null default now()
);

create table if not exists public.payments (
 id uuid primary key default gen_random_uuid(),
 payment_number text unique not null,
 project_id uuid not null references public.projects(id) on delete cascade,
 amount numeric(14,2) not null check(amount > 0),
 method text not null,
 reference text,
 received_on timestamptz not null default now(),
 status text not null default 'PENDING_VERIFICATION' check(status in ('PENDING_VERIFICATION','VERIFIED','REJECTED')),
 admin_notes text,
 verified_at timestamptz,
 created_at timestamptz not null default now()
);

create table if not exists public.contracts (
 id uuid primary key default gen_random_uuid(),
 contract_number text unique not null,
 project_id uuid not null references public.projects(id) on delete cascade,
 inquiry_id uuid references public.inquiries(id) on delete set null,
 title text not null,
 terms text not null,
 status text not null default 'DRAFT' check(status in ('DRAFT','SENT','SIGNED','CANCELLED')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);

create index if not exists inquiries_email_idx on public.inquiries(email);
create index if not exists inquiries_status_created_idx on public.inquiries(status,created_at desc);
create index if not exists projects_client_idx on public.projects(client_id);
create index if not exists payments_project_status_idx on public.payments(project_id,status);
create index if not exists contracts_project_idx on public.contracts(project_id);

alter table public.inquiries enable row level security;
alter table public.clients enable row level security;
alter table public.projects enable row level security;
alter table public.milestones enable row level security;
alter table public.payments enable row level security;
alter table public.contracts enable row level security;

-- No anon/authenticated policies: browser access is intentionally denied.
-- Netlify Functions use SUPABASE_SERVICE_ROLE_KEY server-side after validating
-- admin identity. Never expose that key in browser JavaScript or GitHub.

create table if not exists public.quotations (
 id uuid primary key default gen_random_uuid(),
 quotation_number text not null unique,
 inquiry_id uuid references public.inquiries(id) on delete set null,
 client_id uuid references public.clients(id) on delete set null,
 project_id uuid references public.projects(id) on delete set null,
 title text not null,
 description text not null,
 amount numeric(14,2) not null check(amount > 0),
 valid_until date,
 status text not null default 'DRAFT' check(status in ('DRAFT','SENT','ACCEPTED','REJECTED','EXPIRED')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists quotations_status_created_idx on public.quotations(status,created_at desc);
alter table public.quotations enable row level security;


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
