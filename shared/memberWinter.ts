// Separate from the public Christmas campaign. Pacific standard time throughout.
const opens = Date.parse('2026-12-28T00:00:00-08:00')
const closes = Date.parse('2027-01-11T00:00:00-08:00')

export function memberWinterStatus(now: number) {
  const phase = now < opens ? 'upcoming' : now < closes ? 'pending' : 'expired'
  return {
    phase,
    acceptingClaims: false,
    refreshInMs: now >= closes ? 0 : (now < opens ? opens : closes) - now,
  } as const
}
