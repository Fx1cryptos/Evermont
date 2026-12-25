import React from 'react'
import { Link } from 'react-router-dom'
import { SiteHeader } from '@/components/site/SiteHeader'
import { SiteFooter } from '@/components/site/SiteFooter'
import { Seo } from '@/components/Seo'
import { SeasonalFeature, trackPublicEvent } from '@/components/site/ChristmasCampaign'
import { LOGO_PATH, OG_IMAGE, SITE_NAME, SITE_URL, SUPPORT_EMAIL, routeMeta } from '@/config/site'
import {
  ArrowRight,
  Car,
  Check,
  CreditCard,
  ExternalLink,
  Landmark,
  LockKeyhole,
  PiggyBank,
  ShieldCheck,
  TrendingUp,
  Users,
  WalletCards,
} from 'lucide-react'

const pinataGateway = 'https://gateway.pinata.cloud/ipfs/'

const products = [
  { name: 'Checking education', slug: 'checking', href: '/services/checking', description: 'Learn about common everyday account considerations.', benefit: 'Checking account information', icon: WalletCards, tone: 'blue', image: `${pinataGateway}bafkreidchfnomj35rvey7yabgyvckshfm4s56onupq2g5nuhsf5cbuzbwy` },
  { name: 'Savings education', slug: 'savings', href: '/services/savings', description: 'Explore goal-based saving concepts and information.', benefit: 'Goal-based saving guidance', icon: PiggyBank, tone: 'gold', image: `${pinataGateway}bafybeidiwp4dtjw2662f5vqwollfbtfj7dfmuk746kwsxiy2fkaryb7kva` },
  { name: 'Credit card education', slug: 'loans', href: '/credit-cards', description: 'Explore common card terms and responsible use.', benefit: 'Responsible-use education', icon: CreditCard, tone: 'ink', image: `${pinataGateway}bafkreibw4situowzxkn7xeaupaxltjbqwffw44hrstgp6er27lyx2fyymq` },
  { name: 'Retirement planning', slug: 'investments', href: '/retirement', description: 'Explore general retirement planning education.', benefit: 'Guidance for every chapter', icon: TrendingUp, tone: 'blue', image: `${pinataGateway}bafkreiarkceaf2lkozxg4donpczcgxv7nwxtukvrvh2j4d7dzajfqmn4qm` },
  { name: 'Digital Assets', slug: 'digital-assets', href: '/services/digital-assets', description: 'Explore volatility, custody and risk education.', benefit: 'Understand the opportunities and risks', icon: CreditCard, tone: 'ink', image: `${pinataGateway}bafkreiahf6sasjnaxbwvpiylqd3k3dyeos32dwlpb6qyir6u3v4cmvybpm` },
  { name: 'Personal loan education', slug: 'loans', href: '/loans/personal', description: 'Understand common personal borrowing considerations.', benefit: 'Clear borrowing guidance', icon: Landmark, tone: 'blue', image: `${pinataGateway}bafybeifr5exhupokbda4vilfwuuqkhkogxtq4lzbt7huciou6t3jkd2eja` },
  { name: 'Auto loan education', slug: 'loans', href: '/loans/auto', description: 'Review common vehicle financing considerations.', benefit: 'Plan before you buy', icon: Car, tone: 'gold', image: `${pinataGateway}bafybeifk33kwar6p5myte4d3a6gwovyiutnip75t2onj2kbxtmdsjv7bxe` },
]

const benefits = ['A personal approach to member relationships', 'Plain-language product education', 'Eligibility reviewed individually']

export const HomePage: React.FC = () => {
  const meta = routeMeta('/')!
  const orgJsonLd = { '@context': 'https://schema.org', '@type': 'Organization', name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}${LOGO_PATH}`, image: OG_IMAGE, email: SUPPORT_EMAIL, description: meta.description }

  return (
    <div className="public-site min-h-screen pb-11">
      <Seo title={meta.title} description={meta.description} path="/" jsonLd={orgJsonLd} />
      <SiteHeader />

      <main id="top">
        <SeasonalFeature />

        <section id="products" className="mx-auto max-w-7xl px-5 py-20 lg:px-8 lg:py-28"><div className="flex flex-col justify-between gap-5 md:flex-row md:items-end"><div><p className="text-sm font-bold uppercase tracking-[0.18em] text-[#C9A227]">Made for your next move</p><h2 className="mt-3 text-4xl font-semibold tracking-[-0.035em] sm:text-5xl">Financial information<br className="hidden sm:block" /> made clearer.</h2></div><p className="max-w-sm text-base leading-7 text-slate-500">Explore account information and educational guides. Availability depends on eligibility and approved services.</p></div><div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{products.map(({ name, href, description, benefit, icon: Icon, tone, image }) => <Link key={name} to={href} aria-label={`Explore ${name}`} className="group flex min-h-[390px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-[#0504AA]/30 hover:shadow-xl"><div className="relative h-40 overflow-hidden bg-slate-100"><img src={image} alt={`${name} illustration`} className="size-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" /><div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/35 to-transparent" /></div><div className="flex flex-1 flex-col p-5"><div className="flex items-start justify-between gap-3"><div className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${tone === 'gold' ? 'bg-[#fff8df] text-[#a17c0b]' : tone === 'ink' ? 'bg-slate-100 text-slate-700' : 'bg-[#edf1ff] text-[#0504AA]'}`}><Icon className="size-5" /></div><span className="rounded-full bg-slate-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">Evermont</span></div><h3 className="mt-5 text-lg font-semibold">{name}</h3><p className="mt-2 text-sm leading-6 text-slate-500">{description}</p><div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4"><span className="text-xs font-semibold text-slate-600">{benefit}</span><span className="inline-flex items-center gap-1.5 rounded-full bg-[#0504AA] px-3 py-2 text-xs font-bold text-white transition group-hover:bg-[#0807c8]">Explore <ExternalLink className="size-3.5" /></span></div></div></Link>)}</div></section>

        <section id="about" className="bg-[#101533] text-white"><div className="mx-auto grid max-w-7xl gap-14 px-5 py-20 lg:grid-cols-2 lg:items-center lg:px-8 lg:py-24"><div><p className="text-sm font-bold uppercase tracking-[0.18em] text-[#f1d56f]">Why EVERMONT Credit Union</p><h2 className="mt-4 text-4xl font-semibold leading-tight tracking-[-0.03em] sm:text-5xl">A financial partner<br />that feels closer.</h2><p className="mt-6 max-w-lg text-base leading-8 text-slate-300">This prototype explores a member-focused financial experience. It presents general product education and keeps account access and eligibility in the separate member portal.</p><Link to="/about" className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-[#f1d56f] hover:text-white">Meet the EVERMONT Credit Union difference <ArrowRight className="size-4" /></Link></div><div className="grid gap-4 sm:grid-cols-2">{benefits.map((benefit, index) => <div key={benefit} className={`rounded-2xl border border-white/10 p-5 ${index === 0 ? 'bg-white/10 sm:col-span-2' : 'bg-white/5'}`}><div className="flex items-start gap-4"><div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#C9A227] text-[#101533]"><Check className="size-4" /></div><p className="font-medium leading-6 text-slate-100">{benefit}</p></div></div>)}</div></div></section>

        <section id="security" className="mx-auto max-w-7xl px-5 py-20 lg:px-8 lg:py-24"><div className="grid gap-10 rounded-3xl border border-slate-200 bg-white p-7 shadow-sm sm:p-10 lg:grid-cols-[1fr_1.5fr] lg:p-14"><div><div className="flex size-12 items-center justify-center rounded-xl bg-[#edf1ff] text-[#0504AA]"><LockKeyhole className="size-6" /></div><h2 className="mt-5 text-3xl font-semibold tracking-tight">Your security is our standard.</h2><p className="mt-4 leading-7 text-slate-500">Read about security practices and safe digital access before continuing to the separate member portal.</p></div><div className="grid gap-7 sm:grid-cols-3"><div><ShieldCheck className="size-5 text-[#C9A227]" /><h3 className="mt-3 font-semibold">Digital security</h3><p className="mt-2 text-sm leading-6 text-slate-500">Review practical ways to secure your sign-in and recognize common risks.</p></div><div><Users className="size-5 text-[#C9A227]" /><h3 className="mt-3 font-semibold">Support channels</h3><p className="mt-2 text-sm leading-6 text-slate-500">Find verified contact information and portal support details.</p></div><div><Landmark className="size-5 text-[#C9A227]" /><h3 className="mt-3 font-semibold">Financial education</h3><p className="mt-2 text-sm leading-6 text-slate-500">Explore plain-language information on common financial topics.</p></div></div></div></section>

        <section id="open-account" className="bg-[#eef1ff]"><div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-7 px-5 py-16 sm:flex-row sm:items-center lg:px-8"><div><p className="text-sm font-bold uppercase tracking-[0.18em] text-[#0504AA]">Start where you are</p><h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Your future has room to grow.</h2></div><a href="https://app.evermontcredit.online/register" onClick={() => trackPublicEvent('account_opening_cta')} className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#0B1930] px-6 py-3.5 text-sm font-semibold text-white">Open an Account <ArrowRight className="size-4" /></a></div></section>
      </main>

      <SiteFooter />
    </div>
  )
}
export default HomePage
