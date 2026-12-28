-- Waiving a historical balance must not remove the original plan.
alter table plan_items add column waived boolean not null default false;
create table login_window (
 id boolean primary key default true check(id), since timestamptz not null, attempts integer not null
);
