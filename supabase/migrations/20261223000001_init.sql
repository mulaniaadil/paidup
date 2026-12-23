-- PaidUp schema. Every write goes through the functions below, so the web app
-- and the MCP server share exactly the same rules.

create function public.today_ist() returns date
language sql stable set search_path = '' as
$$ select (now() at time zone 'Asia/Kolkata')::date $$;

create type public.case_status as enum (
  'draft','awaiting_buyer','confirmed','info_requested','disputed',
  'promised','promise_missed','partially_paid','paid','closed');
create type public.evidence_type as enum (
  'invoice','purchase_order','delivery_note','whatsapp','email','completion_proof','other');
create type public.actor_type as enum ('supplier','claude','buyer','system');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  business_name text not null default '',
  email text not null default '',
  phone text not null default '',
  created_at timestamptz not null default now()
);

create sequence public.case_reference_seq start 1001;

create table public.payment_cases (
  id uuid primary key default gen_random_uuid(),
  case_reference text not null unique default 'PU-' || nextval('public.case_reference_seq'),
  supplier_id uuid not null references public.profiles(id) on delete cascade,
  supplier_name text not null check (length(trim(supplier_name)) between 1 and 200),
  supplier_contact text,
  supplier_email text,
  supplier_phone text,
  buyer_name text not null check (length(trim(buyer_name)) between 1 and 200),
  buyer_contact text,
  buyer_email text,
  buyer_phone text,
  invoice_number text not null check (length(trim(invoice_number)) between 1 and 100),
  invoice_date date not null,
  due_date date not null,
  due_date_override boolean not null default false,
  amount numeric(14,2) not null check (amount > 0),
  amount_paid numeric(14,2) not null default 0 check (amount_paid >= 0),
  currency text not null default 'INR' check (currency ~ '^[A-Z]{3}$'),
  description text not null check (length(trim(description)) between 1 and 4000),
  purchase_order_number text,
  internal_notes text,
  status public.case_status not null default 'draft',
  share_token text not null unique
    default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint paid_not_over_amount check (amount_paid <= amount),
  constraint due_after_invoice check (due_date >= invoice_date or due_date_override)
);
create index payment_cases_supplier_idx on public.payment_cases (supplier_id, created_at desc);
-- Stops a retried request from creating the same case twice.
create unique index payment_cases_open_invoice_idx on public.payment_cases
  (supplier_id, lower(trim(buyer_name)), lower(trim(invoice_number))) where status <> 'closed';

create table public.evidence (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.payment_cases(id) on delete cascade,
  type public.evidence_type not null,
  title text not null check (length(trim(title)) between 1 and 200),
  evidence_date date,
  extracted_text text check (length(extracted_text) <= 8000),
  file_path text,
  file_name text,
  buyer_visible boolean not null default false,
  uploaded_at timestamptz not null default now()
);
create index evidence_case_idx on public.evidence (case_id);

create table public.buyer_responses (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.payment_cases(id) on delete cascade,
  response_type text not null check (response_type in ('confirm','missing','dispute','promise')),
  buyer_name text not null check (length(trim(buyer_name)) between 1 and 120),
  message text check (length(message) <= 2000),
  reason text,
  promised_payment_date date,
  outstanding_at_response numeric(14,2) not null,
  created_at timestamptz not null default now(),
  check ((response_type = 'promise') = (promised_payment_date is not null))
);
create index buyer_responses_case_idx on public.buyer_responses (case_id, created_at desc);

create table public.payment_commitments (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.payment_cases(id) on delete cascade,
  promised_date date not null,
  commitment_status text not null default 'active'
    check (commitment_status in ('active','kept','missed','replaced')),
  previous_promised_date date,
  recorded_by public.actor_type not null default 'buyer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payment_commitments_case_idx on public.payment_commitments (case_id, created_at desc);
create unique index one_active_commitment on public.payment_commitments (case_id)
  where commitment_status = 'active';

create table public.payment_records (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.payment_cases(id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0),
  payment_date date not null,
  reference text,
  notes text,
  created_at timestamptz not null default now()
);
create index payment_records_case_idx on public.payment_records (case_id);

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.payment_cases(id) on delete cascade,
  actor_type public.actor_type not null,
  actor_id text,
  event_type text not null,
  event_description text not null,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default clock_timestamp()
);
create index activity_logs_case_idx on public.activity_logs (case_id, created_at desc);

-- Only a SHA-256 hash of each connection key is stored.
create table public.mcp_keys (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.profiles(id) on delete cascade,
  label text not null,
  key_hash text not null unique,
  key_hint text not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
create index mcp_keys_supplier_idx on public.mcp_keys (supplier_id);

-- One place for every derived number.
create view public.case_overview with (security_invoker = on) as
select c.*,
  c.amount - c.amount_paid as outstanding,
  case when c.status in ('paid','closed') then 0
       else greatest(public.today_ist() - c.due_date, 0) end as days_overdue,
  (c.status not in ('paid','closed') and c.amount > c.amount_paid
    and (c.due_date < public.today_ist() or k.commitment_status = 'missed')) as is_overdue,
  k.promised_date, k.commitment_status, k.recorded_by as promise_recorded_by,
  r.created_at as last_response_at
from public.payment_cases c
left join lateral (select * from public.payment_commitments p
  where p.case_id = c.id order by p.created_at desc limit 1) k on true
left join lateral (select b.created_at from public.buyer_responses b
  where b.case_id = c.id order by b.created_at desc limit 1) r on true;

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, business_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''),
          coalesce(new.raw_user_meta_data->>'business_name',''), coalesce(new.email,''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
