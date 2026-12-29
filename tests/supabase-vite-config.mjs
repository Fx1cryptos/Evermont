import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createServer, loadConfigFromFile } from 'vite'

const productionRef = 'gdodqiwjcezdznzroupw'
const stagingRef = 'buwormipuvioeqowwseq'
const url = (ref) => `https://${ref}.supabase.co`
const build = { command: 'build', mode: 'production', isSsrBuild: false, isPreview: false }
const keyFor = (ref, role = 'anon') => {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
  return [encode({ alg: 'none' }), encode({ ref, role }), 'fixture'].join('.')
}

test('Vite accepts the unprefixed public key without crossing environment boundaries', async () => {
  const names = ['EVERMONT_REVIEW_BALANCE_WORKSPACE','VERCEL_ENV', 'STAGING_SUPABASE_PROJECT_REF', 'VITE_SUPABASE_URL', 'SUPABASE_URL',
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
    const prod = await configure('production', productionRef, keyFor(productionRef))
    assert.deepEqual(prod.config.define, {
      'import.meta.env.VITE_GITHUB_OAUTH_ORIGIN': JSON.stringify(''),
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(url(productionRef)),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(keyFor(productionRef)),
    })
    assert.deepEqual(prod.config.envPrefix, [])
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
    // Preview ignores every Supabase variable, including accidental Production
    // or retired Staging values. Its browser bundle must contain no DB target/key.
    const preview = await configure('preview', productionRef, keyFor(productionRef), {
      STAGING_SUPABASE_PROJECT_REF: stagingRef,
      EVERMONT_REVIEW_BALANCE_WORKSPACE: 'true',
      EVERMONT_GITHUB_OAUTH_ORIGIN: 'https://preview.example.vercel.app',
    })
    assert.equal(preview.config.define['import.meta.env.VITE_SUPABASE_URL'], JSON.stringify(''))
    assert.equal(preview.config.define['import.meta.env.VITE_SUPABASE_ANON_KEY'], JSON.stringify(''))
    assert.equal(preview.config.define['import.meta.env.VITE_GITHUB_OAUTH_ORIGIN'], JSON.stringify(''))
    assert.equal(preview.config.define['import.meta.env.VITE_REVIEW_BALANCE_WORKSPACE'], undefined)
    const previewWithStaging = await configure('preview', stagingRef, keyFor(stagingRef), {
      STAGING_SUPABASE_PROJECT_REF: stagingRef,
    })
    assert.equal(previewWithStaging.config.define['import.meta.env.VITE_SUPABASE_URL'], JSON.stringify(''))
    assert.equal(previewWithStaging.config.define['import.meta.env.VITE_SUPABASE_ANON_KEY'], JSON.stringify(''))
    delete process.env.EVERMONT_REVIEW_BALANCE_WORKSPACE
    const missing = await loadConfigFromFile(build, 'vite.config.ts', undefined, 'silent')
    assert.equal(missing.config.define['import.meta.env.VITE_REVIEW_BALANCE_WORKSPACE'], undefined)
    const server = await createServer({ configFile: 'vite.config.ts', server: { middlewareMode: true }, appType: 'custom', optimizeDeps: { noDiscovery: true, include: [] }, logLevel: 'silent' })
    try {
      const policy = await server.ssrLoadModule('/shared/supabasePublicConfig.ts')
      assert.throws(() => policy.resolveSupabaseUrl({
        VERCEL_ENV: 'preview',
        VITE_SUPABASE_URL: url(productionRef),
        SUPABASE_URL: url(productionRef),
      }), /Supabase access is disabled in Vercel Preview deployments/)
    } finally { await server.close() }
  } finally {
    global.fetch = previousFetch
    for (const name of names) {
      if (saved[name] === undefined) delete process.env[name]
      else process.env[name] = saved[name]
    }
  }
})
