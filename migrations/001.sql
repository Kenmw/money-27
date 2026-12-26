create table owner(id boolean primary key default true check(id), password text not null, step int default 0, annual numeric(16,2), fy int, preferences jsonb);
create table sessions(token text primary key, expires timestamptz not null);
create table categories(name text primary key);
insert into categories select unnest(array['Housing','Groceries','Transport','Utilities','Family support','Personal care','Entertainment','Subscriptions','Investments','R&D','Bank charges']);
create table accounts(id uuid primary key,name text unique not null,opening numeric(16,2) not null check(opening>=0));
create table budgets(category text references categories, start date, planned numeric(16,2) not null check(planned>=0),primary key(category,start));
create table expenses(id uuid primary key,account uuid not null references accounts, category text not null references categories, cost numeric(16,2) not null check(cost>0), purchased date not null,created timestamptz default now());
create index on expenses(purchased);
create index on expenses(account);
