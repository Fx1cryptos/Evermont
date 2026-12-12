import {useState,type FormEvent} from 'react'
import {verifyStaffFactor} from '@/lib/staffVerification'
import {supportRequest} from '@/services/adminSupportRequest'
const roles=['NONE','ADMIN','OPERATIONS','SUPPORT','COMPLIANCE','READ_ONLY']
export function ManagedRoleForm(){
 const [notice,setNotice]=useState(''),[busy,setBusy]=useState(false)
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault()
  const form=event.currentTarget,data=new FormData(form)
  if(busy||!window.confirm('Apply this staff access change and record the reason in the audit log?'))return
  setBusy(true)
  try{
   await verifyStaffFactor(String(data.get('code')??''))
   await supportRequest('/api/staff-role',{method:'POST',body:JSON.stringify(Object.fromEntries(['target','expected','next','reason'].map(k=>[k,data.get(k)])))})
   form.reset();setNotice('Staff access change recorded.')
  }catch(e){setNotice(e instanceof Error?e.message:'Role change unavailable.')}finally{setBusy(false)}
 }
 return <form onSubmit={submit} className="private-surface mt-4 grid gap-3 p-5"><h2>Change staff access</h2>
 <label>Member ID <input name="target" required maxLength={36}/></label>
 {['expected','next'].map(k=><label key={k}>{k==='expected'?'Current role':'Requested role'} <select name={k}>{roles.map(r=><option key={r}>{r}</option>)}</select></label>)}
 <label>Audit reason <input name="reason" minLength={5} maxLength={250} required/></label>
 <label>Authenticator code, if required <input name="code" autoComplete="one-time-code" inputMode="numeric"/></label>
 <button disabled={busy}>Change role</button><output>{notice}</output></form>
}
