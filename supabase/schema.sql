-- DepositProof Supabase schema (free tier friendly)
-- Run in the Supabase SQL editor. RLS: service-role key used server-side only (Worker).

create table if not exists cases (
  id text primary key,
  snapshot jsonb not null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Optional: per-photo metadata if user enables cloud photo backup later.
create table if not exists photos (
  id text primary key,
  case_id text references cases(id) on delete cascade,
  room_id text not null,
  shot text not null,
  taken_at timestamptz,
  ts_source text,
  storage_path text,
  created_at timestamptz default now()
);
create index if not exists photos_case_idx on photos(case_id);

-- Supabase Storage bucket for photo backups (create via dashboard or SQL):
-- insert into storage.buckets (id, name, public) values ('depositproof', 'depositproof', false);
