import React, { useEffect, useRef, useState } from 'react'
import { Bot, MessageCircle, Send, X } from 'lucide-react'
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP_URL } from '@/content/publicPages'

type Message = { role: 'user' | 'assistant'; text: string }
type AssistantResponse = { answer?: string }

const initialMessage: Message = { role: 'assistant', text: 'Welcome to EVERMONT AI Assistant. I can help with public website information and navigation. I cannot access accounts or provide personalized financial advice.' }
const unavailableMessage = 'I’m unable to answer right now. Please contact EVERMONT Support using the options below. Do not share passwords, PINs, one-time codes, CVV numbers, seed phrases or private keys.'

export const EvermontAssistant: React.FC = () => {
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [messages, setMessages] = useState<Message[]>([initialMessage])
  const inputRef = useRef<HTMLInputElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const handleOpen = () => setOpen(true)
    window.addEventListener('evermont:open-assistant', handleOpen)
    return () => window.removeEventListener('evermont:open-assistant', handleOpen)
  }, [])

  useEffect(() => {
    if (open) inputRef.current?.focus()
    else triggerRef.current?.focus()
  }, [open])

  useEffect(() => {
    if (!open) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [open])

  const send = async () => {
    const question = input.trim()
    if (!question || loading) return
    const nextMessages = [...messages, { role: 'user' as const, text: question }]
    setMessages(nextMessages)
    setInput('')
    setLoading(true)
    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ question, pagePath: window.location.pathname, messages: nextMessages.slice(-8) }),
        signal: AbortSignal.timeout(18_000),
      })
      const payload = await response.json() as AssistantResponse
      const answer = response.ok && typeof payload.answer === 'string' && payload.answer.trim() ? payload.answer.trim() : unavailableMessage
      setMessages(current => [...current, { role: 'assistant', text: answer }])
    } catch {
      setMessages(current => [...current, { role: 'assistant', text: unavailableMessage }])
    } finally {
      setLoading(false)
    }
  }

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void send()
  }

  return (
    <div data-evermont-assistant className="fixed bottom-4 right-4 z-[55] sm:bottom-5 sm:right-5">
      <button ref={triggerRef} type="button" onClick={() => setOpen(value => !value)} aria-expanded={open} aria-controls="evermont-assistant-panel" aria-label={open ? 'Close EVERMONT AI Assistant' : 'Open EVERMONT AI Assistant'} className="hidden size-14 items-center justify-center rounded-full bg-[#0504AA] text-white shadow-xl transition hover:bg-[#1210C6] sm:flex">
        {open ? <X className="size-5" aria-hidden="true" /> : <MessageCircle className="size-5" aria-hidden="true" />}
      </button>
      {open && <section id="evermont-assistant-panel" role="dialog" aria-modal="false" aria-labelledby="evermont-assistant-title" className="absolute bottom-16 right-0 flex h-[min(540px,calc(100dvh-112px))] w-[min(360px,calc(100vw-32px))] flex-col overflow-hidden border border-slate-200 bg-white shadow-2xl">
        <header className="bg-[#10182B] p-4 text-white"><div className="flex items-center gap-2"><Bot className="size-5 text-[#E3C978]" aria-hidden="true" /><h2 id="evermont-assistant-title" className="font-semibold">EVERMONT AI Assistant</h2></div><p className="mt-1 text-xs text-white/70">Public information only · no account access</p></header>
        <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite" aria-relevant="additions text">
          {messages.map((message, index) => <div key={`${message.role}-${index}`} className={`max-w-[92%] whitespace-pre-wrap rounded-sm p-3 text-sm leading-6 ${message.role === 'user' ? 'ml-auto bg-[#EEF0F7] text-[#111B32]' : 'mr-auto bg-[#F7F8FA] text-slate-700'}`}>{message.text}</div>)}
          {loading && <p role="status" className="mr-auto rounded-sm bg-[#F7F8FA] p-3 text-sm text-slate-500">Preparing a response…</p>}
        </div>
        <div className="border-t border-slate-200 px-3 py-3">
          <p className="mb-2 text-xs font-semibold text-slate-600">Contact EVERMONT Support</p>
          <div className="mb-3 flex flex-wrap gap-3 text-xs"><a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-[#0504AA] underline-offset-2 hover:underline">Email</a><a href={SUPPORT_WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#0504AA] underline-offset-2 hover:underline">WhatsApp</a></div>
          <form onSubmit={onSubmit} className="flex gap-2">
            <input ref={inputRef} value={input} onChange={event => setInput(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && (event.nativeEvent.isComposing || event.keyCode === 229)) event.preventDefault() }} placeholder="Ask about public information" aria-label="Ask EVERMONT AI Assistant" maxLength={1000} className="min-w-0 flex-1 rounded-sm border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#0504AA]" />
            <button type="submit" disabled={loading || !input.trim()} aria-label="Send question" className="inline-flex size-11 shrink-0 items-center justify-center rounded-sm bg-[#0504AA] text-white transition hover:bg-[#1210C6] disabled:cursor-not-allowed disabled:opacity-50"><Send className="size-4" aria-hidden="true" /></button>
          </form>
          <p className="mt-2 text-[10px] leading-4 text-slate-500">Never enter passwords, PINs, one-time codes, CVV numbers, seed phrases or private keys.</p>
        </div>
      </section>}
    </div>
  )
}
