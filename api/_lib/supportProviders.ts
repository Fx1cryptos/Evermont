export const providers = ['gemini','openai','anthropic','ollama'] as const
export type Provider = typeof providers[number]
export type Routing = {
 primary_provider: Provider|'off'; fallback_provider: Provider|'off'; instructions: string
 escalation_terms: string; min_matches: number; enabled_categories?:string; models?:Partial<Record<Provider,string>>; response_style?:'direct'|'courteous'
}
export const defaultRouting: Routing = {primary_provider:'gemini',fallback_provider:'off',instructions:'',escalation_terms:'',min_matches:1}
type Usage = {provider:Provider;model:string;duration_ms:number;result:'ok'|'error';tokens:number|null}
function config(p:Provider,settings:Partial<Routing>) {
 const key = process.env[p.toUpperCase()+'_API_KEY']?.trim()
 const rawModel=settings.models?.[p] || process.env[p.toUpperCase()+'_MODEL']
 const model=typeof rawModel==='string'?rawModel.trim():undefined
 return {key,model,ready:Boolean(model && /^[\w.:/-]{1,100}$/.test(model) && (p==='ollama' || key) && (p!=='gemini' || /^gemini-[a-z0-9.-]+$/.test(model)))}
}
export function providerStatus(settings:Partial<Routing>={}) {
 return providers.map(provider=>({provider,model:config(provider,settings).model||null,configured:config(provider,settings).ready}))
}
// Only topic labels and approved references reach this boundary. Never accept a provider URL from the portal.
export async function chooseTopic(settings:Routing, signals:string[][], articles:{topic:string;answer:string}[], record?:(u:Usage)=>Promise<void>) {
 const options=[...articles.map(a=>a.topic),'human']
 const prompt='Select one help topic for the newest turn. Return only a listed topic ID or human. If uncertain return human. Editorial guidance: '+settings.instructions+'\nTopics by turn: '+JSON.stringify(signals)+'. Approved references: '+JSON.stringify(articles.map(a=>[a.topic,a.answer]))
 if(settings.primary_provider==='off')return null
 for(const p of new Set([settings.primary_provider,settings.fallback_provider])) {
  if(p==='off'||!providers.includes(p)) continue
  const {key,model,ready}=config(p,settings)
  if(!ready||!model) continue
  const started=Date.now()
  const headers:Record<string,string>={'Content-Type':'application/json'}
  let url:string,body:object
  const messages=[{role:'user',content:prompt}]
  switch(p) {
   case 'gemini':
    url='https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent';headers['x-goog-api-key']=key!
    body={contents:[{parts:[{text:prompt}]}],generationConfig:{temperature:0,responseMimeType:'text/x.enum',responseSchema:{type:'STRING',enum:options}}};break
   case 'openai':
    url='https://api.openai.com/v1/chat/completions'; headers.Authorization='Bearer '+key
    body={model,messages,max_completion_tokens:64};break
   case 'anthropic':
    url='https://api.anthropic.com/v1/messages';headers['x-api-key']=key!;headers['anthropic-version']='2023-06-01'
    body={model,messages,max_tokens:64};break
   case 'ollama':
    url='http://127.0.0.1:11434/api/chat';body={model,messages,stream:false,options:{num_predict:64}};break
  }
  let choice:string|null=null,tokens:number|null=null
  try {
   const r=await fetch(url,{method:'POST',headers,body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(4500)})
   if(r.ok) {
    const j=await r.json()
    const text=j.candidates?.[0]?.content?.parts?.[0]?.text??j.choices?.[0]?.message?.content??j.content?.[0]?.text??j.message?.content
    if(typeof text==='string' && options.includes(text.trim()))choice=text.trim()
    const used=j.usageMetadata?.totalTokenCount??j.usage?.total_tokens??(p==='ollama'?j.prompt_eval_count+j.eval_count:j.usage?.input_tokens+j.usage?.output_tokens)
    tokens=Number.isSafeInteger(used)&&used>=0?used:null
   }
  } catch { /* one bounded attempt per configured provider */ }
  if(record) await record({provider:p,model,duration_ms:Date.now()-started,result:choice?'ok':'error',tokens}).catch(()=>undefined)
  if(choice)return choice
 }
 return null
}
