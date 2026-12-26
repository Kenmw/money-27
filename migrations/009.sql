create table providers(id boolean primary key default true check(id),name text,endpoint text,model text,secret text,requests integer default 0);
