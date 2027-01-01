-- مِعيار: source text extraction metadata
-- Additive only. Back up the database before applying.
begin;

alter table public.sources
  add column if not exists extracted_text text,
  add column if not exists extraction_status text not null default 'pending',
  add column if not exists extraction_method text,
  add column if not exists extraction_error text,
  add column if not exists file_mime_type text,
  add column if not exists file_size_bytes bigint;

alter table public.sources
  drop constraint if exists sources_extraction_status_check;

alter table public.sources
  add constraint sources_extraction_status_check
  check (extraction_status in ('pending','processing','completed','failed','needs_review'));

create index if not exists sources_extraction_status_idx
  on public.sources(extraction_status);

commit;
