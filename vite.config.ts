import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv, type Plugin } from 'vite'

const REQUIRED = ['VITE_N8N_WEBHOOK_URL', 'VITE_WHATSAPP_GROUP_URL'] as const

// https only. Plain http is accepted for localhost so the flow can be tested against a local mock.
function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value)
    if (url.protocol === 'https:') return true
    return url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)
  } catch {
    return false
  }
}

function checkEnv(env: Record<string, string>): string[] {
  const problems: string[] = []
  for (const key of REQUIRED) {
    const value = (env[key] ?? '').trim()
    if (!value) problems.push(`${key} is missing or empty.`)
    else if (!isHttpsUrl(value)) problems.push(`${key} must be a full https:// URL. Got: ${value}`)
  }
  const pixel = (env.VITE_META_PIXEL_ID ?? '').trim()
  if (pixel && !/^\d{6,20}$/.test(pixel)) problems.push(`VITE_META_PIXEL_ID must be digits only. Got: ${pixel}`)
  return problems
}

// Stops a native form submit if someone taps a button before the JavaScript has arrived.
// Without this, a GET submit would reload the page and put the person's details in the URL.
const SUBMIT_GUARD = `<script>document.addEventListener('submit',function(e){e.preventDefault()},true)</script>`

// Meta Pixel. The fbq queue is created and PageView is queued straight away, but the
// pixel library (about 100KB) is only fetched after the page load event, so it never
// competes with the page itself on a slow connection.
function metaPixel(pixelId: string): Plugin {
  const pixel = pixelId
    ? `<script>
!function(f,b,e,v,n){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];
function l(){var t=b.createElement(e);t.async=!0;t.src=v;b.head.appendChild(t)}
function w(){requestAnimationFrame(function(){setTimeout(l,500)})}
b.readyState==='complete'?w():f.addEventListener('load',w)
}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init','${pixelId}');fbq('track','PageView');
</script>
<noscript><img height="1" width="1" style="display:none" alt="" src="https://www.facebook.com/tr?id=${pixelId}&ev=PageView&noscript=1"/></noscript>`
    : ''
  return {
    name: 'meta-pixel',
    transformIndexHtml: (html) => html.replace('<!--meta-pixel-->', `${SUBMIT_GUARD}\n${pixel}`),
  }
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const problems = checkEnv(env)

  if (problems.length) {
    const message = [
      '',
      'Build configuration error. Set these build variables (Railway service variables, or .env.local for local work):',
      ...problems.map((p) => `  - ${p}`),
      'There are no defaults, so leads can never go to the wrong webhook or group.',
      '',
    ].join('\n')
    if (command === 'build') throw new Error(message)
    console.warn(message)
  }

  const pixelId = (env.VITE_META_PIXEL_ID ?? '').trim()
  if (!pixelId) console.warn('VITE_META_PIXEL_ID is not set. The Meta Pixel will not be included.')

  return {
    plugins: [react(), tailwindcss(), metaPixel(pixelId)],
    build: { target: 'es2020', cssCodeSplit: false },
  }
})
