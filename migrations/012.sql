create table receipt_lines(entry uuid references journal,position int,item jsonb not null,primary key(entry,position));
