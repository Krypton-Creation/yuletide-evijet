// Static server for Railway. Node built ins only, no dependencies.
// Order: static pages (/privacy, /terms) first, then real files, then the SPA fallback.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist')
const PORT = Number(process.env.PORT) || 3000

const STATIC_PAGES = {
  '/privacy': 'privacy.html',
  '/terms': 'terms.html',
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
}
const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.svg', '.txt', '.xml'])

const cache = new Map()

function load(file) {
  let entry = cache.get(file)
  if (entry) return entry
  const raw = fs.readFileSync(file)
  const ext = path.extname(file)
  entry = { raw, ext }
  if (COMPRESSIBLE.has(ext)) {
    entry.br = zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } })
    entry.gzip = zlib.gzipSync(raw, { level: 9 })
  }
  cache.set(file, entry)
  return entry
}

function resolveFile(pathname) {
  if (STATIC_PAGES[pathname]) return path.join(DIST, STATIC_PAGES[pathname])
  const candidate = path.normalize(path.join(DIST, pathname))
  if (candidate !== DIST && !candidate.startsWith(DIST + path.sep)) return null
  try {
    if (fs.statSync(candidate).isFile()) return candidate
  } catch {
    // Not a file on disk, fall through.
  }
  // Missing files with an extension are real 404s, not page routes.
  if (path.extname(pathname)) return null
  return path.join(DIST, 'index.html')
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }

  let pathname
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
  } catch {
    res.writeHead(400).end()
    return
  }
  if (pathname.length > 1 && pathname.endsWith('/')) pathname = pathname.slice(0, -1)
  if (pathname === '/') pathname = '/index.html'

  const file = resolveFile(pathname)
  if (!file) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found')
    return
  }

  const entry = load(file)
  const headers = {
    'Content-Type': TYPES[entry.ext] || 'application/octet-stream',
    'Cache-Control': file.includes(`${path.sep}assets${path.sep}`)
      ? 'public, max-age=31536000, immutable'
      : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'DENY',
    Vary: 'Accept-Encoding',
  }

  const accept = String(req.headers['accept-encoding'] || '')
  let body = entry.raw
  if (entry.br && /\bbr\b/.test(accept)) {
    body = entry.br
    headers['Content-Encoding'] = 'br'
  } else if (entry.gzip && /\bgzip\b/.test(accept)) {
    body = entry.gzip
    headers['Content-Encoding'] = 'gzip'
  }
  headers['Content-Length'] = body.length

  res.writeHead(200, headers)
  res.end(req.method === 'HEAD' ? undefined : body)
})

server.listen(PORT, () => console.log(`Serving dist on port ${PORT}`))
