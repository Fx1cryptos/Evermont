-- Forward replacement: reject all sample flags before precedence, filtering and paging.
begin;
set local lock_timeout = '5s';
-- Requires the existing invoker RPC. Preserve caller RLS and all recorded rows.

-- One read-only page from the caller's accounts. The optional historical register
-- differs between installations; only known fields are projected to the caller.
create or replace function public.member_activity_page(
  p_page integer, p_account uuid, p_search text, p_status text,
  p_side text, p_from timestamptz, p_until timestamptz, p_sort text
) returns table (
  id uuid, account_id uuid, member_id uuid, created_at timestamptz, source text,
  reference_id text, entry_type text, category text, description text, status text,
  amount text, debit text, credit text, balance_after text
) language plpgsql stable security invoker set search_path='' as $$
declare
  owner_id uuid := auth.uid();
  register_sql text := '';
begin
  if owner_id is null then raise exception 'Sign in required' using errcode='42501'; end if;
  if p_page is null or p_page not between 0 and 214748364 or length(p_search)>200
    or p_sort is null or p_sort not in ('newest','oldest','highest','lowest')
    or (p_side is not null and p_side not in ('credit','debit')) then
    raise exception 'Invalid history filter' using errcode='22023';
  end if;

  if to_regclass('public.transactions') is not null then
    register_sql := $register$
      union all
      select t.id,t.account_id,t.created_at,'transactions',to_jsonb(t)
      from public.transactions t join public.accounts a on a.id=t.account_id
      where t.user_id=$1 and a.user_id=$1 and ($2 is null or a.id=$2)
        and not exists (select 1 from public.ledger_entries l join public.accounts la on la.id=l.account_id
          where l.id=t.id and l.member_id=$1 and la.user_id=$1 and coalesce(nullif(to_jsonb(l)->'is_demo','null'::jsonb),'false'::jsonb)='false'::jsonb
        and coalesce(to_jsonb(l)->>'description','') !~* '^[[:space:]]*[[]demo[]]'
        and coalesce(nullif(to_jsonb(l)->'is_sample','null'::jsonb),'false'::jsonb)='false'::jsonb
        and coalesce(nullif(to_jsonb(l)->'isSample','null'::jsonb),'false'::jsonb)='false'::jsonb)
    $register$;
  end if;
  -- SQL fragments contain no user input. Postgres binds every caller value.
  return query execute format($page$
    with recorded(id,account_id,created_at,src,j) as (
      select l.id,l.account_id,l.created_at,'ledger_entries',to_jsonb(l)
      from public.ledger_entries l join public.accounts a on a.id=l.account_id
      where a.user_id=$1 and l.member_id=$1 and ($2 is null or a.id=$2)
      %s
    ), fields as (
      select *, coalesce(nullif(j->>'entry_type',''),case when src='transactions' then case
        when lower(j->>'direction') in ('credit','deposit','in','incoming') then 'credit'
        when lower(j->>'direction') in ('debit','withdrawal','out','outgoing') then 'debit' end end) as kind,
        case when j->>'debit' ~ '^-?[0-9]+([.][0-9]+)?$' then (j->>'debit')::numeric end as d,
        case when j->>'credit' ~ '^-?[0-9]+([.][0-9]+)?$' then (j->>'credit')::numeric end as c,
        case when j->>'amount' ~ '^-?[0-9]+([.][0-9]+)?$' then (j->>'amount')::numeric end as n
      from recorded where coalesce(nullif(j->'is_demo','null'::jsonb),'false'::jsonb)='false'::jsonb
        and coalesce(j->>'description','') !~* '^[[:space:]]*[[]demo[]]'
        and coalesce(nullif(j->'is_sample','null'::jsonb),'false'::jsonb)='false'::jsonb
        and coalesce(nullif(j->'isSample','null'::jsonb),'false'::jsonb)='false'::jsonb
        and ($3 is null or created_at >= $3) and ($4 is null or created_at < $4)
        and ($5 is null or j->>'status'=$5)
    ), classified as (
      select *,case when c>0 and coalesce(d,0)<=0 then 'credit' when d>0 and coalesce(c,0)<=0 then 'debit'
        when lower(trim(kind)) in ('deposit','interest','opening_balance','credit','inheritance') then 'credit'
        when lower(trim(kind)) in ('withdrawal','fee','transfer','debit','payment') then 'debit'
        when lower(trim(j->>'category')) in ('deposit','interest','opening_balance') then 'credit'
        when lower(trim(j->>'category')) in ('withdrawal','fee','transfer','transfer-out','ach') or n<0 then 'debit'
        else 'unknown' end as side from fields
    ), matching as (
      select *,abs(case when side='credit' and c>0 then c when side='debit' and d>0 then d
        else coalesce(n,case side when 'credit' then c when 'debit' then d end) end) as magnitude
      from classified where ($6 is null or side=$6) and
        strpos(lower(concat_ws(' ',j->>'description',j->>'category',kind,j->>'reference_id')),lower(coalesce($7,'')))>0
    )
    select id,account_id,$1,created_at,src,j->>'reference_id',kind,j->>'category',j->>'description',
      j->>'status',j->>'amount',j->>'debit',j->>'credit',j->>'balance_after'
    from matching order by %s limit 11 offset $8
  $page$,register_sql,case p_sort when 'highest' then 'magnitude desc nulls last, created_at desc nulls last,id desc'
    when 'lowest' then 'magnitude asc nulls last, created_at desc nulls last,id desc'
    when 'oldest' then 'created_at asc nulls last,id asc' else 'created_at desc nulls last,id desc' end)
  using owner_id,p_account,p_from,p_until,p_status,p_side,p_search,p_page::bigint*10;
end $$;
revoke all on function public.member_activity_page(integer,uuid,text,text,text,timestamptz,timestamptz,text) from public,anon;
grant execute on function public.member_activity_page(integer,uuid,text,text,text,timestamptz,timestamptz,text) to authenticated;
commit;
