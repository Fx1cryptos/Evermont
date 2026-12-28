import { useEffect, useRef } from 'react'

/** Acknowledge only rendered incoming messages visible in a foreground tab. */
export function useVisibleReceipts(content: unknown, search: string, acknowledge: (ids: string[]) => Promise<void>) {
  const transcript = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!transcript.current || typeof IntersectionObserver === 'undefined') return
    const visible = new Set<string>()
    let timer: ReturnType<typeof setTimeout>
    let active = true
    let sending = false
    const flush = async () => {
      if (!active || sending || document.hidden || !visible.size) return
      sending = true
      const batch = Array.from(visible).slice(0,100)
      try {
        await acknowledge(batch)
        batch.forEach(id => visible.delete(id))
        if (active && visible.size) timer = setTimeout(flush, 200)
      } catch {
        if (active) timer = setTimeout(flush, 15000)
      } finally {
        sending = false
      }
    }
    const schedule = () => {
      clearTimeout(timer)
      timer = setTimeout(flush, 250)
    }
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const id = entry.target.getAttribute('data-unread')
        if (!id) continue
        if (entry.isIntersecting) visible.add(id)
        else visible.delete(id)
      }
      schedule()
    }, { rootMargin: '-72px 0px 0px' })
    transcript.current.querySelectorAll('[data-unread]').forEach(el => observer.observe(el))
    document.addEventListener('visibilitychange', schedule)
    return () => {
      active = false
      clearTimeout(timer)
      observer.disconnect()
      document.removeEventListener('visibilitychange', schedule)
    }
  }, [acknowledge, content, search])
  return transcript
}
