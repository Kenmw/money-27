create table recurring(id uuid primary key,line income_line not null,account uuid references accounts not null,cost numeric(16,2) check(cost>0),memo text not null,active boolean default true);
create table confirmations(template uuid references recurring,start date,entry uuid references journal,primary key(template,start));
