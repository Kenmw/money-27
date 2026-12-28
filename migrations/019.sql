-- An optional Gmail sender is bound to the verified recipient. Only sealed values persist.
alter table recovery add column sender_secret text;
alter table recovery_challenges add column sender_secret text;
