// Shared only across this site's tabs. The epoch is random and carries no credentials.
const key = 'evermont-auth-attempt'
export function invalidateAuthAttempts() {
  invalidateRouteAttempts()
  try { localStorage.setItem(key, crypto.randomUUID()) }
  catch { try { localStorage.removeItem(key) } catch { /* Revocation must still run. */ } }
}
export function currentAuthEpoch() { try { return localStorage.getItem(key) } catch { return null } }
let routeGeneration = 0
export function invalidateRouteAttempts() { routeGeneration++ }
export function captureAttempt() {
  const generation = routeGeneration
  const epoch = currentAuthEpoch()
  const path = location.pathname
  const routeKey = history.state?.key
  let valid = true
  return {
    epoch,
    current: () => valid && generation === routeGeneration && currentAuthEpoch() === epoch && location.pathname === path && history.state?.key === routeKey,
    cancel: () => { valid = false },
  }
}

// Check again at the SDK storage write: setSession itself awaits a user lookup.
const installations = new Map<string, () => boolean>()
function tokenClaims(token: string) {
  return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
}
export async function guardedInstall<T>(token: string, current: () => boolean, install: () => Promise<T>) {
  const claims = tokenClaims(token)
  const key = claims.session_id || token
  if (!current() || installations.has(key)) throw Error('Sign-in attempt expired.')
  // Do not let setSession take its refresh-token branch and issue an unbound token.
  if (!(claims.exp > Date.now()/1000 + 120)) throw Error('Sign-in attempt expired.')
  installations.set(key, current)
  try { return await install() } finally { installations.delete(key) }
}
export function checkSessionWrite(value: string) {
  if (!installations.size) return
  const token = JSON.parse(value)?.access_token
  if (!token) return
  const guard = installations.get(tokenClaims(token).session_id || token)
  if (guard && !guard()) throw Error('Sign-in attempt expired.')
}

export function submissionGate() {
  let pending = false
  return {
    begin() { if (pending) return false; pending = true; return true },
    end() { pending = false },
  }
}
