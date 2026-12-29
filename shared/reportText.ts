// Cover contiguous, formatted and full-width numeric identifiers. Do not run
// typed money, dates or UUID fields through a free-text projection.
export function reportText(value: string) {
  return value.normalize('NFKC').replace(/[^0-9]/g,'').length > 4 ? '[redacted]' : value
}
