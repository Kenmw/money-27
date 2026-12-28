-- Existing goals may have deposits in multiple accounts. Only new goals
-- explicitly assigned an account restrict their deposits and withdrawals.
alter table goals add column reserve uuid references accounts(id);
