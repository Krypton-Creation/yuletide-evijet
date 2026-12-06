import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import App from './App'
import Legal from './components/Legal'
import { legal, meta, event } from './config'

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function renderApp(): string {
  return renderToString(<App />)
}

export function renderLegal(page: 'privacy' | 'terms'): string {
  return renderToStaticMarkup(<Legal page={page} />)
}

export function headTags(page?: 'privacy' | 'terms'): string {
  const title = page ? `${legal[page].title} | ${event.name}` : meta.title
  const tags = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(meta.description)}" />`,
    `<meta name="theme-color" content="${esc(meta.themeColor)}" />`,
  ]
  if (!page) {
    tags.push(
      `<meta property="og:type" content="website" />`,
      `<meta property="og:title" content="${esc(meta.title)}" />`,
      `<meta property="og:description" content="${esc(meta.description)}" />`,
    )
  } else {
    tags.push(`<meta name="robots" content="noindex" />`)
  }
  return tags.join('\n    ')
}
