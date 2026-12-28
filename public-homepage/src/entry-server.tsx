import { renderToString } from 'react-dom/server'
import { HelmetProvider, type HelmetServerState } from 'react-helmet-async'
import { StaticRouter } from 'react-router-dom/server'
import { publicPages, prerenderPaths, SITE_URL } from '@/content/publicPages'
import { AppRoutes } from '@/App'

export { publicPages, prerenderPaths, SITE_URL }

export function render(url: string) {
  const helmetContext: { helmet?: HelmetServerState } = {}
  const html = renderToString(
    <HelmetProvider context={helmetContext}>
      <StaticRouter location={url}>
        <AppRoutes />
      </StaticRouter>
    </HelmetProvider>,
  )
  if (!helmetContext.helmet) throw new Error(`Missing document head for ${url}`)
  return { html, helmet: helmetContext.helmet }
}
