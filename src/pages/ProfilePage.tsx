import { maskedLogin } from '@/lib/settingsEmail'
import { LoginEmailSettings } from '@/components/member/LoginEmailSettings'
import { useContactEmails } from '@/components/member/ContactEmailSettings'
import React, { useEffect, useState } from 'react'
import { Save } from 'lucide-react'
import { PortalShell } from '@/components/member/PortalShell'
import { useAuth } from '@/contexts/AuthContext'
import { profileService } from '@/services/profileService'
import type { Profile } from '@/types'

export const ProfilePage: React.FC = () => {
  const { user } = useAuth(); const [profile, setProfile] = useState<Profile | null | undefined>(undefined); const [saving, setSaving] = useState(false); const [message, setMessage] = useState('')
  const contacts=useContactEmails()
  const preferred=contacts.error?undefined:contacts.data?.rows.find(row=>row.primary_contact && row.verified_at)
  const [attempt, retry] = useState(0)
  useEffect(() => {
    let active=true
    setProfile(undefined)
    if (user) void profileService.getProfile(user.id).then(row => {
      if (active) setProfile(row?.id === user.id ? row : null)
    }).catch(()=>{ if(active) setProfile(null) })
    return () => { active=false }
  }, [user,attempt])
  if (!profile || profile.id !== user?.id) return <PortalShell title="Your profile"><p className="mt-8 text-slate-500">{profile === undefined ? 'Loading your profile…' : 'Your profile is currently unavailable.'}</p>{profile === null && <button className="underline" onClick={()=>retry(n=>n+1)}>Retry profile</button>}<div key="credentials" className="mt-6 max-w-4xl"><LoginEmailSettings key={user?.id} /></div></PortalShell>
  const save = async (event: React.FormEvent<HTMLFormElement>) => { event.preventDefault(); if (!user || saving) return; setSaving(true); setMessage(''); const form = new FormData(event.currentTarget); try { const next = await profileService.updateProfile(user.id, { phone: String(form.get('phone') || ''), street: String(form.get('street') || ''), city: String(form.get('city') || ''), state: String(form.get('state') || ''), zipCode: String(form.get('zipCode') || ''), country: String(form.get('country') || '') }); if(next.id !== user.id) throw Error('Profile unavailable'); setProfile(next); setMessage('Profile updated successfully.') } catch { setMessage('Unable to update your profile. Check your details and retry.') } finally { setSaving(false) } }
  const fields = [['firstName','First name',profile.firstName],['lastName','Last name',profile.lastName],['phone','Phone',profile.phone || ''],['street','Street address',profile.street || ''],['city','City',profile.city || ''],['state','State',profile.state || ''],['zipCode','ZIP code',profile.zipCode || ''],['country','Country',profile.country || '']]
  return <PortalShell title="Member profile" eyebrow="Personal information"><form key={user.id} onSubmit={save} className="mt-8 max-w-4xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:p-8"><p className="mb-5 text-sm text-slate-600">For a verified name correction, contact Member Support. Updating your contact details does not change your sign-in information.</p><div className="grid gap-5 sm:grid-cols-2">{fields.map(([name,label,value]) => <label key={name} className="text-sm font-semibold text-slate-700">{label}<input name={name} readOnly={name==='firstName' || name==='lastName'} maxLength={160} defaultValue={value} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-[#0504AA]" /></label>)}</div><label className="mt-5 block text-sm font-semibold text-slate-700">Authentication email<input value={maskedLogin(user?.email)} readOnly className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal text-slate-500" /></label><p className="mt-3 text-sm text-slate-600">Primary contact: {contacts.error ? 'Unavailable' : contacts.isLoading ? 'Checking…' : maskedLogin(preferred?.email || user?.email)}</p>{message && <p className="mt-5 rounded-lg bg-slate-50 p-3 text-sm text-slate-700" role="status">{message}</p>}<button disabled={saving} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#0504AA] px-5 py-3 font-semibold text-white disabled:opacity-60"><Save className="size-4" />{saving ? 'Saving...' : 'Save changes'}</button></form><div key="credentials" className="mt-6 max-w-4xl"><LoginEmailSettings key={user?.id} /></div></PortalShell>
}
