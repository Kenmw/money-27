alter table budgets add fixed boolean not null default false, add override_limit boolean not null default true;
create table allocations(id bigserial primary key,fy int,category text references categories,amount numeric(16,2),quarters jsonb,created timestamptz default now());
create table reopenings(start date, reason text check(length(trim(reason))>0), created timestamptz default now());
create function guard_period() returns trigger language plpgsql as $$
declare boundary date;
begin
boundary:=date_trunc('month',new.attributed-24)::date+24;
if (now() at time zone 'Africa/Blantyre')::date >= boundary+interval '1 month 3 days' and not exists(select from reopenings where start=boundary and created>now()-interval '1 hour') then raise exception 'Period locked'; end if;
return new;
end $$;
create trigger period_lock before insert on journal for each row execute function guard_period();
