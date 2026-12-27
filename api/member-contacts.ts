import { createHash, randomBytes } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { resolveSupabaseUrl, resolveSupabaseAnonKey } from '../shared/supabasePublicConfig.js'
import { getBearerToken, getSupabaseAdmin, setJsonHeaders, type RequestLike, type ResponseLike } from './_lib/support.js'
import { sendSecondaryContactVerification } from './_lib/gmail.js'

const digest = (code:string) => createHash('sha256').update(code).digest('hex')
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i

export default async function handler(req:RequestLike,res:ResponseLike) {
  setJsonHeaders(res,'GET, POST')
  if (!['GET','POST'].includes(req.method || '')) return res.status(405).json({error:'Method not allowed.'})
  const token=getBearerToken(req)
  if (!token) return res.status(401).json({error:'Sign in again.'})
  try {
    const db=getSupabaseAdmin()
    const {data,error}=await db.auth.getUser(token)
    const user=data.user
    if (error || !user?.email || !user.email_confirmed_at) return res.status(403).json({error:'A verified sign-in email is required.'})
    if (req.method==='GET') {
      const result=await db.from('member_contact_emails').select('id,email,verified_at,primary_contact,expires_at,delivery,attempted_at,attempt_id').eq('member_id',user.id).order('email')
      if (result.error) throw Error()
      return res.status(200).json({rows:result.data ?? []})
    }
    const body=req.body as {action?:unknown;email?:unknown;id?:unknown;code?:unknown;password?:unknown}|null
    const action=body?.action
    let email:string|null=null, id:string|null=null, code:string|null=null, redirect:URL|undefined
    if (action==='request' || action==='retry') {
      if (action==='retry') {
        if (typeof body?.id!=='string' || !uuid.test(body.id)) return res.status(400).json({error:'Choose an address to retry.'})
        id=body.id
      }
      email=typeof body?.email==='string'?body.email.trim().toLowerCase():''
      if (email.length>254 || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)
          || email===user.email.toLowerCase()) return res.status(400).json({error:'Enter a different, valid contact address.'})
      const configuredOrigin=process.env.EVERMONT_CONTACT_EMAIL_ORIGIN
      if (process.env.EVERMONT_ENABLE_CONTACT_EMAIL !== 'true' || !configuredOrigin)
        return res.status(503).json({error:'Contact verification delivery is not configured.'})
      const origin=new URL(configuredOrigin)
      if(origin.protocol!=='https:' || origin.username || origin.password || origin.origin!==configuredOrigin)
        return res.status(503).json({error:'Contact verification delivery is not configured.'})
      redirect=new URL('/settings',origin)
      code=randomBytes(32).toString('hex')
      redirect.hash='contact-verification='+code
    } else if(action==='verify') {
      if(typeof body?.code!=='string'||!/^[a-f0-9]{64}$/.test(body.code)) return res.status(400).json({error:'Enter a valid verification code.'})
      code=body.code
    } else if(action==='primary'||action==='default'||action==='remove') {
      if(action!=='default'){
        if(typeof body?.id!=='string'||!uuid.test(body.id)) return res.status(400).json({error:'Choose a contact address.'})
        id=body.id
      }
      if(typeof body?.password!=='string'||!body.password||body.password.length>1024)
        return res.status(400).json({error:'Enter your current password to confirm.'})
      const url=resolveSupabaseUrl(process.env)
      const key=await resolveSupabaseAnonKey(process.env,url)
      const verifier=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}})
      try {
        const verification=await verifier.auth.signInWithPassword({email:user.email,password:body.password})
        if (verification.error || verification.data.user?.id!==user.id) return res.status(403).json({error:'Your current password could not be verified.'})
        const latest=await db.auth.getUser(token)
        if(latest.error||latest.data.user?.id!==user.id) return res.status(401).json({error:'Sign in again.'})
      } finally { await verifier.auth.signOut({scope:'local'}).catch(()=>undefined) }
    } else return res.status(400).json({error:'Unsupported contact action.'})
    const change=await db.rpc('manage_member_contact',{p_member:user.id,p_action:action,p_email:email,p_id:id,p_digest:code?digest(code):null})
    if(change.error?.code==='PT429') return res.status(429).json({error:'Wait before requesting another verification email.'})
    if(change.error?.code==='P0002') return res.status(404).json({error:'Address or verification code unavailable. Check verification status or request a fresh code.'})
    if(change.error?.code==='23505'||change.error?.code==='23514') return res.status(409).json({error:'Check your existing contacts, retry after one minute, or remove an address if the limit is reached.'})
    if(change.error) throw Error()
    if (email && redirect && code) {
      let delivered = false
      try {
        await sendSecondaryContactVerification(email,redirect.toString(),code)
        delivered = true
      } catch { /* Never forward provider details or message contents. */ }
      const outcome = await db.rpc('manage_member_contact',{
        p_member:user.id,p_action:delivered?'sent':'failed',p_digest:digest(code),p_email:null,p_id:null,
      })
      if (outcome.error || !delivered) return res.status(503).json({
        error:'Delivery could not be confirmed. Check the address status and retry after one minute.',
      })
    }
    return res.status(200).json({ok:true})
  } catch { return res.status(503).json({error:'The contact service could not complete this request.'}) }
}
