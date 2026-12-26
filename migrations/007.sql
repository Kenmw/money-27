alter table categories add label text,add parent text references categories,add archived boolean not null default false,add position int default 0;
create unique index category_labels on categories(lower(coalesce(label,name)));
create table budget_versions(category text, start date,planned numeric,fixed boolean,changed timestamptz default now());
insert into budget_versions select category,start,planned,fixed from budgets;
create function track_limit() returns trigger language plpgsql as $$
begin
insert into budget_versions(category,start,planned,fixed) values(new.category,new.start,new.planned,new.fixed);
return new;
end $$;
create trigger version_limit after insert or update on budgets for each row execute function track_limit();
create table debts_history(loan uuid references loans,amount numeric,changed timestamptz default now());
insert into debts_history(loan,amount) select id,outstanding from loans;
create function track_principal() returns trigger language plpgsql as $$
begin
insert into debts_history(loan,amount) values(new.id,new.outstanding);
return new;
end $$;
create trigger debt_change after insert or update on loans for each row execute function track_principal();
create view category_movements as
select m.attributed,m.value,c.name from movements m join categories c on c.name=m.category
union all select m.attributed,m.value,c.parent from movements m join categories c on c.name=m.category where c.parent is not null;
