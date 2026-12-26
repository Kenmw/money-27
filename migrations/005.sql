create table receipts(entry uuid primary key references journal,path text unique not null,mime text not null,digest text not null);
