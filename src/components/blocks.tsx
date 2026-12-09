import { Link } from 'react-router-dom'
import { EVENTS, EVENT_CITIES, EVENT_TOTALS, HEADLINE, LINEUP, LINEUP_TOTAL, PARTNER_PACKAGES, PARTNER_STEPS, PROOF_EVENTS, PROSPECTUS_URL, SPONSOR_OUTCOMES, SPONSOR_QUOTES } from '../data/site'
import { gsap } from '../lib/motion'
import { Tag } from './ui/Bits'

const CARD_THEMES = [
  { bg: 'var(--ink)', fg: 'var(--paper)' },
  { bg: 'var(--vermilion-deep)', fg: 'var(--paper)' },
  { bg: 'var(--vermilion)', fg: 'var(--ink)' },
]

/** Reach, Talent, Adoption as cards that stack: each one sticks, and shrinks as the next covers it. */
export function OutcomeStack() {
  return (
    <div className="stack">
      {SPONSOR_OUTCOMES.map((o, i) => (
        <article key={o.key} className="stack__card" style={{ '--i': i, '--card-bg': CARD_THEMES[i].bg, '--card-fg': CARD_THEMES[i].fg } as React.CSSProperties}>
          <span className="stack__n mono">0{i + 1} / 03</span>
          <h3 className="stack__title display">{o.title}</h3>
          <p className="stack__line">{o.line}</p>
          <ul className="stack__formats">
            {o.formats.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  )
}

/** Call inside a useFx setup. Works for any .stack__card list on the page. */
export function stackFx(root: HTMLElement, reduced: boolean) {
  if (reduced) return
  const cards = Array.from(root.querySelectorAll<HTMLElement>('.stack__card'))
  cards.forEach((card, i) => {
    const next = cards[i + 1]
    if (!next || next.parentElement !== card.parentElement) return
    gsap.to(card, { scale: 0.9, filter: 'brightness(0.6)', ease: 'none', scrollTrigger: { trigger: next, start: 'top bottom', end: 'top 15%', scrub: true } })
  })
}

export function Steps() {
  return (
    <ol className="steps">
      <span className="steps__line" data-fx="rule" aria-hidden="true" />
      {PARTNER_STEPS.map((s) => (
        <li key={s.n} className="step" data-fx="fade" data-delay={String((Number(s.n) - 1) * 0.12)}>
          <span className="step__dot" aria-hidden="true" />
          <span className="step__n display">{s.n}</span>
          <h3 className="step__title">{s.title}</h3>
          <p className="step__line">{s.line}</p>
        </li>
      ))}
    </ol>
  )
}

export function ProofRows() {
  return (
    <div className="rows" data-fx="stagger">
      {PROOF_EVENTS.map((p, i) => (
        <div key={p.name} className="row row--hover">
          <span className="row__n mono">0{i + 1}</span>
          <h3 className="row__title">{p.name}</h3>
          <p className="row__meta">
            {p.venue}
            <br />
            <span className="faint">{p.fact}</span>
          </p>
          <span className="row__tag">
            <Tag tone={p.role === 'Organised' ? 'accent' : 'line'}>{p.role === 'Organised' ? 'Organised by Genesis' : p.role}</Tag>
          </span>
        </div>
      ))}
    </div>
  )
}

/** Example packages. Prices show only when PARTNER_PACKAGES carries an approved `from` figure. */
export function Packages() {
  const priced = PARTNER_PACKAGES.some((p) => p.from)
  return (
    <>
      <div className="pkgs" data-fx="stagger">
        {PARTNER_PACKAGES.map((p, i) => (
          <article key={p.id} className="pkg">
            <span className="mono faint">0{i + 1} · Example package</span>
            <h3 className="pkg__name display">{p.name}</h3>
            <p className="pkg__fit">{p.fit}</p>
            <ul className="pkg__list">
              {p.deliverables.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
            {p.from && <p className="pkg__from mono">From {p.from}</p>}
          </article>
        ))}
      </div>
      <p className="pkgs__note mono">
        {priced ? 'Final pricing confirmed on a 30-minute call.' : 'Pricing shared on request.'} Every package is sized to the event and your goal on the first call.
        {PROSPECTUS_URL && (
          <>
            {' '}
            <a className="ul" href={PROSPECTUS_URL} download>
              Download the Delhi 2027 prospectus (PDF)
            </a>
          </>
        )}
      </p>
    </>
  )
}

/** Top in-person cities by number of archive events. */
const topCities = (n: number) => {
  const tally = new Map<string, number>()
  EVENTS.forEach((e) => e.city && e.city !== 'Online' && tally.set(e.city, (tally.get(e.city) ?? 0) + 1))
  return [...tally].sort((a, b) => b[1] - a[1]).slice(0, n)
}
const CAMPUSES = LINEUP.find((t) => t.id === 'campuses')?.names ?? []

/** Who a sponsor reaches, built only from figures already published on the site. */
export function Audience() {
  const cities = topCities(6)
  const campuses = CAMPUSES.slice(0, 12)
  return (
    <div className="aud" data-fx="stagger">
      <div className="aud__cell aud__cell--figs">
        <p className="mono faint">Builders</p>
        <dl className="aud__figs">
          <div><dt className="mono">Participants</dt><dd className="display">{HEADLINE.participantsLabel}</dd></div>
          <div><dt className="mono">Registrations</dt><dd className="display">{HEADLINE.registrationsLabel}</dd></div>
          <div><dt className="mono">Women among builders</dt><dd className="display">{HEADLINE.womenShareLabel}</dd></div>
        </dl>
        <p className="aud__note mono faint">Across Genesis and partner events, to Nov 2026.</p>
      </div>
      <div className="aud__cell">
        <p className="mono faint">Top cities by events</p>
        <ol className="aud__list">
          {cities.map(([c, n]) => (
            <li key={c}><span>{c}</span><span className="mono">{n}</span></li>
          ))}
        </ol>
        <p className="aud__note mono faint">
          {EVENT_TOTALS.events} events in {EVENT_CITIES.length} cities. <Link className="ul" to="/events">See the archive</Link>
        </p>
      </div>
      <div className="aud__cell">
        <p className="mono faint">Campuses we have worked with</p>
        <p className="aud__campuses">{campuses.join(' · ')}</p>
        {CAMPUSES.length > campuses.length && <p className="aud__note mono faint">and {CAMPUSES.length - campuses.length} more</p>}
      </div>
    </div>
  )
}

/** Past partners as plain text. Logos stay off until each brand approves its mark. */
export function PartnerNames() {
  const names = LINEUP.find((t) => t.id === 'headliners')?.names ?? []
  return (
    <div className="pnames">
      <p className="mono faint">Brands and communities that have worked with Genesis</p>
      <ul className="pnames__list" data-fx="stagger">
        {names.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
      <Link to="/#lineup-title" className="mono ul">
        See all {LINEUP_TOTAL} names in the lineup →
      </Link>
    </div>
  )
}

/** Renders nothing until SPONSOR_QUOTES in data/site.ts has approved entries. */
export function SponsorQuotes() {
  if (!SPONSOR_QUOTES.length) return null
  return (
    <div className="quotes" data-fx="stagger">
      {SPONSOR_QUOTES.map((q) => (
        <figure key={q.name + q.company} className="quote">
          {q.outcome && <p className="quote__outcome display">{q.outcome}</p>}
          <blockquote className="quote__text">{q.quote}</blockquote>
          <figcaption className="mono">
            {q.name} · {q.role}, {q.company}
          </figcaption>
        </figure>
      ))}
    </div>
  )
}
