import useSWR from 'swr'
import type { Account } from '@/types'
import { transactionService } from '@/services/transactionService'
import { activityMoney } from '@/utils/activityPresentation'

export function IllustrativeFigure({
  memberId,
  account,
  hidden,
}: {
  memberId: string
  account: Account
  hidden: boolean
}) {
  const { data, error, mutate } = useSWR(
    account.userId === memberId ? ['dashboard-demo-accounts', memberId] : null,
    () => transactionService.getDemoAccountHistories(memberId),
  )
  if (account.userId !== memberId) return null
  if (error)
    return (
      <p role="status" className="mt-3 text-sm">
        Illustrative figure unavailable.{' '}
        <button className="underline" onClick={() => void mutate()}>
          Retry
        </button>
      </p>
    )
  const history = data?.find((item) => item.accountId === account.id)
  if (!history) return null
  return (
    <div className="mt-4 rounded-xl border-l-4 border-[#C9A227] bg-slate-50 p-4 text-[#07142D]">
      <p className="text-sm font-semibold">Illustrative account figure</p>
      <p className="mt-1 break-words text-3xl font-bold tabular-nums">
        {hidden ? '••••••' : activityMoney(history.balance, account.currency)}{' '}
        <span className="text-sm">{account.currency}</span>
      </p>
      <p className="mt-1 text-xs">
        {history.entries.length} illustrative entries · Excluded from available
        funds.
      </p>
    </div>
  )
}
