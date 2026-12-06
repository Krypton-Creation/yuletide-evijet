import { fee, hero, who } from './config'
import Countdown from './components/Countdown'
import RegistrationForm from './components/RegistrationForm'
import Footer from './components/Footer'

export default function App() {
  return (
    <>
      <main>
        <section id="register" aria-labelledby="hero-heading">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 pt-8 pb-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:items-start lg:gap-12 lg:pt-16 lg:pb-16">
            <div>
              <p className="text-base font-semibold text-accent">{hero.eyebrow}</p>
              <h1
                id="hero-heading"
                className="font-display mt-2 text-5xl leading-[1.05] font-bold sm:text-6xl lg:text-7xl"
              >
                {hero.headlineStart} <span className="text-accent">{hero.headlineAccent}</span>
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-700">{hero.intro}</p>

              <dl className="mt-6 grid max-w-xl gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-ink/20 bg-white p-4">
                  <dt className="text-sm text-slate-600">{hero.startsLabel}</dt>
                  <dd className="font-bold">{hero.startsValue}</dd>
                </div>
                <div className="rounded-lg border-2 border-accent bg-white p-4">
                  <dt className="text-sm text-slate-600">{hero.feeLabel}</dt>
                  <dd className="font-bold">{hero.feeValue}</dd>
                </div>
              </dl>

              <Countdown />
              <p className="mt-4 text-sm font-semibold text-accent">{hero.limited}</p>
            </div>
            <RegistrationForm />
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-4 py-12 sm:py-16" aria-labelledby="who-heading">
          <h2 id="who-heading" className="font-display text-3xl font-bold sm:text-4xl">
            {who.heading}
          </h2>
          <p className="mt-3 max-w-2xl text-lg leading-relaxed text-slate-700">{who.intro}</p>
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <ul className="space-y-3 border-l-4 border-ink pl-4">
              {who.lines.map((line) => (
                <li key={line} className="text-lg leading-snug">
                  {line}
                </li>
              ))}
            </ul>
            <div className="rounded-xl border border-ink/20 bg-white p-5">
              <h3 className="font-bold">{who.notHeading}</h3>
              <ul className="mt-2 space-y-1 text-slate-700">
                {who.notLines.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="bg-ink text-white" aria-labelledby="fee-heading">
          <div className="mx-auto grid max-w-5xl gap-8 px-4 py-12 sm:py-16 md:grid-cols-2">
            <div>
              <h2 id="fee-heading" className="font-display text-3xl font-bold sm:text-4xl">
                {fee.heading}
              </h2>
              <p className="mt-3 text-lg leading-relaxed text-slate-200">{fee.body}</p>
              <a
                href="#register"
                className="mt-6 inline-flex min-h-12 items-center rounded-lg bg-accent px-6 font-bold text-white hover:bg-accent-dark focus:outline-none focus-visible:ring-4 focus-visible:ring-white/40"
              >
                {fee.cta}
              </a>
            </div>
            <div>
              <h3 className="font-bold">{fee.includedHeading}</h3>
              <ul className="mt-3 space-y-3">
                {fee.included.map((line) => (
                  <li key={line} className="border-l-4 border-accent pl-4 text-lg leading-snug">
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </>
  )
}
