import { WEBHOOK_URL } from './env'

export type SubmitResult = 'qualified' | 'not_qualified' | 'error'

const TIMEOUT_MS = 15000

function readQualified(data: unknown): boolean | null {
  const body = Array.isArray(data) ? data[0] : data
  if (!body || typeof body !== 'object') return null
  const value = (body as Record<string, unknown>).qualified
  if (value === true || value === 'true') return true
  if (value === false || value === 'false') return false
  return null
}

// Posts the registration and waits for n8n to answer with { "qualified": true | false }.
// Anything else (timeout, network error, non 2xx, unreadable body) is treated as an error
// so the page can offer a retry.
export async function submitRegistration(payload: Record<string, unknown>): Promise<SubmitResult> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })
    if (!res.ok) return 'error'
    const data: unknown = await res.json().catch(() => null)
    const qualified = readQualified(data)
    if (qualified === null) return 'error'
    return qualified ? 'qualified' : 'not_qualified'
  } catch {
    return 'error'
  } finally {
    window.clearTimeout(timer)
  }
}
