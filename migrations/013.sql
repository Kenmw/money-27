-- Replaying a saved batch must never apply a move to the limits twice.
create table budget_requests (
  id uuid primary key,
  payload jsonb not null,
  created timestamptz not null default now()
);
create index budget_versions_by_month on budget_versions(start, changed desc);
create index postings_by_category on postings(category) where category is not null;

-- Use opaque navigation identifiers. Names and amounts stay out of URLs.
alter table categories add column public_id uuid not null unique default gen_random_uuid();
alter table goals add column public_id uuid not null unique default gen_random_uuid();
