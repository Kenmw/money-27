-- Keep one source occurrence and its payment history when a late bill moves.
alter table plan_items add column rescheduled date
  check (rescheduled is null or (kind='fixed' and not legacy and rescheduled>=start));
