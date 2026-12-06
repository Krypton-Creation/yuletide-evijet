import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { EXCLUSIVE_OPTION, SOURCE_TAG, event, form, questions, type Question } from '../config'
import { WHATSAPP_URL } from '../lib/env'
import { normaliseNgPhone } from '../lib/phone'
import { trackLead } from '../lib/pixel'
import { submitRegistration } from '../lib/submit'

type Status = 'idle' | 'submitting' | 'error' | 'qualified' | 'not_qualified'
type Answers = Record<string, string | string[]>
type Errors = Record<string, string>
type Direction = 'fwd' | 'back' | null

// A person cannot fill every screen faster than this. Faster submits are treated as bots.
const MIN_FILL_MS = 5000
// Honeypot name chosen so browser autofill has nothing to match it against.
const HONEYPOT_NAME = 'qx_ref_zeta'
const REDIRECT_DELAY_MS = 500
// Pause after a single choice tap so the person sees the selection land.
const AUTO_ADVANCE_MS = 250
// Screen 0 is "Your details", screens 1 to 6 are the questions.
const TOTAL_SCREENS = questions.length + 1
const LAST_SCREEN = questions.length
// History state key, so the browser back button moves one screen at a time.
const HISTORY_KEY = 'wtScreen'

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

function historyScreen(state: unknown): number {
  const value = state && typeof state === 'object' ? (state as Record<string, unknown>)[HISTORY_KEY] : undefined
  return typeof value === 'number' ? value : 0
}

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

const inputClass =
  'mt-1 block w-full min-h-12 rounded-lg border border-slate-300 bg-white px-3 text-base text-ink placeholder:text-slate-400 focus:border-ink focus:outline-none focus:ring-2 focus:ring-accent'

const primaryButton =
  'flex min-h-12 w-full items-center justify-center rounded-lg bg-accent px-6 text-base font-bold text-white hover:bg-accent-dark focus:outline-none focus-visible:ring-4 focus-visible:ring-ink/30 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-600'

export default function RegistrationForm() {
  const [screen, setScreen] = useState(0)
  const [direction, setDirection] = useState<Direction>(null)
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
  const screenHeadingRef = useRef<HTMLHeadingElement>(null)
  const advanceTimer = useRef<number | undefined>(undefined)
  // Furthest screen the person has legitimately reached. Browser forward cannot jump past it.
  const furthest = useRef(0)
  const statusRef = useRef<Status>('idle')
  statusRef.current = status
  const screenRef = useRef(0)
  screenRef.current = screen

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
    // A reload can leave a screen number in history. Start clean on screen 0.
    if (historyScreen(window.history.state) !== 0) window.history.replaceState(null, '')
  }, [])

  // Browser back and forward move one screen at a time.
  useEffect(() => {
    function onPop(e: PopStateEvent) {
      window.clearTimeout(advanceTimer.current)
      const target = historyScreen(e.state)
      const current = statusRef.current
      if (current === 'submitting') {
        // Hold the person on the last screen until the webhook answers (15 seconds at most).
        window.history.pushState({ [HISTORY_KEY]: LAST_SCREEN }, '')
        return
      }
      if (current === 'qualified' || current === 'not_qualified') {
        // Finished. Skip the remaining question entries and the landing entry,
        // so a single back press leaves the page instead of replaying the questions.
        if (target > 0) window.history.go(-(target + 1))
        return
      }
      const next = Math.min(target, furthest.current)
      setDirection(next < screenRef.current ? 'back' : 'fwd')
      setScreen(next)
      if (current === 'error') setStatus('idle')
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // After a screen change: focus the new heading for screen readers and keep the card in view.
  useEffect(() => {
    if (direction === null) return
    screenHeadingRef.current?.focus({ preventScroll: true })
    const card = cardRef.current
    if (!card) return
    const rect = card.getBoundingClientRect()
    if (rect.top < 0 || rect.bottom > window.innerHeight) {
      card.scrollIntoView({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
    }
  }, [screen, direction])

  useEffect(() => () => window.clearTimeout(advanceTimer.current), [])

  const goTo = useCallback((next: number) => {
    furthest.current = Math.max(furthest.current, next)
    setDirection('fwd')
    setScreen(next)
    window.history.pushState({ [HISTORY_KEY]: next }, '')
  }, [])

  function goBack() {
    if (status === 'submitting') return
    window.clearTimeout(advanceTimer.current)
    // Let popstate do the work so the on screen Back and the browser back stay in step.
    window.history.back()
  }

  // Keep the card height when it swaps to a result panel, so nothing below it jumps.
  function finish(next: 'qualified' | 'not_qualified') {
    if (cardRef.current) setLockedHeight(cardRef.current.offsetHeight)
    setStatus(next)
  }

  function validateDetails(): Errors {
    const e: Errors = {}
    if (fullName.trim().length < 2) e.fullName = form.errors.fullName
    if (!EMAIL_RE.test(email.trim())) e.email = form.errors.email
    if (!normaliseNgPhone(phone)) e.phone = form.errors.phone
    if (!consent) e.consent = form.errors.consent
    return e
  }

  function handleDetails(ev: FormEvent) {
    ev.preventDefault()
    const e = validateDetails()
    setErrors(e)
    const first = Object.keys(e)[0]
    if (first) {
      window.requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-field="${first}"]`)?.focus())
      return
    }
    goTo(1)
  }

  function chooseSingle(q: Question, value: string, screenIndex: number) {
    if (status === 'submitting') return
    const next = { ...answers, [q.key]: value }
    setAnswers(next)
    if (status === 'error') setStatus('idle')
    window.clearTimeout(advanceTimer.current)
    advanceTimer.current = window.setTimeout(() => {
      if (screenIndex === LAST_SCREEN) void submit(next)
      else goTo(screenIndex + 1)
    }, AUTO_ADVANCE_MS)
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
  }

  function isAnswered(q: Question, a: Answers): boolean {
    const v = a[q.key]
    if (q.type === 'text') return q.optional ? true : typeof v === 'string' && v.trim().length >= 3
    return q.multi ? Array.isArray(v) && v.length > 0 : typeof v === 'string' && v !== ''
  }

  async function submit(finalAnswers: Answers) {
    if (statusRef.current === 'submitting') return
    // Every question must be answered. Send the person to the first gap if not.
    const gap = questions.findIndex((q) => !isAnswered(q, finalAnswers))
    if (gap !== -1) {
      setDirection('back')
      setScreen(gap + 1)
      return
    }

    // Bot checks. Bots get the neutral thank you panel and nothing is sent.
    if (honeypot.trim() !== '' || Date.now() - startedAt.current < MIN_FILL_MS) {
      finish('not_qualified')
      return
    }

    // Skipped optional text questions are sent as an empty string, never left out.
    const sent: Answers = { ...finalAnswers }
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

  const cardClass =
    'relative scroll-mt-4 overflow-hidden rounded-2xl bg-white p-4 text-ink shadow-lg sm:p-7'

  if (status === 'qualified' || status === 'not_qualified') {
    return (
      <div ref={cardRef} className={cardClass} style={{ minHeight: lockedHeight }}>
        <div role="status" aria-live="polite">
          {status === 'qualified' ? (
            <>
              <h2 className="text-2xl font-extrabold">{form.qualified.heading}</h2>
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
  const question = screen > 0 ? questions[screen - 1] : null
  const progressLabel = question ? form.questionLabel(screen, questions.length) : form.step1.title
  const progress = ((screen + 1) / TOTAL_SCREENS) * 100
  const animClass = direction === 'fwd' ? 'screen-fwd' : direction === 'back' ? 'screen-back' : ''

  return (
    <div ref={cardRef} className={`${cardClass} min-h-[34rem] sm:min-h-[36rem]`} aria-busy={submitting}>
      <h2 className="font-display text-xl font-bold sm:text-2xl">{form.heading}</h2>

      <div className="mt-2">
        <div className="flex min-h-11 items-center justify-between gap-3">
          <p className="text-sm font-semibold text-slate-600" aria-live="polite">
            {progressLabel}
          </p>
          {screen > 0 && (
            <button
              type="button"
              onClick={goBack}
              disabled={submitting}
              className="-mr-2 min-h-11 rounded-lg px-3 text-sm font-semibold text-ink underline underline-offset-2 disabled:opacity-50"
            >
              {form.step2.back}
            </button>
          )}
        </div>
        <div
          className="h-1.5 overflow-hidden rounded-full bg-slate-200"
          role="progressbar"
          aria-label={progressLabel}
          aria-valuemin={1}
          aria-valuemax={TOTAL_SCREENS}
          aria-valuenow={screen + 1}
        >
          <div className="progress-fill h-full rounded-full bg-accent" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <div key={screen} className={`mt-4 ${animClass}`}>
        {screen === 0 ? (
          <form noValidate onSubmit={handleDetails} className="space-y-3 sm:space-y-4">
            <h3 ref={screenHeadingRef} tabIndex={-1} className="sr-only">
              {form.step1.title}
            </h3>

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
              {errors.fullName && <p id="fullName-error" className="mt-1 text-sm font-medium text-red-700">{errors.fullName}</p>}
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
              {errors.email && <p id="email-error" className="mt-1 text-sm font-medium text-red-700">{errors.email}</p>}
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
                <p id="phone-error" className="mt-1 text-sm font-medium text-red-700">{errors.phone}</p>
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
              {errors.consent && <p id="consent-error" className="mt-1 text-sm font-medium text-red-700">{errors.consent}</p>}
            </div>

            <button type="submit" className={primaryButton}>
              {form.step1.continue}
            </button>
          </form>
        ) : question ? (
          <div role="group" aria-labelledby={`${question.key}-label`}>
            <h3
              ref={screenHeadingRef}
              id={`${question.key}-label`}
              tabIndex={-1}
              className="text-lg leading-snug font-bold focus:outline-none"
            >
              {question.label}
            </h3>
            {question.multi && <p className="mt-1 text-sm text-slate-600">{form.step2.multiHint}</p>}
            {question.type === 'text' && question.optional && (
              <p className="mt-1 text-sm text-slate-600">{form.step2.optionalHint}</p>
            )}
            {question.note && (
              <p className="mt-3 rounded-lg border-l-4 border-accent bg-accent/5 px-3 py-2 text-sm leading-relaxed">{question.note}</p>
            )}

            {question.type === 'text' ? (
              <form
                noValidate
                className="mt-3"
                onSubmit={(ev) => {
                  ev.preventDefault()
                  if (isAnswered(question, answers)) goTo(screen + 1)
                }}
              >
                <input
                  data-field={question.key}
                  className={inputClass}
                  placeholder={question.placeholder}
                  maxLength={300}
                  value={typeof answers[question.key] === 'string' ? (answers[question.key] as string) : ''}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [question.key]: e.target.value }))}
                  aria-labelledby={`${question.key}-label`}
                />
                <button type="submit" className={`${primaryButton} mt-4`} disabled={!isAnswered(question, answers)}>
                  {form.step1.continue}
                </button>
              </form>
            ) : (
            <div className="mt-3 space-y-2">
              {question.multi
                ? question.options.map((o) => {
                    const value = answers[question.key]
                    const checked = Array.isArray(value) && value.includes(o.value)
                    return (
                      <label
                        key={o.value}
                        className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-[15px] leading-snug ${
                          checked ? 'border-ink bg-ink/5' : 'border-slate-300 bg-white'
                        }`}
                      >
                        <input
                          type="checkbox"
                          name={question.key}
                          value={o.value}
                          className="h-5 w-5 shrink-0 accent-ink"
                          checked={checked}
                          onChange={() => toggleMulti(question.key, o.value)}
                        />
                        <span>{o.label}</span>
                      </label>
                    )
                  })
                : question.options.map((o) => {
                    const selected = answers[question.key] === o.value
                    return (
                      <button
                        key={o.value}
                        type="button"
                        aria-pressed={selected}
                        disabled={submitting}
                        onClick={() => chooseSingle(question, o.value, screen)}
                        className={`flex min-h-11 w-full items-center gap-3 rounded-lg border px-3 py-2 text-left text-[15px] leading-snug focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                          selected ? 'border-ink bg-ink/5' : 'border-slate-300 bg-white'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                            selected ? 'border-ink' : 'border-slate-400'
                          }`}
                        >
                          {selected && <span className="h-2.5 w-2.5 rounded-full bg-ink" />}
                        </span>
                        <span>{o.label}</span>
                      </button>
                    )
                  })}
            </div>
            )}

            {question.multi && (
              <button
                type="button"
                className={`${primaryButton} mt-4`}
                disabled={!isAnswered(question, answers)}
                onClick={() => goTo(screen + 1)}
              >
                {form.step1.continue}
              </button>
            )}

            {screen === LAST_SCREEN && status === 'error' && (
              <div className="mt-4 space-y-3" role="alert">
                <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-800">{form.retry}</p>
                <button type="button" className={primaryButton} onClick={() => void submit(answers)}>
                  {form.step2.submit}
                </button>
              </div>
            )}
          </div>
        ) : null}
      </div>

      {submitting && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-white/90" role="status">
          <span aria-hidden="true" className="spinner h-8 w-8 rounded-full border-4 border-slate-200 border-t-ink" />
          <p className="font-semibold">{form.step2.submitting}</p>
        </div>
      )}
    </div>
  )
}
