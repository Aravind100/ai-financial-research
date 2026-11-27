-- Run in Supabase SQL Editor. This schema is for the next persistence milestone.
create extension if not exists pgcrypto;

create table if not exists public.research_jobs (
  id uuid primary key default gen_random_uuid(),
  research_type text not null check (research_type in ('stock','mutual_fund','sector','ipo','index','portfolio')),
  mode text not null,
  subject text not null,
  exchange text check (exchange in ('NSE','BSE') or exchange is null),
  request_payload jsonb not null default '{}'::jsonb,
  status text not null default 'queued' check (status in ('queued','running','completed','failed','expired')),
  error_message text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  expires_at timestamptz
);

create table if not exists public.research_sources (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.research_jobs(id) on delete cascade,
  source_name text not null,
  source_url text,
  source_type text,
  published_at timestamptz,
  retrieved_at timestamptz not null default now(),
  notes text
);

create table if not exists public.research_reports (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null unique references public.research_jobs(id) on delete cascade,
  report_title text not null,
  storage_path text,
  mime_type text not null default 'application/pdf',
  file_size_bytes bigint,
  created_at timestamptz not null default now(),
  expires_at timestamptz
);

create index if not exists research_jobs_created_at_idx on public.research_jobs(created_at desc);
create index if not exists research_jobs_status_idx on public.research_jobs(status);
create index if not exists research_sources_job_id_idx on public.research_sources(job_id);

-- Do not enable anonymous table access. Keep tables private and access them only through the backend.
-- Add RLS policies only after choosing a secure ownership / guest-token model.
