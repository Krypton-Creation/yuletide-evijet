import { event, footer } from '../config'

export default function Footer() {
  return (
    <footer className="bg-ink text-slate-300">
      <div className="mx-auto max-w-5xl px-4 py-8 text-sm leading-relaxed">
        <p className="font-semibold text-white">{event.name}</p>
        <p className="mt-2">{footer.risk}</p>
        <p className="mt-2">{footer.socials.map((s) => `${s.label}: ${s.value}`).join('  |  ')}</p>
        <p className="mt-4 flex gap-5">
          <a className="underline underline-offset-2 hover:text-white" href="/privacy">
            {footer.privacy}
          </a>
          <a className="underline underline-offset-2 hover:text-white" href="/terms">
            {footer.terms}
          </a>
        </p>
      </div>
    </footer>
  )
}
