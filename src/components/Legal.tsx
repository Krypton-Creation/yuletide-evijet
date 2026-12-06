import { legal } from '../config'
import Footer from './Footer'

type Props = { page: 'privacy' | 'terms' }

// Rendered to static HTML at build time. Ships no JavaScript.
export default function Legal({ page }: Props) {
  const doc = legal[page]
  return (
    <>
      <main className="mx-auto max-w-3xl px-4 py-10">
        <a href="/" className="text-sm font-semibold text-ink underline underline-offset-2">
          {legal.backLink}
        </a>
        <h1 className="mt-4 text-3xl font-extrabold">{doc.title}</h1>
        <p className="mt-2 text-sm text-slate-600">
          {legal.effectiveLabel} {doc.effectiveDate}
        </p>
        {doc.sections.map((s) => (
          <section key={s.body} className="mt-6">
            {s.heading && <h2 className="mb-2 text-xl font-bold">{s.heading}</h2>}
            <p className="leading-relaxed text-slate-700">
              {s.body}
              {s.email && (
                <>
                  {' '}
                  <a href={`mailto:${s.email}`} className="font-semibold text-ink underline underline-offset-2">
                    {s.email}
                  </a>
                  .
                </>
              )}
            </p>
          </section>
        ))}
      </main>
      <Footer />
    </>
  )
}
