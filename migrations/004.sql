create table alerts(start date,category text,threshold int,created timestamptz default now(),primary key(start,category,threshold));
