import React, { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PublicDocument } from '@/components/PageBanner'
import { SOCIAL_X_URL, SUPPORT_EMAIL, SUPPORT_WHATSAPP_URL } from '@/content/publicPages'

const categories = ['General question', 'Banking services', 'Mortgage enquiry', 'Loans and credit', 'Private wealth', 'Membership enquiry', 'Digital assets', 'Security concern']

export const ContactPage: React.FC = () => {
  const [searchParams] = useSearchParams()
  const requestedCategory = searchParams.get('category') ?? ''
  const initialCategory = categories.includes(requestedCategory) ? requestedCategory : ''
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [status, setStatus] = useState('')

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const name = String(data.get('name') ?? '').trim()
    const email = String(data.get('email') ?? '').trim()
    const category = String(data.get('category') ?? '')
    const message = String(data.get('message') ?? '').trim()
    const next: Record<string, string> = {}
    if (name.length < 2 || name.length > 100) next.name = 'Enter a name between 2 and 100 characters.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) next.email = 'Enter a valid email address.'
    if (!categories.includes(category)) next.category = 'Choose a category.'
    if (message.length < 10 || message.length > 1500) next.message = 'Enter a message between 10 and 1,500 characters.'
    setErrors(next)
    setStatus('')
    if (Object.keys(next).length > 0) return

    const subject = encodeURIComponent(`EVERMONT enquiry: ${category}`)
    const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\nCategory: ${category}\n\n${message}`)
    setStatus('Your default email app should open with a draft. This website does not send or store the message.')
    window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`
  }

  const preventCompositionSubmit = (event: React.KeyboardEvent<HTMLInputElement | HTMLSelectElement>) => {
    if (event.key === 'Enter' && (event.nativeEvent.isComposing || event.keyCode === 229)) event.preventDefault()
  }

  return (
    <PublicDocument path="/contact" eyebrow="Contact Us" title="A direct line to EVERMONT." lede="Reach the team through the contact channels listed below. The public form creates an email draft on your device; it does not submit or retain your message." imageAlt="EVERMONT Credit Union storefront used as brand artwork on the contact page." actions={[{ href: `mailto:${SUPPORT_EMAIL}`, label: 'Email EVERMONT', external: true }, { href: SUPPORT_WHATSAPP_URL, label: 'WhatsApp', external: true }]}>
      <section className="bg-white">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[.7fr_1.3fr] lg:px-12 lg:py-20">
          <div>
            <h2 className="font-serif text-3xl text-[#111B32]">Contact channels</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600">For account-specific requests, sign in to the separate member portal. Do not share sensitive credentials through public channels.</p>
            <address className="mt-7 space-y-5 not-italic">
              <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8D6A13]">Email</p><a className="mt-1 inline-block break-all text-sm font-semibold text-[#0504AA] hover:underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></div>
              <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8D6A13]">WhatsApp</p><a className="mt-1 inline-block text-sm font-semibold text-[#0504AA] hover:underline" href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer">Contact EVERMONT Support</a></div>
              <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8D6A13]">X</p><a className="mt-1 inline-block text-sm font-semibold text-[#0504AA] hover:underline" href={SOCIAL_X_URL} target="_blank" rel="noopener noreferrer">@evermont_credit</a></div>
            </address>
            <p className="mt-8 border-l-2 border-[#C9A227] bg-[#F8F6F0] p-4 text-sm leading-6 text-slate-700">Never send passwords, PINs, one-time codes, CVV numbers, seed phrases, private keys or full account numbers by email, WhatsApp or public chat.</p>
          </div>
          <form onSubmit={onSubmit} noValidate className="space-y-5 border border-slate-200 p-6 sm:p-8">
            <div><h2 className="font-serif text-2xl text-[#111B32]">Send a general enquiry</h2><p className="mt-2 text-sm leading-6 text-slate-600">Fields are validated in this browser. The form opens an email draft; no message is sent to a website backend.</p></div>
            <label className="block text-sm font-semibold text-[#111B32]">Name
              <input name="name" autoComplete="name" maxLength={100} required aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'contact-name-error' : undefined} onKeyDown={preventCompositionSubmit} className="mt-2 w-full rounded-sm border border-slate-300 px-3 py-3 font-normal focus:border-[#0504AA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-blue" />
              {errors.name && <span id="contact-name-error" className="mt-1 block text-sm font-normal text-red-700">{errors.name}</span>}
            </label>
            <label className="block text-sm font-semibold text-[#111B32]">Email
              <input name="email" type="email" autoComplete="email" maxLength={254} required aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'contact-email-error' : undefined} onKeyDown={preventCompositionSubmit} className="mt-2 w-full rounded-sm border border-slate-300 px-3 py-3 font-normal focus:border-[#0504AA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-blue" />
              {errors.email && <span id="contact-email-error" className="mt-1 block text-sm font-normal text-red-700">{errors.email}</span>}
            </label>
            <label className="block text-sm font-semibold text-[#111B32]">Enquiry category
              <select name="category" defaultValue={initialCategory} required aria-invalid={Boolean(errors.category)} aria-describedby={errors.category ? 'contact-category-error' : undefined} onKeyDown={preventCompositionSubmit} className="mt-2 w-full rounded-sm border border-slate-300 px-3 py-3 font-normal focus:border-[#0504AA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-blue"><option value="" disabled>Choose a category</option>{categories.map((category) => <option key={category}>{category}</option>)}</select>
              {errors.category && <span id="contact-category-error" className="mt-1 block text-sm font-normal text-red-700">{errors.category}</span>}
            </label>
            <label className="block text-sm font-semibold text-[#111B32]">Message
              <textarea name="message" rows={5} maxLength={1500} required aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? 'contact-message-error' : undefined} className="mt-2 w-full rounded-sm border border-slate-300 px-3 py-3 font-normal focus:border-[#0504AA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-blue" />
              {errors.message && <span id="contact-message-error" className="mt-1 block text-sm font-normal text-red-700">{errors.message}</span>}
            </label>
            <p role="status" aria-live="polite" className="text-sm text-slate-600">{status}</p>
            <button type="submit" className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#0504AA] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#1210C6]">Open email draft</button>
          </form>
        </div>
      </section>
    </PublicDocument>
  )
}

export default ContactPage
