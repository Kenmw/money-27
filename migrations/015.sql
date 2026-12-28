-- Legacy tables are retained. Seed each existing limit and forecast once.
create table plan_templates(
 id uuid primary key, anchor date not null, until_start date, rule text not null
 check(rule in ('weekly','fortnightly','monthly','quarterly','yearly')),
 details jsonb not null, generated_to date
);
create table plan_items(
 id uuid primary key default gen_random_uuid(), start date not null check(extract(day from start)=25),
 title text not null check(length(trim(title)) between 1 and 160),
 kind text not null check(kind in ('fixed','flexible','income','saving')),
 category text references categories, line income_line, goal text references goals,
 planned numeric(16,2) not null check(planned>=0),
 due date, template uuid references plan_templates, occurrence date,
 confirmed boolean not null default false, legacy boolean not null default false,
 skipped boolean not null default false, version int not null default 1,
 unique(template,occurrence),
 check(due is null or (due>=start and due<start+interval '1 month')),
 check(num_nonnulls(category,line,goal)=1 and (kind='income')=(line is not null) and (kind='saving')=(goal is not null))
);
create index plan_month on plan_items(start);
create table plan_allocations(
 item uuid references plan_items, entry uuid references journal, value numeric(20,2) not null check(value<>0),
 settled boolean not null default false, primary key(item,entry)
);
create index plan_entry on plan_allocations(entry);
create table plan_revisions(id bigserial primary key,item uuid references plan_items, snapshot jsonb not null, changed timestamptz not null default now());
create table plan_requests(id uuid primary key,payload jsonb not null);
create function log_plan() returns trigger language plpgsql as $$
begin insert into plan_revisions(item,snapshot) values(new.id,to_jsonb(new));return new;end $$;
create trigger log_plan after insert or update on plan_items for each row execute function log_plan();

-- A parent limit already includes child limits. Only the unassigned part is a separate item.
create view legacy_amounts as
 select b.start,b.category,b.fixed,greatest(0,b.planned-coalesce((select sum(x.planned) from budgets x join categories c on c.name=x.category where x.start=b.start and c.parent=b.category),0)) planned
 from budgets b;
insert into plan_items(start,title,kind,category,planned,legacy)
 select start,left(category,160),case when fixed then 'fixed' else 'flexible' end,category,planned,true from legacy_amounts;
insert into plan_items(start,title,kind,line,planned,legacy)
 select start,line::text,'income',line,coalesce(expected,0),true from forecasts;

-- Keep a legacy-only month usable by previous clients. Once named planning starts,
-- reject competing writes through the former category/forecast endpoints.
create function sync_old_plan() returns trigger language plpgsql as $$
begin
 perform pg_advisory_xact_lock(27002);
 if exists(select from plan_items where start=new.start and not legacy) then raise exception 'Use the monthly worksheet';end if;
 if tg_table_name='budgets' then
  update plan_items i set planned=l.planned, kind=case when l.fixed then 'fixed' else 'flexible' end, version=version+1
  from legacy_amounts l where i.start=new.start and l.start=i.start and l.category=i.category and i.legacy;
  insert into plan_items(start,title,kind,category,planned,legacy)
   select start,left(category,160),case when fixed then 'fixed' else 'flexible' end,category,planned,true from legacy_amounts l
   where l.start=new.start and not exists(select from plan_items i where i.start=l.start and i.category=l.category and i.legacy);
 else
  update plan_items set planned=new.expected,version=version+1 where start=new.start and line=new.line and legacy;
  if not found then insert into plan_items(start,title,kind,line,planned,legacy) values(new.start,new.line::text,'income',new.line,new.expected,true);end if;
 end if;
 return new;
end $$;
create trigger budget_bridge after insert or update on budgets for each row execute function sync_old_plan();
create trigger forecast_bridge after insert or update on forecasts for each row execute function sync_old_plan();

create view worksheet_limits as
 with totals as (
 select i.start,x.name category,sum(i.planned)::numeric(20,2) planned,bool_and(i.kind='fixed') fixed
 from plan_items i join categories c on i.category=c.name cross join lateral unnest(array[c.name,c.parent]) x(name)
 where not i.skipped and x.name is not null group by i.start,x.name)
 select t.*,coalesce(b.override_limit,true) override_limit from totals t left join budgets b using(start,category)
 where exists(select from plan_items i where i.start=t.start and not i.legacy)
 union all select start,category,planned,fixed,override_limit from budgets b where not exists(select from plan_items i where i.start=b.start and not i.legacy);
create view worksheet_income as
 select start,line,sum(planned)::numeric(20,2) expected from plan_items where line is not null and not skipped group by start,line;

create view item_status as
 select i.*,t.rule,
 coalesce((select sum(a.value) from plan_allocations a where a.item=i.id and not exists(select from journal j where j.reversal=a.entry)),0)::numeric(20,2) actual,
 exists(select from plan_allocations a where a.item=i.id and a.settled and not exists(select from journal j where j.reversal=a.entry)) settled
 from plan_items i left join plan_templates t on t.id=i.template;
