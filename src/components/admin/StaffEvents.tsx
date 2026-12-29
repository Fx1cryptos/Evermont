export function StaffEvents({staff}:{staff:string}) {
  return staff ? <p role="status" className="rounded-xl border bg-white p-3 text-sm">Staff notification history is unavailable.</p> : null
}
