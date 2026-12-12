import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { supportService } from '@/services/supportService'
import { CONTACT_EMAIL } from '@/components/site/ContactChannels'

import { membershipSubject } from '../../../shared/membership'

export function MembershipInquiry() {
  const { user } = useAuth()
  return user ? <InquiryForm key={user.id} email={user.email}/> :
    <p>Contact <a className="underline" href={`mailto:${CONTACT_EMAIL}?subject=Membership%20inquiry`}>{CONTACT_EMAIL}</a> about eligibility. Already registered? <Link className="underline" to="/login">Sign in</Link> to send a private inquiry from this page.</p>
}

function InquiryForm({email}: {email: string}) {
  const [pending,setPending] = useState(false)
  const [error,setError] = useState('')
  const [ticket,setTicket] = useState('')
  const lock = useRef(false)
  const attempt = useRef<{body:string; id:string}>()
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (lock.current) return
    const form = new FormData(event.currentTarget)
    const fields = ['name','region','reason'].map(k=>String(form.get(k) ?? '').trim())
    if (fields.some(v=>!v) || !form.has('consent')) {setError('Complete each field and confirm your consent.');return}
    const body = `Name: ${fields[0]}\nRegion: ${fields[1]}\nReason: ${fields[2]}\nI consent to contact about this inquiry at my registered email.`
    lock.current = true; setPending(true); setError('')
    try {
      if (attempt.current?.body !== body) attempt.current = {body,id:crypto.randomUUID()}
      const res = await supportService.submit(attempt.current.id,null,membershipSubject,body)
      if (res.error || !res.data) throw Error()
      setTicket(res.data)
    } catch {setError('Delivery was not confirmed. Your draft is ready to retry.')}
    finally {lock.current=false;setPending(false)}
  }
  if (ticket) return <p role="status">Inquiry received. Your reference is <strong className="break-all">{ticket}</strong>. Staff will reply in this conversation. This receipt does not approve membership. <Link className="underline" to={`/support/${ticket}`}>Follow your conversation</Link>.</p>
  return <form onSubmit={submit}><fieldset disabled={pending} className="grid gap-4">
    <legend className="mb-4">Request an eligibility review. Please omit financial details and identification documents.</legend>
    {(['name','region','reason'] as const).map((key,i)=><label key={key}>{['Full name','Country or region','Brief reason for interest'][i]}<input required name={key} maxLength={i===2?800:100} className="block w-full rounded-lg border p-3"/></label>)}
    <label><input required type="checkbox" name="consent"/> I consent to being contacted at {email} about this inquiry.</label>
    <button className="w-fit rounded-full bg-[#0504AA] px-6 py-3 text-white">{pending?'Sending…':'Submit inquiry'}</button>
    {error && <p role="alert">{error}</p>}
  </fieldset></form>
}
