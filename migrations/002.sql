alter table accounts add kind text not null default 'Cash' check(kind in ('Cash','Bank','Mobile money','Savings'));
create table cards(name text primary key, account uuid references accounts not null);
create table goals(name text primary key,target numeric(16,2) check(target>0),due date, monthly numeric(16,2) check(monthly>0));
create type income_line as enum ('Salary','Allowances','Hustles','Other');
create table forecasts(start date,line income_line, expected numeric(16,2) check(expected>=0),primary key(start,line));
create table journal(id uuid primary key,kind text not null,day date not null,attributed date not null,memo text not null default '',original numeric(16,2), currency char(3),rate numeric(22,8), reversal uuid unique references journal,created timestamptz default now());
create table postings(entry uuid not null references journal,account uuid references accounts,category text references categories on update cascade,line income_line,goal text references goals,value numeric(20,2) not null,check(num_nonnulls(account,category,line)<=1));
create index on postings(entry);
create index on journal(attributed);
insert into journal(id,kind,day,attributed) select id,'Opening',(now() at time zone 'Africa/Blantyre')::date,(now() at time zone 'Africa/Blantyre')::date from accounts;
insert into postings(entry,account,value) select id,id,opening from accounts union all select id,null,-opening from accounts;
insert into journal(id,kind,day,attributed,created) select id,'expense',purchased,purchased,created from expenses;
insert into postings(entry,account,category,value) select id,account,null,-cost from expenses union all select id,null,category,cost from expenses;
create function balanced() returns trigger language plpgsql as $$
begin
 if (select count(*)<2 or sum(value)<>0 from postings where entry=new.id) then raise exception 'Unbalanced journal';end if;
 return null;
end $$;
create constraint trigger verify_entry after insert on journal deferrable initially deferred for each row execute function balanced();
create view balances as select a.id,a.name,a.kind,sum(p.value) balance from accounts a join postings p on p.account=a.id group by a.id;
create view movements as select j.*,p.account,p.category,p.line,p.goal,p.value from journal j join postings p on j.id=p.entry;
