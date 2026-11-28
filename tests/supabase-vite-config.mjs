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
  const names = ['VERCEL_ENV', 'STAGING_SUPABASE_PROJECT_REF', 'VITE_SUPABASE_URL', 'SUPABASE_URL',
    'NEXT_PUBLIC_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_ANON_KEY', 'SUPABASE_ANON_KEY']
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
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(url(productionRef)),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(keyFor(productionRef)),
    })
    assert.deepEqual(prod.config.envPrefix, [])
    const preferred = await configure('production', productionRef, keyFor(stagingRef), {
      VITE_SUPABASE_ANON_KEY: keyFor(productionRef),
    })
    assert.deepEqual(preferred.config.define, prod.config.define)
    await assert.rejects(configure('production', productionRef, keyFor(productionRef, 'service_role')), /service-role key/)
    await assert.rejects(configure('production', stagingRef, keyFor(stagingRef)), /Production Supabase target/)
    const preview = { STAGING_SUPABASE_PROJECT_REF: stagingRef }
    const staging = await configure('preview', stagingRef, keyFor(stagingRef), preview)
    assert.equal(staging.config.define['import.meta.env.VITE_SUPABASE_URL'], JSON.stringify(url(stagingRef)))
    await assert.rejects(configure('preview', stagingRef, keyFor(productionRef), preview), /other-project anon key/)
    await assert.rejects(configure('preview', productionRef, keyFor(productionRef), {
      STAGING_SUPABASE_PROJECT_REF: productionRef,
    }), /non-production STAGING_SUPABASE_PROJECT_REF/)
  } finally {
    for (const name of names) {
      if (saved[name] === undefined) delete process.env[name]
      else process.env[name] = saved[name]
    }
  }
})
