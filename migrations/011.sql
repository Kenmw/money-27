create table request_versions(id uuid primary key references journal deferrable initially deferred,payload jsonb not null);
