import {authenticateSupportUser,getBearerToken,getSupabaseAdmin,setJsonHeaders,type RequestLike,type ResponseLike} from './_lib/support.js'
const roles=['ADMIN','OPERATIONS','SUPPORT','COMPLIANCE','READ_ONLY','NONE']
export default async function handler(req:RequestLike,res:ResponseLike){
 setJsonHeaders(res,'POST')
 if(req.method!=='POST')return res.status(405).json({error:'POST required.'})
 const token=getBearerToken(req)
 if(!token)return res.status(401).json({error:'Sign in required.'})
 try{
  const db=getSupabaseAdmin(),actor=await authenticateSupportUser(db,req)
  if(!actor||actor.role!=='SUPER_ADMIN')return res.status(403).json({error:'Verified owner administrator required.'})
  const verified=await db.auth.getClaims(token)
  if(verified.error||verified.data?.claims.sub!==actor.id||verified.data.claims.aal!=='aal2')return res.status(403).json({error:'Verify your authenticator before changing staff roles.'})
  const v=req.body as Record<string,unknown>|null
  if(!v||typeof v.target!=='string'||!/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(v.target)||v.target===actor.id||typeof v.expected!=='string'||!roles.includes(v.expected)||typeof v.next!=='string'||!roles.includes(v.next)||typeof v.reason!=='string'||v.reason.trim().length<5||v.reason.length>250)return res.status(400).json({error:'Invalid change request.'})
  const r=await db.rpc('change_managed_staff_role',{p_actor:actor.id,p_target:v.target,p_expected:v.expected,p_next:v.next,p_reason:v.reason})
  if(r.error)return res.status(409).json({error:'The change was not recorded. Check the target and role.'})
  if(!r.data)return res.status(409).json({error:'Current role differs or the requested role is unchanged.'})
  return res.status(200).json({saved:true})
 }catch{return res.status(503).json({error:'Role management unavailable.'})}
}
