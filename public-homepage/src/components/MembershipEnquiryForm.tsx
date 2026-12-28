import React, { useState } from 'react'
import { SUPPORT_EMAIL } from '@/content/publicPages'

const interests = ['Checking and savings', 'Private wealth', 'Digital assets', 'General membership question']

const fieldClass = (invalid: boolean) =>
  `mt-2 w-full rounded-xl border bg-evermont-white px-3.5 py-3 font-normal text-evermont-dark focus:border-evermont-blue focus-visible:outline-none ${invalid ? 'border-evermont-danger' : 'border-evermont-border'}`

export const MembershipEnquiryForm: React.FC = () => {
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [status, setStatus] = useState('')

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name') ?? '').trim()
    const email = String(form.get('email') ?? '').trim()
    const interest = String(form.get('interest') ?? '')
    const next: Record<string, string> = {}

    if (name.length < 2 || name.length > 100) next.name = 'Enter a name between 2 and 100 characters.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) next.email = 'Enter a valid email address.'
    if (!interests.includes(interest)) next.interest = 'Choose an area of interest.'
    setErrors(next)
    setStatus('')
    if (Object.keys(next).length > 0) return

    const subject = encodeURIComponent('EVERMONT membership enquiry')
    const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\nArea of interest: ${interest}\n\nThis is an enquiry only. Please reply with current eligibility and next steps.`)
    setStatus('Your email application should open with a draft. Nothing is sent or stored by this website.')
    window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`
  }

  const preventCompositionSubmit = (event: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
    if (event.key === 'Enter' && (event.nativeEvent.isComposing || event.keyCode === 229)) event.preventDefault()
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5 rounded-[1.75rem] border border-evermont-border bg-evermont-white p-6 sm:p-8">
      <div>
        <h3 className="font-serif text-2xl text-evermont-dark">Send a membership enquiry</h3>
        <p className="mt-2 text-sm leading-6 text-evermont-muted">This is a limited, email-based enquiry — not an online application. Do not include financial or account information.</p>
      </div>
      <label className="block text-sm font-semibold text-evermont-dark">Name
        <input name="name" autoComplete="name" maxLength={100} required aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'membership-name-error' : undefined} onKeyDown={preventCompositionSubmit} className={fieldClass(Boolean(errors.name))} />
        {errors.name && <span id="membership-name-error" className="mt-1 block text-sm font-normal text-evermont-danger">{errors.name}</span>}
      </label>
      <label className="block text-sm font-semibold text-evermont-dark">Email
        <input name="email" type="email" autoComplete="email" maxLength={254} required aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'membership-email-error' : undefined} onKeyDown={preventCompositionSubmit} className={fieldClass(Boolean(errors.email))} />
        {errors.email && <span id="membership-email-error" className="mt-1 block text-sm font-normal text-evermont-danger">{errors.email}</span>}
      </label>
      <label className="block text-sm font-semibold text-evermont-dark">Area of interest
        <select name="interest" defaultValue="" required aria-invalid={Boolean(errors.interest)} aria-describedby={errors.interest ? 'membership-interest-error' : undefined} onKeyDown={preventCompositionSubmit} className={fieldClass(Boolean(errors.interest))}>
          <option value="" disabled>Select an area</option>
          {interests.map((interest) => <option key={interest} value={interest}>{interest}</option>)}
        </select>
        {errors.interest && <span id="membership-interest-error" className="mt-1 block text-sm font-normal text-evermont-danger">{errors.interest}</span>}
      </label>
      <p role="status" aria-live="polite" className="text-sm leading-6 text-evermont-muted">{status}</p>
      <button type="submit" className="inline-flex min-h-11 items-center justify-center rounded-full bg-evermont-blue px-6 py-3 text-sm font-semibold text-evermont-white transition hover:bg-evermont-dark">Open email draft</button>
      <p className="text-xs leading-5 text-evermont-muted">Submitting an enquiry or registering in the member portal does not automatically create an account or guarantee membership. Eligibility review and approval apply.</p>
    </form>
  )
}
