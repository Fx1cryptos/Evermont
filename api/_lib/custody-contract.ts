// Future server-side port. No adapter is registered and no route exposes these operations.
// Application approval, event deduplication and independent reconciliation precede posting.
type NetworkAsset = Readonly<{ providerAssetId: string; network: string }>
type ConfirmedPayout = Readonly<{ approvalId: string; memberId: string; asset: NetworkAsset;
  amountMinor: string; destinationReference: string; feeQuoteId: string; idempotencyKey: string }>
export interface CustodyProvider {
  requestAddress(memberId: string, asset: NetworkAsset): Promise<{ address: string; memo?: string }>
  verifyWebhook(rawBody: Uint8Array, headers: Headers): Promise<{ eventId: string; transferId: string }>
  getTransfer(transferId: string): Promise<{ asset: NetworkAsset; amountMinor: string; confirmations: number;
    state: 'pending' | 'confirmed' | 'reorged' | 'failed' }>
  requestPayout(approved: ConfirmedPayout): Promise<{ transferId: string }>
  listSettlements(cursor?: string): Promise<{ references: string[]; next?: string }>
}
