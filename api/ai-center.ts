import {authenticateSupportUser,getBearerToken,getSupabaseAdmin,setJsonHeaders,type RequestLike,type ResponseLike} from './_lib/support.js'
import {approvedAnswer} from './_lib/assistant.js'
import {defaultRouting,providerStatus} from './_lib/supportProviders.js'

export default async function handler(req:RequestLike,res:ResponseLike) {
 setJsonHeaders(res,'GET, POST')
 if(!getBearerToken(req))return res.status(401).json({error:'Sign in required.'})
 try {
  const db=getSupabaseAdmin(),user=await authenticateSupportUser(db,req)
  if(!user)return res.status(401).json({error:'Sign in required.'})
  if(!['ADMIN','SUPER_ADMIN'].includes(user.role??''))return res.status(403).json({error:'Administrator access required.'})
  if(req.method==='GET'){
   const config=await db.from('support_ai_settings').select('models').eq('singleton',true).single()
   if(config.error)throw config.error
   return res.status(200).json({providers:providerStatus(config.data)})
  }
  if(req.method!=='POST')return res.status(405).json({error:'Unsupported method.'})
  const v=req.body as Record<string,unknown>|null
  if(!v || typeof v.sample!=='string'||!v.sample.trim()||v.sample.length>500||typeof v.topic!=='string'||!/^[a-z][a-z0-9_-]{0,39}$/.test(v.topic)||typeof v.keywords!=='string'||!v.keywords.trim()||v.keywords.length>500||typeof v.answer!=='string'||!v.answer.trim()||v.answer.length>1800)return res.status(400).json({error:'Enter a sample question and complete the draft article.'})
  const config=await db.from('support_ai_settings').select('primary_provider,fallback_provider,instructions,escalation_terms,min_matches,models,response_style,enabled_categories').eq('singleton',true).single()
  if(config.error)throw config.error
  const answer=await approvedAnswer([v.sample],[{topic:v.topic,keywords:v.keywords,answer:v.answer,category:typeof v.category==='string'?v.category.slice(0,80):'FAQ'}],config.data??defaultRouting)
  return res.status(200).json({answer:answer||'Route to human support.'})
 } catch {return res.status(503).json({error:'The training center is unavailable.'})}
}
