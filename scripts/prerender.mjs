// Runs after the client and server builds.
// 1. Renders the landing page to static HTML so text paints before any JavaScript runs.
// 2. Inlines the CSS so there is no render blocking stylesheet request.
// 3. Writes privacy.html and terms.html as static pages with no JavaScript.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')
const ssrEntry = path.join(root, 'dist-ssr', 'entry-server.js')

const { renderApp, renderLegal, headTags } = await import(pathToFileURL(ssrEntry).href)

let html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8')

const cssLink = /<link rel="stylesheet"[^>]*href="(\/assets\/[^"]+\.css)"[^>]*>/
const match = html.match(cssLink)
if (!match) throw new Error('prerender: could not find the built stylesheet link in dist/index.html')
const cssFile = path.join(dist, match[1])
const style = `<style>${fs.readFileSync(cssFile, 'utf8')}</style>`

html = html
  .replace(cssLink, () => style)
  .replace('<!--app-head-->', () => headTags())
  .replace('<!--app-html-->', () => renderApp())

if (html.includes('<!--app-')) throw new Error('prerender: a placeholder was not replaced')
fs.writeFileSync(path.join(dist, 'index.html'), html)

for (const page of ['privacy', 'terms']) {
  const doc = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link rel="icon" href="data:," />
    ${headTags(page)}
    ${style}
  </head>
  <body>
    ${renderLegal(page)}
  </body>
</html>
`
  fs.writeFileSync(path.join(dist, `${page}.html`), doc)
}

// The stylesheet is inlined everywhere, so the separate file is no longer needed.
fs.rmSync(cssFile)
fs.rmSync(path.join(root, 'dist-ssr'), { recursive: true, force: true })

console.log('prerender: index.html, privacy.html and terms.html written with inline CSS')
