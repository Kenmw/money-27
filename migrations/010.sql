create table repayments(entry uuid primary key references journal, loan uuid references loans,principal numeric(16,2),interest numeric(16,2),charges numeric(16,2));
insert into categories(name) values ('Loan interest') on conflict do nothing;
