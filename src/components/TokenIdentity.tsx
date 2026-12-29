export function TokenIdentity() {
  return <section aria-labelledby="token-name" className="my-5 rounded-2xl border border-slate-200 bg-white p-5 text-[#07142D] shadow-sm sm:p-7">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 id="token-name" className="font-serif text-3xl text-[#0504AA]">$EVERMONT</h2>
      <span className="rounded-full bg-[#F7F5EF] px-3 py-2 text-sm">Base Mainnet · Deployment unverified</span>
    </div>
    <dl className="my-5 grid gap-4 border-y border-slate-100 py-4 sm:grid-cols-3">
      {['Contract address', 'Total supply', 'Wallet references'].map(label =>
        <div key={label}><dt className="text-sm text-slate-600">{label}</dt><dd className="font-semibold">Unavailable</dd></div>)}
    </dl>
    <p className="border-l-2 border-[#C9A227] pl-3 text-sm leading-6">No verified contract is listed here. Do not send funds based on a token name alone. Tokens are volatile and can lose all value. They are not bank deposits. This portal does not provide custody or trading.</p>
  </section>
}
