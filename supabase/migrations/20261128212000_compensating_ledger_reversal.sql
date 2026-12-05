begin;
-- An adjustment is a new, independently audited completed entry. The original
-- row remains immutable. Its primary key determines the unique reversal reference.
create or replace function public.reverse_completed_ledger_entry(p_original uuid,p_reason text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare original public.ledger_entries%rowtype; inverse text;
begin
 if not exists(select from public.admin_roles where user_id=auth.uid() and role in ('ADMIN','SUPER_ADMIN')) then
   raise exception 'Authorized staff required' using errcode='42501';
 end if;
 if nullif(btrim(p_reason),'') is null or length(p_reason)>500 then raise exception 'Reversal reason required'; end if;
 select * into strict original from public.ledger_entries where id=p_original;
 if original.status <> 'completed' or original.category='reversal' or original.amount<=0 then
   raise exception 'Entry is not eligible for reversal';
 end if;
 if original.debit=original.amount and coalesce(original.credit,0)=0 then inverse='deposit';
 elsif original.credit=original.amount and coalesce(original.debit,0)=0 then inverse='withdrawal';
 else raise exception 'Entry has ambiguous posting amounts'; end if;
 return public.create_ledger_entry(original.account_id,original.member_id,'reversal:'||original.id,
   inverse,original.amount,p_reason,'reversal','completed');
end; $$;
revoke all on function public.reverse_completed_ledger_entry(uuid,text) from public,anon,authenticated;
grant execute on function public.reverse_completed_ledger_entry(uuid,text) to authenticated;
commit;
