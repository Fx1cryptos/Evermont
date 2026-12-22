import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadConfigFromFile } from 'vite'

const productionRef = 'gdodqiwjcezdznzroupw'
const stagingRef = 'buwormipuvioeqowwseq'
const url = (ref) => `https://${ref}.supabase.co`
const build = { command: 'build', mode: 'production', isSsrBuild: false, isPreview: false }
const keyFor = (ref, role = 'anon') => {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
  return [encode({ alg: 'none' }), encode({ ref, role }), 'fixture'].join('.')
}

test('Vite accepts the unprefixed public key without crossing environment boundaries', async () => {
  const names = ['VITE_SUPPORT_STAFF_TOPIC','VITE_SUPPORT_MEMBER_TOPIC','EVERMONT_REVIEW_BALANCE_WORKSPACE','VERCEL_ENV', 'STAGING_SUPABASE_PROJECT_REF', 'VITE_SUPABASE_URL', 'SUPABASE_URL',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY','NEXT_PUBLIC_SUPABASE_URL', 'EVERMONT_GITHUB_OAUTH_ORIGIN', 'VITE_SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_ANON_KEY', 'SUPABASE_ANON_KEY']
  const previousFetch = global.fetch
  global.fetch = async () => Response.json({})
  const saved = Object.fromEntries(names.map(name => [name, process.env[name]]))
  const configure = (environment, ref, key, extra = {}) => {
    Object.assign(process.env, Object.fromEntries(names.map(name => [name, ''])), {
      VERCEL_ENV: environment,
      VITE_SUPABASE_URL: url(ref),
      SUPABASE_URL: url(ref),
      SUPABASE_ANON_KEY: key,
      ...extra,
    })
    // Preview rejects a defined legacy URL unless it matches the staging pin.
    delete process.env.NEXT_PUBLIC_SUPABASE_URL
    return loadConfigFromFile(build, 'vite.config.ts', undefined, 'silent')
  }

  try {
    const origin = 'https://approved-staging.vercel.app'
    const prod = await configure('production', productionRef, keyFor(productionRef), { EVERMONT_GITHUB_OAUTH_ORIGIN: origin })
    assert.deepEqual(prod.config.define, {
      'import.meta.env.VITE_GITHUB_OAUTH_ORIGIN': JSON.stringify(''),
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(url(productionRef)),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(keyFor(productionRef)),
    })
    assert.deepEqual(prod.config.envPrefix, [])
    const topics = await configure('production',productionRef,keyFor(productionRef),{
      VITE_SUPPORT_STAFF_TOPIC:'fixture:staff',VITE_SUPPORT_MEMBER_TOPIC:'fixture:{userId}',
    })
    assert.deepEqual(topics.config.define, {...prod.config.define,
      'import.meta.env.VITE_SUPPORT_STAFF_TOPIC':'"fixture:staff"',
      'import.meta.env.VITE_SUPPORT_MEMBER_TOPIC':'"fixture:{userId}"',
    })
    const invalidTopic = await configure('production',productionRef,keyFor(productionRef),{VITE_SUPPORT_MEMBER_TOPIC:'shared'})
    assert.deepEqual(invalidTopic.config.define,prod.config.define)
    const ignoredReview = await configure('production',productionRef,keyFor(productionRef),{EVERMONT_REVIEW_BALANCE_WORKSPACE:'true'})
    assert.deepEqual(ignoredReview.config.define, prod.config.define)
    const legacyAlias = await configure('production', productionRef, '', {NEXT_PUBLIC_SUPABASE_ANON_KEY:keyFor(productionRef)})
    assert.deepEqual(legacyAlias.config.define,prod.config.define)
    const preferred = await configure('production', productionRef, keyFor(stagingRef), {
      VITE_SUPABASE_ANON_KEY: keyFor(productionRef),
    })
    assert.deepEqual(preferred.config.define, prod.config.define)
    await assert.rejects(configure('production', productionRef, keyFor(productionRef, 'service_role')), /service-role key/)
    await assert.rejects(configure('production', stagingRef, keyFor(stagingRef)), /Production Supabase target/)
    const preview = { STAGING_SUPABASE_PROJECT_REF: stagingRef }
    const staging = await configure('preview', stagingRef, keyFor(stagingRef), preview)
    assert.equal(staging.config.define['import.meta.env.VITE_SUPABASE_URL'], JSON.stringify(url(stagingRef)))
    assert.equal(staging.config.define['import.meta.env.VITE_GITHUB_OAUTH_ORIGIN'], JSON.stringify(''))
    const review = await configure('preview',stagingRef,keyFor(stagingRef),{...preview,EVERMONT_REVIEW_BALANCE_WORKSPACE:'true'})
    assert.equal(review.config.define['import.meta.env.VITE_REVIEW_BALANCE_WORKSPACE'],'true')
    const enabled = await configure('preview', stagingRef, keyFor(stagingRef), {
      ...preview, EVERMONT_GITHUB_OAUTH_ORIGIN: origin,
    })
    assert.equal(enabled.config.define['import.meta.env.VITE_GITHUB_OAUTH_ORIGIN'], JSON.stringify(origin))
    for (const invalid of ['https://evermontcredit.online', origin + '/unexpected', 'http://approved-staging.vercel.app']) {
      const rejected = await configure('preview', stagingRef, keyFor(stagingRef), {
        ...preview, EVERMONT_GITHUB_OAUTH_ORIGIN: invalid,
      })
      assert.equal(rejected.config.define['import.meta.env.VITE_GITHUB_OAUTH_ORIGIN'], JSON.stringify(''))
    }
    await assert.rejects(configure('preview', stagingRef, keyFor(productionRef), preview), /other-project anon key/)
    await assert.rejects(configure('preview', productionRef, keyFor(productionRef), {
      STAGING_SUPABASE_PROJECT_REF: productionRef,
    }), /non-production STAGING_SUPABASE_PROJECT_REF/)
  } finally {
    global.fetch = previousFetch
    for (const name of names) {
      if (saved[name] === undefined) delete process.env[name]
      else process.env[name] = saved[name]
    }
  }
})
