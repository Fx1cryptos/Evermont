// Do not forward server messages, details or hints: they can contain member data.
const reasons: Record<string, string> = {
  PGRST202: 'The function or its parameter signature is unavailable in the API schema cache.',
  PGRST203: 'The supplied parameters match multiple function signatures.',
  PGRST301: 'Session verification failed. Sign in again.',
  PGRST303: 'Session verification failed. Sign in again.',
  '40001': 'Another staff member changed this record. Refresh and review the latest state.',
  '42501': 'Access denied. Check your role and the required database permissions.',
  '42883': 'A required function or signature was not found.',
  '42P01': 'A required database table or view was not found.',
  '42703': 'A required database column was not found.',
  '42804': 'The database returned an incompatible data type.',
  '22023': 'Check the supplied parameters.',
  '22P02': 'Check the format of the supplied values.',
  '23505': 'A matching record already exists.',
  '57014': 'The database operation was cancelled or timed out.',
}

export function rpcFailure(error: unknown): string {
  const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined
  if (typeof code === 'string' && Object.prototype.hasOwnProperty.call(reasons, code)) {
    return `${reasons[code]} (${code})`
  }
  return 'The service did not confirm the operation. Check connectivity and service status.'
}
