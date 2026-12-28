import React, { useState } from 'react'
import { Copy, ExternalLink, ShieldCheck } from 'lucide-react'
import { EVERMONT_PUBLIC_WALLET, EVERMONT_PUBLIC_WALLET_EXPLORER, EVERMONT_PUBLIC_WALLET_NETWORK, isValidPublicWalletAddress } from '@/constants/publicWallet'

export const PublicProjectWallet: React.FC = () => {
  const [copyStatus, setCopyStatus] = useState('')
  const addressIsValid = isValidPublicWalletAddress(EVERMONT_PUBLIC_WALLET)

  const copyAddress = async () => {
    if (!addressIsValid) {
      setCopyStatus('The configured wallet address is not in a valid hexadecimal address format.')
      return
    }

    try {
      await navigator.clipboard.writeText(EVERMONT_PUBLIC_WALLET)
      setCopyStatus('Public project wallet address copied.')
    } catch {
      setCopyStatus('Copy is unavailable in this browser. Select the address to copy it manually.')
    }
  }

  return (
    <article className="rounded-3xl border border-evermont-border bg-evermont-white p-6 shadow-sm sm:p-8 lg:p-10" aria-labelledby="public-project-wallet-title">
      <div className="flex items-start gap-4">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-evermont-dark text-evermont-gold" aria-hidden="true"><ShieldCheck className="size-5" /></div>
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-evermont-blue">Configured public address · {EVERMONT_PUBLIC_WALLET_NETWORK}</p>
          <h2 id="public-project-wallet-title" className="mt-2 font-serif text-2xl text-evermont-dark sm:text-3xl">EVERMONT Public Wallet</h2>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-evermont-muted">This is the configured public project-wallet reference for project-related digital-asset activity. Its beneficial ownership, custody and operational control have not been independently verified here.</p>
        </div>
      </div>
      <div className="mt-6 rounded-2xl border border-evermont-border bg-evermont-light p-4 sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-evermont-muted">Public project wallet address</p>
        <p className="mt-3 break-all font-mono text-sm leading-6 text-evermont-dark sm:text-base" aria-label={`Public project wallet address ${EVERMONT_PUBLIC_WALLET}`}>{EVERMONT_PUBLIC_WALLET}</p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <button type="button" onClick={copyAddress} disabled={!addressIsValid} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-evermont-blue px-5 py-3 text-sm font-semibold text-evermont-white transition hover:bg-evermont-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold disabled:cursor-not-allowed disabled:opacity-60"><Copy className="size-4" aria-hidden="true" />Copy wallet address</button>
          <a href={EVERMONT_PUBLIC_WALLET_EXPLORER} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-evermont-blue px-5 py-3 text-sm font-semibold text-evermont-blue transition hover:bg-evermont-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-evermont-gold">View on BaseScan<ExternalLink className="size-4" aria-hidden="true" /></a>
        </div>
        <p className="mt-3 min-h-5 text-sm text-evermont-muted" role="status" aria-live="polite">{copyStatus}</p>
      </div>
      <p className="mt-4 text-xs leading-5 text-evermont-muted">This is not a member&apos;s personal wallet or a representation of an operational or treasury wallet. Sending cryptocurrency here does not open a bank account, create membership, or constitute a deposit. Never share a private key or recovery phrase.</p>
    </article>
  )
}
