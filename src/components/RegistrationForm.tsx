import { useEffect, useRef, useState, type FormEvent } from 'react'
import { EXCLUSIVE_OPTION, SOURCE_TAG, event, form, questions, type Question } from '../config'
import { WHATSAPP_URL } from '../lib/env'
import { normaliseNgPhone } from '../lib/phone'
import { trackLead } from '../lib/pixel'
import { submitRegistration } from '../lib/submit'

type Status = 'idle' | 'submitting' | 'error' | 'qualified' | 'not_qualified'
type Answers = Record<string, string | string[]>
type Errors = Record<string, string>

// Bots submit in milliseconds. Real people with autofill still need a few seconds.
const MIN_FILL_MS = 2500
// Honeypot name chosen so browser autofill has nothing to match it against.
const HONEYPOT_NAME = 'qx_ref_zeta'
const REDIRECT_DELAY_MS = 500

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function makeId(): string {
  try {
    return crypto.randomUUID()
  } catch {
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
  }
}

function readCookie(name: string): string | undefined {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`))
  return match ? decodeURIComponent(match[1]) : undefined
}

function trackingParams(): Record<string, string> {
  const out: Record<string, string> = {}
  const params = new URLSearchParams(window.location.search)
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid']) {
    const value = params.get(key)
    if (value) out[key] = value
  }
  return out
}

const inputClass =
  'mt-1 block w-full min-h-12 rounded-lg border border-slate-300 bg-white px-3 text-base text-ink placeholder:text-slate-400 focus:border-ink focus:outline-none focus:ring-2 focus:ring-accent'

const primaryButton =
  'flex min-h-12 w-full items-center justify-center rounded-lg bg-accent px-6 text-base font-bold text-white hover:bg-accent-dark focus:outline-none focus-visible:ring-4 focus-visible:ring-ink/30 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-600'

const errorClass = 'mt-1 text-sm font-medium text-red-700'

function isAnswered(q: Question, a: Answers): boolean {
  const v = a[q.key]
  if (q.type === 'text') return q.optional ? true : typeof v === 'string' && v.trim().length >= 3
  return q.multi ? Array.isArray(v) && v.length > 0 : typeof v === 'string' && v !== ''
}

export default function RegistrationForm() {
  const [status, setStatus] = useState<Status>('idle')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [consent, setConsent] = useState(false)
  const [answers, setAnswers] = useState<Answers>({})
  const [errors, setErrors] = useState<Errors>({})
  const [honeypot, setHoneypot] = useState('')
  const [lockedHeight, setLockedHeight] = useState<number | undefined>()

  const startedAt = useRef(0)
  const submissionId = useRef('')
  const cardRef = useRef<HTMLDivElement>(null)
  const statusRef = useRef<Status>('idle')
  statusRef.current = status

  const nameRef = useRef<HTMLInputElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const phoneRef = useRef<HTMLInputElement>(null)
  const consentRef = useRef<HTMLInputElement>(null)
  const honeypotRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    startedAt.current = Date.now()
    submissionId.current = makeId()
    // On a slow connection people can start typing into the prerendered form before
    // JavaScript arrives. Pick up whatever is already in the fields so it is not lost.
    if (nameRef.current?.value) setFullName(nameRef.current.value)
    if (emailRef.current?.value) setEmail(emailRef.current.value)
    if (phoneRef.current?.value) setPhone(phoneRef.current.value)
    if (consentRef.current?.checked) setConsent(true)
    if (honeypotRef.current?.value) setHoneypot(honeypotRef.current.value)
  }, [])

  function setSingle(key: string, value: string) {
    setAnswers((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => ({ ...prev, [`q_${key}`]: '' }))
  }

  function toggleMulti(key: string, value: string) {
    setAnswers((prev) => {
      const current = Array.isArray(prev[key]) ? (prev[key] as string[]) : []
      let next: string[]
      if (current.includes(value)) next = current.filter((v) => v !== value)
      else if (value === EXCLUSIVE_OPTION) next = [value]
      else next = [...current.filter((v) => v !== EXCLUSIVE_OPTION), value]
      return { ...prev, [key]: next }
    })
    setErrors((prev) => ({ ...prev, [`q_${key}`]: '' }))
  }

  function validate(): Errors {
    const e: Errors = {}
    if (fullName.trim().length < 2) e.fullName = form.errors.fullName
    if (!EMAIL_RE.test(email.trim())) e.email = form.errors.email
    if (!normaliseNgPhone(phone)) e.phone = form.errors.phone
    for (const q of questions) if (!isAnswered(q, answers)) e[`q_${q.key}`] = form.errors.choice
    if (!consent) e.consent = form.errors.consent
    return e
  }

  // Keep the card height when it swaps to a result panel, so nothing below it jumps.
  function finish(next: 'qualified' | 'not_qualified') {
    if (cardRef.current) setLockedHeight(cardRef.current.offsetHeight)
    setStatus(next)
  }

  async function handleSubmit(ev: FormEvent) {
    ev.preventDefault()
    if (statusRef.current === 'submitting') return

    const e = validate()
    setErrors(e)
    const first = Object.keys(e).find((k) => e[k])
    if (first) {
      window.requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-field="${first}"]`)?.focus())
      return
    }

    // Bot checks. Bots get the neutral thank you panel and nothing is sent.
    if (honeypot.trim() !== '' || Date.now() - startedAt.current < MIN_FILL_MS) {
      finish('not_qualified')
      return
    }

    // Skipped optional text questions are sent as an empty string, never left out.
    const sent: Answers = { ...answers }
    for (const q of questions) if (q.type === 'text' && typeof sent[q.key] !== 'string') sent[q.key] = ''

    const answersText = questions.map((q) => {
      const a = sent[q.key]
      if (q.type === 'text') return { question: q.label, answer: String(a ?? '').trim() }
      const values = Array.isArray(a) ? a : [a]
      return {
        question: q.label,
        answer: q.options.filter((o) => values.includes(o.value)).map((o) => o.label).join(', '),
      }
    })

    const payload = {
      source: SOURCE_TAG,
      submission_id: submissionId.current,
      submitted_at: new Date().toISOString(),
      event: { name: event.name, date: event.dateIso, venue: event.venue },
      full_name: fullName.trim().replace(/\s+/g, ' '),
      email: email.trim().toLowerCase(),
      phone: normaliseNgPhone(phone),
      consent: true,
      answers: sent,
      answers_text: answersText,
      page_url: window.location.href,
      referrer: document.referrer || undefined,
      tracking: trackingParams(),
      fbp: readCookie('_fbp'),
      fbc: readCookie('_fbc'),
    }

    statusRef.current = 'submitting'
    setStatus('submitting')
    const result = await submitRegistration(payload)

    if (result === 'qualified') {
      trackLead(submissionId.current, event.name)
      finish('qualified')
      window.setTimeout(() => window.location.assign(WHATSAPP_URL), REDIRECT_DELAY_MS)
    } else if (result === 'not_qualified') {
      finish('not_qualified')
    } else {
      setStatus('error')
    }
  }

  const cardClass = 'relative scroll-mt-4 overflow-hidden rounded-2xl bg-white p-4 text-ink shadow-lg sm:p-7'

  if (status === 'qualified' || status === 'not_qualified') {
    return (
      <div ref={cardRef} className={cardClass} style={{ minHeight: lockedHeight }}>
        <div role="status" aria-live="polite">
          {status === 'qualified' ? (
            <>
              <h2 className="font-display text-2xl font-bold">{form.qualified.heading}</h2>
              <p className="mt-3 leading-relaxed text-slate-700">{form.qualified.body}</p>
              <a
                href={WHATSAPP_URL}
                className="mt-5 inline-flex min-h-12 items-center rounded-lg bg-ink px-6 font-bold text-white"
              >
                {form.qualified.link}
              </a>
            </>
          ) : (
            <p className="text-lg leading-relaxed">{form.notQualified}</p>
          )}
        </div>
      </div>
    )
  }

  const submitting = status === 'submitting'

  return (
    <div ref={cardRef} id="hero-form" className={cardClass} aria-busy={submitting}>
      <h2 className="font-display text-xl font-bold sm:text-2xl">{form.heading}</h2>

      <form noValidate onSubmit={handleSubmit} className="mt-4 space-y-4">
        <div>
          <label htmlFor="fullName" className="block font-semibold">
            {form.step1.fullName.label}
          </label>
          <input
            ref={nameRef}
            id="fullName"
            data-field="fullName"
            name="name"
            autoComplete="name"
            className={inputClass}
            placeholder={form.step1.fullName.placeholder}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            aria-invalid={!!errors.fullName}
            aria-describedby={errors.fullName ? 'fullName-error' : undefined}
          />
          {errors.fullName && <p id="fullName-error" className={errorClass}>{errors.fullName}</p>}
        </div>

        <div>
          <label htmlFor="email" className="block font-semibold">
            {form.step1.email.label}
          </label>
          <input
            ref={emailRef}
            id="email"
            data-field="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            className={inputClass}
            placeholder={form.step1.email.placeholder}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? 'email-error' : undefined}
          />
          {errors.email && <p id="email-error" className={errorClass}>{errors.email}</p>}
        </div>

        <div>
          <label htmlFor="phone" className="block font-semibold">
            {form.step1.phone.label}
          </label>
          <input
            ref={phoneRef}
            id="phone"
            data-field="phone"
            name="tel"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            className={inputClass}
            placeholder={form.step1.phone.placeholder}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            aria-invalid={!!errors.phone}
            aria-describedby={errors.phone ? 'phone-error' : 'phone-hint'}
          />
          {errors.phone ? (
            <p id="phone-error" className={errorClass}>{errors.phone}</p>
          ) : (
            <p id="phone-hint" className="mt-1 text-sm text-slate-500">{form.step1.phone.hint}</p>
          )}
        </div>

        <div className="hp-field" aria-hidden="true">
          <label htmlFor={HONEYPOT_NAME}>Leave this field empty</label>
          <input
            ref={honeypotRef}
            id={HONEYPOT_NAME}
            name={HONEYPOT_NAME}
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
          />
        </div>

        {questions.map((q) => {
          const err = errors[`q_${q.key}`]
          const value = answers[q.key]
          return (
            <fieldset key={q.key} className="space-y-2" aria-describedby={err ? `${q.key}-error` : undefined}>
              <legend className="font-semibold leading-snug">{q.label}</legend>
              {q.type === 'text' && q.optional && <p className="text-sm text-slate-600">{form.step2.optionalHint}</p>}
              {q.note && (
                <p className="rounded-lg border-l-4 border-accent bg-accent/5 px-3 py-2 text-sm leading-relaxed">{q.note}</p>
              )}

              {q.type === 'text' ? (
                <input
                  data-field={`q_${q.key}`}
                  className={inputClass}
                  placeholder={q.placeholder}
                  maxLength={300}
                  value={typeof value === 'string' ? value : ''}
                  onChange={(e) => setSingle(q.key, e.target.value)}
                  aria-label={q.label}
                />
              ) : (
                q.options.map((o, i) => {
                  const checked = q.multi ? Array.isArray(value) && value.includes(o.value) : value === o.value
                  return (
                    <label
                      key={o.value}
                      className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-[15px] leading-snug ${
                        checked ? 'border-ink bg-ink/5 font-semibold' : 'border-slate-300 bg-white'
                      }`}
                    >
                      <input
                        type={q.multi ? 'checkbox' : 'radio'}
                        name={q.key}
                        value={o.value}
                        data-field={i === 0 ? `q_${q.key}` : undefined}
                        className="h-5 w-5 shrink-0 accent-ink"
                        checked={checked}
                        onChange={() => (q.multi ? toggleMulti(q.key, o.value) : setSingle(q.key, o.value))}
                      />
                      <span>{o.label}</span>
                    </label>
                  )
                })
              )}
              {err && <p id={`${q.key}-error`} className={errorClass}>{err}</p>}
            </fieldset>
          )
        })}

        <div>
          <label className="flex items-start gap-3 leading-snug">
            <input
              type="checkbox"
              ref={consentRef}
              data-field="consent"
              className="mt-0.5 h-5 w-5 shrink-0 accent-ink"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              aria-invalid={!!errors.consent}
              aria-describedby={errors.consent ? 'consent-error' : undefined}
            />
            <span className="text-sm text-slate-700">
              {form.step1.consent}{' '}
              <a href="/privacy" target="_blank" rel="noopener" className="font-semibold underline">
                {form.step1.consentPrivacy}
              </a>{' '}
              {form.step1.consentAnd}{' '}
              <a href="/terms" target="_blank" rel="noopener" className="font-semibold underline">
                {form.step1.consentTerms}
              </a>
              .
            </span>
          </label>
          {errors.consent && <p id="consent-error" className={errorClass}>{errors.consent}</p>}
        </div>

        {status === 'error' && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-800" role="alert">
            {form.retry}
          </p>
        )}

        <button type="submit" className={primaryButton} disabled={submitting}>
          {form.step2.submit}
        </button>
      </form>

      {submitting && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-white/90" role="status">
          <span aria-hidden="true" className="spinner h-8 w-8 rounded-full border-4 border-slate-200 border-t-ink" />
          <p className="font-semibold">{form.step2.submitting}</p>
        </div>
      )}
    </div>
  )
}