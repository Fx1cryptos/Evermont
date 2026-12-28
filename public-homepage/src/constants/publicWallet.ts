export const EVERMONT_PUBLIC_WALLET = '0x44654c8F41a73514c205f67D643Ee7B4eA698364'
export const EVERMONT_PUBLIC_WALLET_NETWORK = 'Base'
export const EVERMONT_PUBLIC_WALLET_EXPLORER = `https://basescan.org/address/${EVERMONT_PUBLIC_WALLET}`

export const isValidPublicWalletAddress = (address: string) => /^0x[a-fA-F0-9]{40}$/.test(address)
