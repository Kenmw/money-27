alter table providers add column loan_model text,add column verified timestamptz,add column revision uuid default gen_random_uuid(),add column tests integer not null default 0;
create table recovery (
 id boolean primary key default true check(id), email text not null, secret text not null, last_step bigint not null,
 failures int not null default 0, locked_until timestamptz
);
create table recovery_challenges (
 kind text primary key check(kind in ('enroll','reset')), digest text unique not null, expires timestamptz not null,
 attempts integer not null default 0, email text, secret text, session_id text, created timestamptz default now()
);
