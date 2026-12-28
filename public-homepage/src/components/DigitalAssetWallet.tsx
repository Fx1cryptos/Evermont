import React, { useEffect, useState } from 'react'
import type { ProviderInterface } from '@coinbase/wallet-sdk'
import { ExternalLink, RefreshCw, ShieldCheck, WalletCards } from 'lucide-react'
import useSWR from 'swr'

const TOKEN_ADDRESS = '0x302822C1d64b4163b2AC2D27b52aec372498cCCC' as const
const BASE_CHAIN_ID = 8453
const BASE_CHAIN_HEX = '0x2105'

const formatTokenAmount = (rawHex: string, decimals: number) => {
  const raw = BigInt(rawHex)
  const divisor = 10n ** BigInt(decimals)
  const whole = raw / divisor
  const fraction = (raw % divisor).toString().padStart(decimals, '0').slice(0, 6).replace(/0+$/, '')
  return `${new Intl.NumberFormat('en-US').format(whole)}${fraction ? `.${fraction}` : ''}`
}

const readTokenBalance = async (provider: ProviderInterface, address: string) => {
  const paddedAddress = address.toLowerCase().replace(/^0x/, '').padStart(64, '0')
  const [decimalsResult, balanceResult] = await Promise.all([
    provider.request({ method: 'eth_call', params: [{ to: TOKEN_ADDRESS, data: '0x313ce567' }, 'latest'] }),
    provider.request({ method: 'eth_call', params: [{ to: TOKEN_ADDRESS, data: `0x70a08231${paddedAddress}` }, 'latest'] }),
  ])
  if (typeof decimalsResult !== 'string' || typeof balanceResult !== 'string') throw new Error('The wallet did not return a valid token balance.')
  const decimals = Number(BigInt(decimalsResult))
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 36) throw new Error('The token returned an invalid decimals value.')
  return formatTokenAmount(balanceResult, decimals)
}

const shortenAddress = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`

export const DigitalAssetWallet: React.FC = () => {
  const [provider, setProvider] = useState<ProviderInterface | null>(null)
  const [address, setAddress] = useState<string | null>(null)
  const [chainId, setChainId] = useState<number | null>(null)
  const [isConnecting, setIsConnecting] = useState(false)
  const [isSwitching, setIsSwitching] = useState(false)
  const [message, setMessage] = useState('')
  const isBase = chainId === BASE_CHAIN_ID

  const { data: balance, error: balanceError, isLoading: isBalanceLoading, mutate: refreshBalance } = useSWR(
    provider && address && isBase ? `evermont-token-balance:${address.toLowerCase()}` : null,
    () => readTokenBalance(provider!, address!),
    { revalidateOnFocus: true, refreshInterval: 30_000 },
  )

  useEffect(() => {
    if (!provider) return

    const handleAccountsChanged = (accounts: string[]) => {
      setAddress(accounts[0] ?? null)
      setMessage('')
    }
    const handleChainChanged = (nextChain: string) => {
      setChainId(Number.parseInt(nextChain, 16))
      setMessage('')
    }
    const handleDisconnect = () => {
      setProvider(null)
      setAddress(null)
      setChainId(null)
      setMessage('Wallet disconnected.')
    }

    provider.on('accountsChanged', handleAccountsChanged)
    provider.on('chainChanged', handleChainChanged)
    provider.on('disconnect', handleDisconnect)
    return () => {
      provider.removeListener('accountsChanged', handleAccountsChanged)
      provider.removeListener('chainChanged', handleChainChanged)
      provider.removeListener('disconnect', handleDisconnect)
    }
  }, [provider])

  const connectWallet = async () => {
    setIsConnecting(true)
    setMessage('')
    try {
      const { createCoinbaseWalletSDK } = await import('@coinbase/wallet-sdk')
      const walletSdk = createCoinbaseWalletSDK({
        appName: 'EVERMONT Credit Union',
        appLogoUrl: 'https://evermontcredit.online/images/evermont-logo.jpeg',
        appChainIds: [BASE_CHAIN_ID],
        preference: { options: 'all' },
      })
      const nextProvider = walletSdk.getProvider()
      const [accounts, activeChain] = await Promise.all([
        nextProvider.request({ method: 'eth_requestAccounts' }),
        nextProvider.request({ method: 'eth_chainId' }),
      ])
      if (!Array.isArray(accounts) || typeof accounts[0] !== 'string') throw new Error('No wallet account was selected.')
      if (typeof activeChain !== 'string') throw new Error('The wallet did not return its active network.')
      setProvider(nextProvider)
      setAddress(accounts[0])
      setChainId(Number.parseInt(activeChain, 16))
      setMessage('Connected using Coinbase Wallet. No transaction has been requested.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to connect to Coinbase Wallet.')
    } finally {
      setIsConnecting(false)
    }
  }

  const switchToBase = async () => {
    if (!provider) return
    setIsSwitching(true)
    setMessage('')
    try {
      await provider.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: BASE_CHAIN_HEX }] })
      const activeChain = await provider.request({ method: 'eth_chainId' })
      if (typeof activeChain === 'string') setChainId(Number.parseInt(activeChain, 16))
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to switch the wallet to Base.')
    } finally {
      setIsSwitching(false)
    }
  }

  const disconnectWallet = async () => {
    if (provider) await provider.disconnect().catch(() => undefined)
    setProvider(null)
    setAddress(null)
    setChainId(null)
    setMessage('Wallet disconnected from this page.')
  }

  return (
    <section className="rounded-3xl border border-evermont-border bg-evermont-white p-6 shadow-sm sm:p-8" aria-labelledby="wallet-card-title">
      <div className="flex items-start gap-4">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-evermont-dark text-evermont-gold"><WalletCards className="size-5" aria-hidden="true" /></div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-evermont-blue">Coinbase Wallet · Base</p>
          <h2 id="wallet-card-title" className="mt-2 font-serif text-2xl text-evermont-dark">Read your EVERMONT balance</h2>
          <p className="mt-2 text-sm leading-6 text-evermont-muted">Connect a wallet to read its public token balance on Base. This page cannot move assets, request approvals or access private keys.</p>
        </div>
      </div>

      {!address ? (
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
          <button type="button" onClick={connectWallet} disabled={isConnecting} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-evermont-dark px-5 py-3 text-sm font-semibold text-evermont-white transition hover:bg-evermont-blue disabled:cursor-wait disabled:opacity-60">
            <WalletCards className="size-4" aria-hidden="true" />{isConnecting ? 'Connecting…' : 'Connect Coinbase Wallet'}
          </button>
          <a href="https://www.coinbase.com/wallet" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-evermont-border px-5 py-3 text-sm font-semibold text-evermont-blue hover:bg-evermont-light">Get Coinbase Wallet<ExternalLink className="size-4" aria-hidden="true" /></a>
        </div>
      ) : (
        <div className="mt-6 border-t border-evermont-border pt-5">
          <dl className="grid gap-4 rounded-2xl bg-evermont-light p-4 sm:grid-cols-2 sm:p-5">
            <div><dt className="text-xs font-semibold uppercase tracking-[0.14em] text-evermont-muted">Connected wallet</dt><dd className="mt-1 break-all font-mono text-sm font-semibold text-evermont-dark" title={address}>{shortenAddress(address)}</dd></div>
            <div><dt className="text-xs font-semibold uppercase tracking-[0.14em] text-evermont-muted">Network</dt><dd className="mt-1 text-sm font-semibold text-evermont-dark">{isBase ? 'Base Mainnet · chain ID 8453' : `Unsupported network · chain ID ${chainId ?? 'unknown'}`}</dd></div>
            <div className="sm:col-span-2"><dt className="text-xs font-semibold uppercase tracking-[0.14em] text-evermont-muted">EVERMONT token balance</dt><dd className="mt-1 text-lg font-semibold text-evermont-dark">{!isBase ? 'Switch to Base to read this balance' : isBalanceLoading ? 'Reading on-chain balance…' : balanceError ? 'Balance unavailable' : `${balance ?? '—'} EVERMONT`}</dd></div>
          </dl>
          <div className="mt-5 flex flex-wrap gap-3">
            {!isBase && <button type="button" onClick={switchToBase} disabled={isSwitching} className="inline-flex min-h-10 items-center justify-center rounded-full border border-evermont-blue px-4 py-2 text-sm font-semibold text-evermont-blue hover:bg-evermont-light disabled:opacity-60">{isSwitching ? 'Switching…' : 'Switch to Base'}</button>}
            {isBase && balanceError && <button type="button" onClick={() => void refreshBalance()} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-evermont-blue px-4 py-2 text-sm font-semibold text-evermont-blue hover:bg-evermont-light"><RefreshCw className="size-4" aria-hidden="true" />Retry balance</button>}
            <button type="button" onClick={() => void disconnectWallet()} className="inline-flex min-h-10 items-center justify-center rounded-full border border-evermont-border px-4 py-2 text-sm font-semibold text-evermont-muted hover:bg-evermont-light">Disconnect</button>
          </div>
        </div>
      )}

      <p role="status" aria-live="polite" className="mt-4 min-h-5 text-sm text-evermont-muted">{message || (balanceError ? 'The public Base RPC could not read this balance. You can retry without submitting a transaction.' : '')}</p>
      <div className="mt-4 flex items-start gap-2 border-t border-evermont-border pt-4 text-xs leading-5 text-evermont-muted"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-evermont-blue" aria-hidden="true" /><span>Non-custodial display only. Disconnecting ends this page’s session; wallet permissions can also be managed in Coinbase Wallet. Never share a seed phrase or private key.</span></div>
    </section>
  )
}
