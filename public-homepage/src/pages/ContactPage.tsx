import React, { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Mail, MessageCircle, ShieldAlert } from 'lucide-react'
import { PublicDocument } from '@/components/PageBanner'
import { SOCIAL_X_URL, SUPPORT_EMAIL, SUPPORT_WHATSAPP_URL } from '@/content/publicPages'

const categories = ['General question', 'Banking services', 'Mortgage enquiry', 'Loans and credit', 'Private wealth', 'Membership enquiry', 'Digital assets', 'Security concern']

const fieldClass = (invalid: boolean) =>
  `mt-2 w-full rounded-xl border bg-evermont-white px-3.5 py-3 font-normal text-evermont-dark focus:border-evermont-blue focus-visible:outline-none ${invalid ? 'border-evermont-danger' : 'border-evermont-border'}`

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
    <PublicDocument
      path="/contact"
      eyebrow="Contact Us"
      title="A direct line to EVERMONT."
      lede="Reach the team through the contact channels listed below. The public form creates an email draft on your device; it does not submit or retain your message."
      imageAlt="EVERMONT Credit Union storefront artwork with blue signage, white stone facade and glass entrance."
      actions={[{ href: `mailto:${SUPPORT_EMAIL}`, label: 'Email EVERMONT' }, { href: SUPPORT_WHATSAPP_URL, label: 'WhatsApp', external: true }]}
    >
      <section className="bg-evermont-white">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[.7fr_1.3fr] lg:px-12 lg:py-20">
          <div>
            <h2 className="font-serif text-3xl text-evermont-dark sm:text-4xl">Contact channels</h2>
            <p className="mt-3 text-sm leading-7 text-evermont-muted">For account-specific requests, sign in to the separate member portal. Do not share sensitive credentials through public channels.</p>
            <address className="mt-8 grid gap-4 not-italic">
              <div className="flex items-start gap-4 rounded-2xl border border-evermont-border bg-evermont-white p-5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-evermont-dark text-evermont-gold" aria-hidden="true"><Mail className="size-4" /></span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-evermont-blue">Email</p>
                  <a className="mt-1 inline-block break-all text-sm font-semibold text-evermont-dark underline decoration-evermont-gold underline-offset-4 hover:text-evermont-blue" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
                </div>
              </div>
              <div className="flex items-start gap-4 rounded-2xl border border-evermont-border bg-evermont-white p-5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-evermont-dark text-evermont-gold" aria-hidden="true"><MessageCircle className="size-4" /></span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-evermont-blue">WhatsApp</p>
                  <a className="mt-1 inline-block text-sm font-semibold text-evermont-dark underline decoration-evermont-gold underline-offset-4 hover:text-evermont-blue" href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer">Contact EVERMONT Support</a>
                </div>
              </div>
              <div className="flex items-start gap-4 rounded-2xl border border-evermont-border bg-evermont-white p-5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-evermont-dark text-evermont-gold" aria-hidden="true"><span className="font-serif text-base leading-none">X</span></span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-evermont-blue">X</p>
                  <a className="mt-1 inline-block text-sm font-semibold text-evermont-dark underline decoration-evermont-gold underline-offset-4 hover:text-evermont-blue" href={SOCIAL_X_URL} target="_blank" rel="noopener noreferrer">@evermont_credit</a>
                </div>
              </div>
            </address>
            <div className="mt-6 flex items-start gap-3 rounded-2xl border border-evermont-gold/60 bg-evermont-light p-5">
              <ShieldAlert className="mt-0.5 size-5 shrink-0 text-evermont-blue" aria-hidden="true" />
              <p className="text-sm leading-6 text-evermont-dark">Never send passwords, PINs, one-time codes, CVV numbers, seed phrases, private keys or full account numbers by email, WhatsApp or public chat.</p>
            </div>
          </div>

          <section aria-labelledby="contact-form-title" className="rounded-[1.75rem] border border-evermont-border bg-evermont-light p-6 sm:p-8">
            <form onSubmit={onSubmit} noValidate className="space-y-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-evermont-blue">General enquiry</p>
                <h2 id="contact-form-title" className="mt-2 font-serif text-2xl text-evermont-dark sm:text-3xl">Send a general enquiry</h2>
                <p className="mt-2 text-sm leading-6 text-evermont-muted">Fields are checked in this browser. The form opens an email draft; no message is sent to a website backend.</p>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <label className="block text-sm font-semibold text-evermont-dark">Name
                  <input name="name" autoComplete="name" maxLength={100} required aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'contact-name-error' : undefined} onKeyDown={preventCompositionSubmit} className={fieldClass(Boolean(errors.name))} />
                  {errors.name && <span id="contact-name-error" className="mt-1 block text-sm font-normal text-evermont-danger">{errors.name}</span>}
                </label>
                <label className="block text-sm font-semibold text-evermont-dark">Email
                  <input name="email" type="email" autoComplete="email" maxLength={254} required aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'contact-email-error' : undefined} onKeyDown={preventCompositionSubmit} className={fieldClass(Boolean(errors.email))} />
                  {errors.email && <span id="contact-email-error" className="mt-1 block text-sm font-normal text-evermont-danger">{errors.email}</span>}
                </label>
              </div>
              <label className="block text-sm font-semibold text-evermont-dark">Enquiry category
                <select name="category" defaultValue={initialCategory} required aria-invalid={Boolean(errors.category)} aria-describedby={errors.category ? 'contact-category-error' : undefined} onKeyDown={preventCompositionSubmit} className={fieldClass(Boolean(errors.category))}>
                  <option value="" disabled>Choose a category</option>
                  {categories.map((category) => <option key={category}>{category}</option>)}
                </select>
                {errors.category && <span id="contact-category-error" className="mt-1 block text-sm font-normal text-evermont-danger">{errors.category}</span>}
              </label>
              <label className="block text-sm font-semibold text-evermont-dark">Message
                <textarea name="message" rows={5} maxLength={1500} required aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? 'contact-message-error' : undefined} className={fieldClass(Boolean(errors.message))} />
                {errors.message && <span id="contact-message-error" className="mt-1 block text-sm font-normal text-evermont-danger">{errors.message}</span>}
              </label>
              <p role="status" aria-live="polite" className="text-sm leading-6 text-evermont-muted">{status}</p>
              <button type="submit" className="inline-flex min-h-11 items-center justify-center rounded-full bg-evermont-blue px-6 py-3 text-sm font-semibold text-evermont-white transition hover:bg-evermont-dark">Open email draft</button>
            </form>
          </section>
        </div>
      </section>
    </PublicDocument>
  )
}

export default ContactPage
