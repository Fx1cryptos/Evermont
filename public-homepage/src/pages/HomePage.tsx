import React from 'react'
import { PageMeta } from '@/components/PageMeta'
import { PublicChrome } from '@/components/PublicChrome'
import { pageByPath } from '@/content/publicPages'
import { HomeContactStrip, HomeCryptoStockFeature, HomeHero, HomeMembershipCallout, HomePrinciples, HomeServiceHighlights, HomeStory, HomeWealthFeature } from '@/components/HomepageSections'
import { HomeFeatures } from '@/components/HomeFeatures'
import { HomeFaq } from '@/components/HomeFaq'

const seo = pageByPath('/')!

export const HomePage: React.FC = () => (
  <PublicChrome>
    <PageMeta title={seo.title} description={seo.description} path={seo.path} image="/images/evermont-advisory-hero.png" jsonLd />
    <main id="main">
      <HomeHero />
      <HomeStory />
      <HomeFeatures />
      <HomeServiceHighlights />
      <HomeMembershipCallout />
      <HomeWealthFeature />
      <HomeCryptoStockFeature />
      <HomePrinciples />
      <HomeFaq />
      <HomeContactStrip />
    </main>
  </PublicChrome>
)

export default HomePage
