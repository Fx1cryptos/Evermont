// Return complete transcripts only. Receipts must never acknowledge a partial read.
export async function supportPages<T>(page: (start: number, end: number) =>
  PromiseLike<{ data: T[] | null; error: unknown }>) {
  const rows: T[] = []
  for (;;) {
    const result = await page(rows.length, rows.length + 199)
    if (result.error) return { data: null, error: result.error }
    if (!result.data?.length) return { data: rows, error: null }
    rows.push(...result.data)
  }
}
