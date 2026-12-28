import useSWR from 'swr'

export type WelcomeCampaignStatus = {
  authorized: boolean
  status: 'proposed' | 'active'
  publicTerms?: string
  startsAt: string
  endsAt: string
  checkedAt?: string
}

const fetchCampaignStatus = async (url: string): Promise<WelcomeCampaignStatus> => {
  const response = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error('Campaign status unavailable.')
  const payload = await response.json() as WelcomeCampaignStatus
  if (typeof payload.authorized !== 'boolean' || !['proposed', 'active'].includes(payload.status)) {
    throw new Error('Campaign status response was not valid.')
  }
  return payload
}

export const useWelcomeCampaign = (enabled = true) => useSWR<WelcomeCampaignStatus>(
  enabled ? '/api/christmas-campaign' : null,
  fetchCampaignStatus,
  {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
    dedupingInterval: 300_000,
  },
)
