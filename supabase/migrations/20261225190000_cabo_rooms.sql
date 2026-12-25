create table public.cabo_rooms (
  code text primary key check (code ~ '^[A-Z]{4}$'),
  state jsonb not null,
  version integer not null default 1,
  updated_at timestamptz not null default now()
);
create index cabo_rooms_updated_at on public.cabo_rooms (updated_at);
-- Kein Zugriff aus dem Browser: nur die Server-Funktion darf an die Räume.
alter table public.cabo_rooms enable row level security;
revoke all on public.cabo_rooms from anon, authenticated;
grant select, insert, update, delete on public.cabo_rooms to service_role;
