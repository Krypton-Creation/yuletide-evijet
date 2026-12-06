import { useEffect, useState } from 'react'
import { event, hero } from '../config'

const START = new Date(event.startsAt).getTime()

// The page is prerendered, so the server and the first client render show dashes.
// The real numbers appear after mount, which avoids a hydration mismatch.
export default function Countdown() {
  const [now, setNow] = useState<number | null>(null)
  useEffect(() => {
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const diff = now === null ? null : Math.max(0, START - now)
  const u = hero.countdownUnits
  const parts: [string, number | null][] = [
    [u.days, diff === null ? null : Math.floor(diff / 86400000)],
    [u.hours, diff === null ? null : Math.floor((diff / 3600000) % 24)],
    [u.minutes, diff === null ? null : Math.floor((diff / 60000) % 60)],
    [u.seconds, diff === null ? null : Math.floor((diff / 1000) % 60)],
  ]
  return (
    <div className="mt-6 flex gap-3" role="timer" aria-label={hero.countdownLabel}>
      {parts.map(([label, value]) => (
        <div key={label} className="min-w-16 rounded-lg border border-ink/20 bg-white px-3 py-2 text-center">
          <div className="font-display text-2xl font-bold tabular-nums text-ink">
            {value === null ? '--' : String(value).padStart(2, '0')}
          </div>
          <div className="text-xs text-slate-600">{label}</div>
        </div>
      ))}
    </div>
  )
}
