import React from 'react'
import { PageMeta } from '@/components/PageMeta'
import { PublicChrome } from '@/components/PublicChrome'
import { pageByPath } from '@/content/publicPages'
import { HomeContactStrip, HomeCryptoStockFeature, HomeHero, HomeMembershipCallout, HomePrinciples, HomeServiceHighlights, HomeStory } from '@/components/HomepageSections'

const seo = pageByPath('/')!

export const HomePage: React.FC = () => (
  <PublicChrome>
    <PageMeta title={seo.title} description={seo.description} path={seo.path} image={seo.image} jsonLd />
    <main id="main">
      <HomeHero />
      <HomeStory />
      <HomeServiceHighlights />
      <HomeCryptoStockFeature />
      <HomePrinciples />
      <HomeMembershipCallout />
      <HomeContactStrip />
    </main>
  </PublicChrome>
)

export default HomePage
