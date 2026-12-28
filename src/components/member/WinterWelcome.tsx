import { useEffect, useRef, useState } from 'react'
import { Gift, X } from 'lucide-react'
import type { memberWinterStatus } from '../../../shared/memberWinter'

const dismissal = 'evermont-winter-2026-dismissed'
let shown = false

function useSeason() {
  const [pending, setPending] = useState(false)
  useEffect(() => {
    if (typeof document === 'undefined') return
    let timer: ReturnType<typeof setTimeout>
    let request: AbortController | undefined
    const refresh = async () => {
      clearTimeout(timer)
      request?.abort()
      const current = request = new AbortController()
      // Hide the offer during outages, including an open tab at the deadline.
      timer = setTimeout(() => { setPending(false); void refresh() }, 60000)
      const started = performance.now()
      try {
        const response = await fetch('/api/christmas-campaign?campaign=member-winter', {
          cache:'no-store', credentials:'omit', signal:current.signal,
        })
        if (!response.ok) throw Error()
        const status: ReturnType<typeof memberWinterStatus> = await response.json()
        if (current.signal.aborted) return
        const remaining = status.refreshInMs - (performance.now() - started)
        const visible = status.phase === 'pending' && status.acceptingClaims === false && remaining > 0
        setPending(visible)
        clearTimeout(timer)
        if (status.phase === 'expired') return
        timer = setTimeout(() => {
          if (status.refreshInMs <= 60000) setPending(false)
          void refresh()
        }, Math.max(1000, Math.min(60000,remaining)))
      } catch {
        if (!current.signal.aborted) setPending(false)
      }
    }
    const resume = () => { if (!document.hidden) void refresh() }
    void refresh()
    document.addEventListener('visibilitychange',resume)
    window.addEventListener('online',resume)
    return () => {
      clearTimeout(timer)
      request?.abort()
      document.removeEventListener('visibilitychange',resume)
      window.removeEventListener('online',resume)
    }
  },[])
  return pending
}

function Greeting() {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog?.showModal || shown || document.hidden || document.querySelector('dialog[open], [role="alert"]')) return
    try { if (localStorage.getItem(dismissal)) return } catch { /* In-memory fallback. */ }
    const previous = document.activeElement
    if (previous && previous !== document.body && previous.tagName !== 'MAIN') return
    // Defer the impression past Strict Mode's mount/cleanup rehearsal.
    const frame = requestAnimationFrame(() => {
      if (document.activeElement !== previous || document.hidden || shown) return
      dialog.showModal()
      shown = true
      try { localStorage.setItem(dismissal,'1') } catch { /* Once per page session. */ }
    })
    return () => {
      cancelAnimationFrame(frame)
      if (dialog.open) dialog.close()
      if (previous instanceof HTMLElement) previous.focus({preventScroll:true})
    }
  },[])
  return <dialog ref={ref} aria-labelledby="winter-title" aria-describedby="winter-wish" className="winter-dialog">
    <form method="dialog">
      <div className="winter-landscape">
        <button aria-label="Close holiday greeting" className="absolute right-4 top-4 rounded-full bg-[#07142D] p-3 text-white"><X size={20}/></button>
      </div>
      <div className="p-6 text-center sm:p-8">
        <p className="private-overline">Evermont Credit Union</p>
        <h2 id="winter-title" className="my-3 font-serif text-3xl leading-tight text-[#07142D]">Merry Christmas &amp; Happy New Year!</h2>
        <p id="winter-wish" className="text-sm leading-6 text-slate-600">Evermont Credit Union wishes you a joyful Christmas season and a prosperous New Year. Thank you for being part of our community.</p>
        <button className="mt-5 w-full rounded-xl bg-[#0504AA] px-5 py-3 font-semibold text-white">Continue to dashboard</button>
      </div>
    </form>
  </dialog>
}

export function WinterGreetingBanner({active}: {active:boolean}) {
  if (!active) return null
  return <section className="member-winter-greeting" aria-labelledby="member-winter-greeting-title">
    <div aria-hidden="true" className="member-winter-stars">✦ &nbsp; ✧ &nbsp; ✦</div>
    <p className="member-winter-eyebrow">Season’s greetings · Evermont</p>
    <h2 id="member-winter-greeting-title">Merry Christmas &amp; Happy New Year</h2>
    <p>Wishing you peace, joy and a bright new year. Thank you for being part of our community.</p>
  </section>
}

export function WinterWelcome({onboarding=false}: {onboarding?:boolean}) {
  const pending = useSeason()
  if (!pending) return null
  return <>
    {!onboarding && <WinterGreetingBanner active={pending}/>}
    <section aria-label="Evermont New Member Welcome Gift" className={'winter-offer'+(onboarding?' winter-compact':'')}>
    {!onboarding && <Greeting/>}
    <div className="relative max-w-xl">
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#F5D982]"><Gift size={17} aria-hidden/> Pending approval · No claims</p>
      <h2 className="my-3 font-serif text-2xl leading-tight sm:text-3xl">Evermont New Member Welcome Gift</h2>
      <p className="text-sm text-blue-50">Proposed benefit · 28 December 2026 – 10 January 2027 (Pacific)</p>
      <details className="mt-4">
        <summary className="cursor-pointer font-semibold underline underline-offset-4">View proposed $500 gift details</summary>
        <div className="mt-3 space-y-2 rounded-xl bg-white p-4 text-sm leading-6 text-[#07142D]">
          <p>Proposed campaign headline, pending approval:</p>
          <blockquote className="font-semibold">“Welcome to Evermont — Receive a $500 Welcome Gift!”</blockquote>
          <p>Eligibility for new members, benefit type and funding have not been approved. Joining does not guarantee a gift. No claims are open and no funds or credits have been awarded through this promotion.</p>
        </div>
      </details>
    </div>
    {!onboarding && <div className="winter-amount" aria-hidden="true">$500<small>Proposed gift</small></div>}
  </section>
  </>
}
