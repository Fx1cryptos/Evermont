// Fixed read models only. The service client must never accept table/column names from the caller.
import { authenticateSupportUser, getBearerToken, getQueryString, getSupabaseAdmin, setJsonHeaders, type RequestLike, type ResponseLike } from './_lib/support.js'
import { readCurrencyTotals } from './_lib/dashboardTotals.js'
import { reportText } from '../shared/reportText.js'
import { accountReport } from './_lib/accountReports.js'
import { complaintCategories } from '../shared/supportCategories.js'

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
const memberFields = 'id,first_name,last_name,email,created_at,admin_roles()'
const ledgerFields = 'id,account_id,member_id,created_at,reference_id,entry_type,category,amount::text,status,accounts!inner(currency)'
export default async function handler(req: RequestLike, res: ResponseLike) {
  setJsonHeaders(res, 'GET, POST')
  const searching = req.method === 'POST' && req.query?.action === 'search' && ['members','transactions','register'].includes(getQueryString(req,'view') || '')
  const creditPost = req.method === 'POST' && getQueryString(req,'view') === 'credits' && getQueryString(req,'action') === 'post'
  const accountPost = req.method === 'POST' && getQueryString(req,'view') === 'account-operations'
  if (req.method !== 'GET' && !searching && !creditPost && !accountPost) return res.status(405).json({error:'Read-only endpoint.'})
  const token = getBearerToken(req)
  if (!token) return res.status(401).json({error:'Sign in required.'})
  try {
    const db = getSupabaseAdmin()
    const actor = await authenticateSupportUser(db, req)
    if (!actor) return res.status(401).json({error:'Session unavailable.'})
    if (actor.role !== 'SUPER_ADMIN') return res.status(403).json({error:'Verified Super Admin access required.'})
    const view = getQueryString(req,'view')
    if (creditPost || accountPost) {
      // The RPC runs as service_role. Verify the original session here, never its service JWT.
      const verified = await db.auth.getClaims(token)
      if (verified.error || verified.data?.claims.sub !== actor.id ||
          verified.data.claims.aal !== 'aal2' || !actor.hasVerifiedFactor) {
        return res.status(403).json({error:'A verified authenticator and multi-factor sign-in are required for financial operations.'})
      }
      if (accountPost) {
        // These legacy RPCs are not part of the inspected production contract.
        if (process.env.VERCEL_ENV === 'production' || process.env.VITE_REVIEW_BALANCE_WORKSPACE !== 'true')
          return res.status(503).json({error:'Account operations are unavailable pending database approval.'})
        const result = await accountReport(db,token,req.body)
        if (!result) return res.status(400).json({error:'Invalid account operation.'})
        return res.status(200).json(result)
      }
      const body = req.body as { member?: unknown; request?: unknown; operation?: unknown; units?: unknown; reason?: unknown } | null
      const target = body?.member
      const request = body?.request
      const operation = body?.operation
      const units = body?.units
      const reason = typeof body?.reason === 'string' ? body.reason.trim() : ''
      if (typeof target !== 'string' || !uuid.test(target) || target.toLowerCase()===actor.id.toLowerCase()
          || typeof request !== 'string' || !uuid.test(request)
          || typeof operation !== 'string' || !['issue','adjust','revoke'].includes(operation)
          || typeof units !== 'number' || !Number.isSafeInteger(units) || !units || Math.abs(units)>1000000
          || (operation==='issue' && units<0) || (operation==='revoke' && units>0)
          || !reason || reason.length>300) return res.status(400).json({error:'Invalid credit operation.'})
      const result = await db.rpc('post_evermont_credits',{
        p_actor:actor.id,p_member:target,p_request:request,p_operation:operation,p_units:units,p_reason:reason,
      })
      if (result.error?.code==='42501') return res.status(403).json({error:'Credit operation not authorized.'})
      if (result.error?.code==='P0002') return res.status(404).json({error:'Profile not found.'})
      if (result.error?.code==='23514') return res.status(409).json({error:'This adjustment would make the credit balance negative.'})
      if (result.error?.code==='23505') return res.status(409).json({error:'This request was already used for a different adjustment.'})
      if (result.error || typeof result.data!=='boolean') throw Error()
      return res.status(200).json({changed:result.data})
    }
    if (view === 'overview') {
      const count = (table:string) => db.from(table).select('id',{head:true,count:'exact'})
      const memberCount = () => db.from('profiles').select('id,admin_roles()',{count:'exact',head:true}).is('admin_roles',null)
      // Count profile rows, not account rows. The embedded inner relation filters
      // profiles to members with at least one account in the requested status;
      // each profile remains one root row even when it owns multiple accounts.
      const activeMemberCount = () => db.from('profiles')
        .select('id,admin_roles(),accounts!inner(id)',{count:'exact',head:true})
        .is('admin_roles',null).eq('accounts.status','active')
      const suspendedMemberCount = () => db.from('profiles')
        .select('id,admin_roles(),accounts!inner(id)',{count:'exact',head:true})
        .is('admin_roles',null).in('accounts.status',['inactive','frozen'])
      const queries = {
        accounts:count('accounts').in('account_type',['checking','savings','money_market']),
        openSupport:count('support_conversations').in('status',['open','pending_support','pending_member']),
        transactionsCompleted:count('transactions').eq('status','completed'),
        transactionsPending:count('transactions').eq('status','pending'),
        transactionsFailed:count('transactions').eq('status','failed'),
        transactionsReversed:count('transactions').eq('status','reversed'),
        members:memberCount(),
        active:activeMemberCount(), suspended:suspendedMemberCount(),
        completed:count('ledger_entries').eq('status','completed'), failed:count('ledger_entries').eq('status','failed'), reversed:count('ledger_entries').eq('status','reversed'),
        pending:count('ledger_entries').eq('status','pending'), requests:count('service_requests').eq('status','pending'),
        complaints:count('support_conversations').in('status',['open','pending_member','pending_support']).or(complaintCategories.map(c=>'subject.like."'+c+': *"').join(',')),
        unread:count('support_messages').eq('sender_role','member').eq('is_internal',false).eq('read_by_support',false),
      }
      const [counts,deposits,withdrawals,checking,savings,recent,alerts] = await Promise.all([
        Promise.all(Object.entries(queries).map(async ([key,q])=>{const r=await q; return [key,r.error?null:r.count]})),
        readCurrencyTotals(db,'deposit'), readCurrencyTotals(db,'withdrawal'), readCurrencyTotals(db,'checking'), readCurrencyTotals(db,'savings'),
        db.from('ledger_entries').select('id,entry_type,status,created_at').order('created_at',{ascending:false}).limit(5),
        db.from('support_staff_events').select('id,kind,priority,created_at')
          .order('created_at',{ascending:false}).limit(20),
      ])
      // A failed event query is an unavailable overview, not a successful empty feed.
      if (alerts.error || !alerts.data) throw Error('Staff events unavailable')
      return res.status(200).json({
        counts:Object.fromEntries(counts),deposits,withdrawals,checking,savings,
        recent:recent.error ? null : recent.data,alerts:alerts.data,
      })
    }
    const page = Number(getQueryString(req,'page') || 0)
    const member = getQueryString(req,'member')
    const term = searching && typeof req.body === 'object' && req.body && 'term' in req.body ? req.body.term : ''
    if (searching && typeof term !== 'string') return res.status(400).json({error:'Invalid search.'})
    const search = String(term).trim()
    if (!Number.isSafeInteger(page) || page < 0 || page > 10000 || (member && !uuid.test(member)) || search.length > 100)
      return res.status(400).json({error:'Invalid search parameters.'})
    const query = (() => {
      switch (view) {
        case 'credits':
          return member ? db.from('evermont_credit_entries').select('id:request_id,operation,units,reason,staff_id,created_at')
            .eq('member_id',member).order('created_at',{ascending:false}).order('request_id') : null
        case 'account-history': {
          const account = getQueryString(req,'account')
          if (!account || !uuid.test(account)) return null
          return db.from('ledger_entries')
            .select('id,reference_id,entry_type,category,amount::text,debit::text,credit::text,balance_after::text,description,status,created_at,accounts!inner(currency)')
            .eq('account_id',account).order('created_at',{ascending:false}).order('id')
        }
        case 'members': {
          const accountStatus = getQueryString(req,'accountStatus')
          if (accountStatus && !['active','inactive','frozen'].includes(accountStatus)) return null
          const q = db.from('profiles').select(accountStatus ? (`${memberFields},accounts!inner()` as const) : memberFields).is('admin_roles',null)
          if (accountStatus) q.eq('accounts.status',accountStatus)
          if (member) return q.eq('id',member).order('id')
          if (uuid.test(search)) return q.eq('id',search).order('id')
          const term = search.replace(/[^\p{L}\p{N}@+. -]/gu,' ').trim()
          if (search && !term) return null
          if (term) q.or(['email','first_name','last_name'].map(k=>k+'.ilike."*'+term+'*"').join(','))
          return q.order('created_at',{ascending:false}).order('id')
        }
        case 'accounts': {
          const q = db.from('accounts').select('id,account_type,currency,balance::text,status,created_at')
            .in('account_type',['checking','savings','money_market']).order('created_at',{ascending:false}).order('id')
          return member ? q.eq('user_id',member) : q
        }
        case 'register':
        case 'transactions': {
          const register = view === 'register'
          const q = register
            ? db.from('transactions').select('id,account_id,created_at,reference,direction,amount::text,status,accounts(currency)')
            : db.from('ledger_entries').select(ledgerFields)
          const kind = getQueryString(req,'kind')
          if (kind && !['deposit','withdrawal','transfer'].includes(kind)) return null
          const status = getQueryString(req,'status')
          if (status && !['pending','completed','reversed','failed'].includes(status)) return null
          if (status) q.eq('status',status)
          if (kind && register) return null
          if (kind) q.eq('entry_type',kind)
          if (member) q.eq(register ? 'user_id' : 'member_id',member)
          if (search) q.eq(register ? 'reference' : 'reference_id',search)
          return q.order('created_at',{ascending:false}).order('id')
        }
        case 'requests':
          return (member ? db.from('service_requests').select('id,service_type,status,created_at').eq('member_id',member) : db.from('service_requests').select('id,service_type,status,created_at').eq('status','pending')).order('created_at',{ascending:false}).order('id')
        case 'conversations':
          return member ? db.from('support_conversations').select('id,subject,status,last_message_at').eq('user_id',member).order('last_message_at',{ascending:false}).order('id') : null
        case 'audit': return null
        default:return null
      }
    })()
    if (view === 'audit') return res.status(503).json({error:'Audit history unavailable.'})
    if (!query) return res.status(400).json({error:'Unsupported report or filter.'})
    const result = await query.range(page*25,page*25+25)
    if (result.error || !result.data) throw Error()
    const pageRows = result.data.slice(0,25).map(row => {
      if (!row || typeof row !== 'object' || Array.isArray(row)) throw Error('Invalid report row')
      const safe:Record<string,unknown> = {...row}
      for (const key of ['reference','reference_id','description','category','reason','subject','evidence']) {
        const text = safe[key]
        if (text != null) safe[key] = typeof text === 'string' ? reportText(text) : null
      }
      return safe
    })
    if (view === 'members' && member && pageRows.length) {
      const profile: unknown = pageRows[0]
      if (pageRows.length !== 1 || !profile || typeof profile !== 'object' || !('id' in profile) || profile.id !== member) {
        throw Error('Member detail mismatch')
      }
      // Return only verification status, never the Auth record or its metadata.
      let emailVerified: boolean | null = null
      try {
        const identity = await db.auth.admin.getUserById(member)
        const account = identity.data.user
        if (!identity.error && account?.id === member && account.email) {
          emailVerified = !!account.email_confirmed_at
        }
      } catch { /* Keep authorized profile data available during provider outages. */ }
      return res.status(200).json({rows:[{...profile, emailVerified}],more:false})
    }
    // The report needs a short account reference, never the full account or member ID.
    const rows = (view === 'transactions' || view === 'register') ? pageRows.map(row => {
      const {account_id,member_id: _owner,...entry} = row as Record<string,unknown>
      return {...entry,account_ref:typeof account_id === 'string' ? '…'+account_id.slice(-8) : null}
    }) : pageRows
    return res.status(200).json({rows,more:result.data.length>25})
  } catch { return res.status(503).json({error:'The authorized report is unavailable.'}) }
}
