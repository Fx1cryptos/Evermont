import React from 'react'
import { CONTACT_EMAIL } from '@/components/site/ContactChannels'
import { Link } from 'react-router-dom'
import { SiteHeader } from '@/components/site/SiteHeader'
import { SiteFooter } from '@/components/site/SiteFooter'
import { Seo } from '@/components/Seo'
import { PUBLIC_SITE_NAME, SITE_URL, SUPPORT_EMAIL, routeMeta } from '@/config/site'
import {
  ArrowRight,
  Car,
  Check,
  CreditCard,
  ExternalLink,
  Gem,
  Landmark,
  LockKeyhole,
  PiggyBank,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  WalletCards,
} from 'lucide-react'

const products = [
  { name: 'Checking', slug: 'checking', href: '/services/checking', description: 'Understand account features, fees and questions to consider.', benefit: 'Everyday account education', icon: WalletCards, tone: 'blue' },
  { name: 'Savings', slug: 'savings', href: '/services/savings', description: 'Explore savings approaches for different financial goals.', benefit: 'Goal-based planning topics', icon: PiggyBank, tone: 'gold' },
  { name: 'Credit Cards', slug: 'loans', href: '/credit-cards', description: 'Learn about statements, card terms and responsible use.', benefit: 'Credit-use education', icon: CreditCard, tone: 'ink' },
  { name: 'Retirement Plans', slug: 'investments', href: '/retirement', description: 'Review the basics of employer-sponsored savings plans.', benefit: 'Retirement planning education', icon: TrendingUp, tone: 'blue' },
  { name: 'Digital Assets', slug: 'digital-assets', href: '/services/digital-assets', description: 'Understand volatility, custody and digital-asset risks.', benefit: 'Digital-asset education', icon: Gem, tone: 'ink' },
  { name: 'Personal Loans', slug: 'loans', href: '/loans/personal', description: 'Consider borrowing costs, repayment terms and what to prepare.', benefit: 'Borrowing education', icon: Landmark, tone: 'blue' },
  { name: 'Auto Loans', slug: 'loans', href: '/loans/auto', description: 'Review financing terms and questions to consider before buying.', benefit: 'Auto-financing education', icon: Car, tone: 'gold' },
]

const benefits = ['Account and payment education', 'Borrowing and credit fundamentals', 'Wealth planning and retirement topics']

export const HomePage: React.FC = () => {
  const meta = routeMeta('/')!
  const orgJsonLd = { '@context': 'https://schema.org', '@type': 'Organization', name: PUBLIC_SITE_NAME, url: SITE_URL, email: SUPPORT_EMAIL, description: meta.description }

  return (
    <div className="min-h-screen bg-[#f8fafc] pb-11 text-[#101533]">
      <Seo title={meta.title} description={meta.description} path="/" jsonLd={orgJsonLd} />
      <SiteHeader />

      <main id="top">
        <section className="relative overflow-hidden bg-white">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 lg:grid-cols-[0.9fr_1.1fr] lg:px-8 lg:py-24">
            <div className="relative z-10">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#C9A227]/30 bg-[#fffaf0] px-3 py-1.5 text-xs font-bold uppercase tracking-[0.15em] text-[#8d6e0c]"><Sparkles className="size-3.5" /> Private Wealth Banking</div>
              <h1 className="max-w-2xl text-5xl font-semibold leading-[1.05] tracking-[-0.045em] text-[#101533] sm:text-6xl lg:text-[72px]">A considered approach to <span className="text-[#142541]">private wealth.</span></h1>
              <p className="mt-7 max-w-xl text-lg leading-8 text-slate-600">Explore clear, practical information on everyday banking, lending, wealth planning and digital assets. This prototype does not imply that any financial product or service is available.</p>
              <div className="mt-9 flex flex-wrap items-center gap-4"><Link to="/membership" className="inline-flex items-center gap-2 rounded-full bg-[#142541] px-6 py-3.5 text-sm font-semibold text-white shadow-xl shadow-[#07142D]/20 transition hover:-translate-y-0.5 hover:bg-[#1D3552]">Membership Information <ArrowRight className="size-4" /></Link><Link to="/login" className="rounded-full border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-[#142541] transition hover:border-[#142541]">Sign In</Link><a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-[#142541] underline">Chat Us · Email</a></div>
            </div>
            <figure className="relative overflow-hidden rounded-[2rem] border border-[#C9A227]/60 bg-[#142541] p-2 shadow-2xl shadow-blue-950/20">
              <img src="/images/member-consultation.jpeg" alt="Two advisers meet with parents and a child over a financial document." className="aspect-[6/5] w-full rounded-[1.5rem] object-cover" />
              <figcaption className="px-3 pb-2 pt-3 text-sm leading-6 text-white">A family reviews financial priorities with two advisers.</figcaption>
            </figure>
          </div>
        </section>

        <section id="products" className="mx-auto max-w-7xl px-5 py-20 lg:px-8 lg:py-28"><div className="flex flex-col justify-between gap-5 md:flex-row md:items-end"><div><p className="text-sm font-bold uppercase tracking-[0.18em] text-[#C9A227]">Made for your next move</p><h2 className="mt-3 text-4xl font-semibold tracking-[-0.035em] sm:text-5xl">Financial topics<br className="hidden sm:block" /> for clearer decisions.</h2></div><p className="max-w-sm text-base leading-7 text-slate-500">Explore educational guides. Product availability, eligibility and terms must be confirmed through official disclosures.</p></div><div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{products.map(({ name, href, description, benefit, icon: Icon, tone }) => <Link key={name} to={href} aria-label={`Explore ${name}`} className="group flex min-h-[280px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-[#142541]/30 hover:shadow-xl"><div className="flex flex-1 flex-col p-5"><div className="flex items-start justify-between gap-3"><div className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${tone === 'gold' ? 'bg-[#fff8df] text-[#a17c0b]' : tone === 'ink' ? 'bg-slate-100 text-slate-700' : 'bg-[#E9EEF4] text-[#142541]'}`}><Icon className="size-5" /></div></div><h3 className="mt-5 text-lg font-semibold">{name}</h3><p className="mt-2 text-sm leading-6 text-slate-500">{description}</p><div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4"><span className="text-xs font-semibold text-slate-600">{benefit}</span><span className="inline-flex items-center gap-1.5 rounded-full bg-[#142541] px-3 py-2 text-xs font-bold text-white transition group-hover:bg-[#1D3552]">Explore <ExternalLink className="size-3.5" /></span></div></div></Link>)}</div></section>

        <section id="about" className="bg-[#101533] text-white"><div className="mx-auto grid max-w-7xl gap-14 px-5 py-20 lg:grid-cols-2 lg:items-center lg:px-8 lg:py-24"><div><p className="text-sm font-bold uppercase tracking-[0.18em] text-[#f1d56f]">About EVERMONT</p><h2 className="mt-4 text-4xl font-semibold leading-tight tracking-[-0.03em] sm:text-5xl">A clearer view<br />of what comes next.</h2><p className="mt-6 max-w-lg text-base leading-8 text-slate-300">This prototype brings together educational material on financial topics, account guidance and member support. Product availability and eligibility are not implied.</p><Link to="/about" className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-[#f1d56f] hover:text-white">About EVERMONT <ArrowRight className="size-4" /></Link></div><div className="grid gap-4 sm:grid-cols-2">{benefits.map((benefit, index) => <div key={benefit} className={`rounded-2xl border border-white/10 p-5 ${index === 0 ? 'bg-white/10 sm:col-span-2' : 'bg-white/5'}`}><div className="flex items-start gap-4"><div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#C9A227] text-[#101533]"><Check className="size-4" /></div><p className="font-medium leading-6 text-slate-100">{benefit}</p></div></div>)}</div></div></section>

        <section id="security" className="mx-auto max-w-7xl px-5 py-20 lg:px-8 lg:py-24"><div className="grid gap-10 rounded-3xl border border-slate-200 bg-white p-7 shadow-sm sm:p-10 lg:grid-cols-[1fr_1.5fr] lg:p-14"><div><div className="flex size-12 items-center justify-center rounded-xl bg-[#E9EEF4] text-[#142541]"><LockKeyhole className="size-6" /></div><h2 className="mt-5 text-3xl font-semibold tracking-tight">Practical security guidance.</h2><p className="mt-4 leading-7 text-slate-500">Review general account-safety practices and verify a provider’s protections before sharing personal information.</p></div><div className="grid gap-7 sm:grid-cols-3"><div><ShieldCheck className="size-5 text-[#C9A227]" /><h3 className="mt-3 font-semibold">Account safety</h3><p className="mt-2 text-sm leading-6 text-slate-500">Use unique passwords and multifactor authentication where available.</p></div><div><Users className="size-5 text-[#C9A227]" /><h3 className="mt-3 font-semibold">Verified support</h3><p className="mt-2 text-sm leading-6 text-slate-500">Use contact details published on a provider’s official website.</p></div><div><Landmark className="size-5 text-[#C9A227]" /><h3 className="mt-3 font-semibold">Privacy and terms</h3><p className="mt-2 text-sm leading-6 text-slate-500">Review privacy notices and disclosures before sharing information.</p></div></div></div></section>

        <section id="open-account" className="bg-[#eef1ff]"><div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-7 px-5 py-16 sm:flex-row sm:items-center lg:px-8"><div><p className="text-sm font-bold uppercase tracking-[0.18em] text-[#142541]">Start where you are</p><h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Explore the information available.</h2></div><Link to="/membership" className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#142541] px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-900/15 transition hover:bg-[#1D3552]">Membership Information <ArrowRight className="size-4" /></Link></div></section>
      </main>

      <SiteFooter />
    </div>
  )
}
export default HomePage
