-- Disable only the new publishers. Keep existing message delivery and polling.
begin;
alter table public.support_messages disable trigger support_receipt_invalidation;
alter table public.support_case_history disable trigger support_case_invalidation;
commit;
