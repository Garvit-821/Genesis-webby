import type { CSSProperties } from 'react'

/**
 * The strip under the hero: twelve of the biggest names that have backed a Genesis weekend,
 * as one quiet line of logos on ink. Logos are white silhouettes in public/sponsors/ (sources
 * and licences in public/sponsors/SOURCES.md), drawn through a CSS mask so they take the page's
 * paper colour and turn vermilion on hover.
 */
type Logo = { name: string; slug: string; ar: number; scale?: number }

// ar: width / height of the trimmed file. scale: optical correction on top of the size rule.
const LOGOS: Logo[] = [
  { name: 'Google', slug: 'google', ar: 3.025 },
  { name: 'Microsoft Azure', slug: 'microsoft-azure', ar: 4.391 },
  { name: 'Amazon', slug: 'amazon', ar: 3.306 },
  { name: 'GitHub', slug: 'github', ar: 4.969 },
  { name: 'YouTube', slug: 'youtube', ar: 1.08 },
  { name: 'Red Bull', slug: 'redbull', ar: 4.213, scale: 0.92 },
  { name: 'Physics Wallah', slug: 'physics-wallah', ar: 0.993 },
  { name: 'Salesforce', slug: 'salesforce', ar: 1.431, scale: 1.08 },
  { name: 'Accenture', slug: 'accenture', ar: 3.788 },
  { name: 'Tata Consultancy Services', slug: 'tcs', ar: 1.587, scale: 0.84 },
  { name: 'Paytm', slug: 'paytm', ar: 3.119, scale: 0.92 },
  { name: 'GeeksforGeeks', slug: 'geeksforgeeks', ar: 1.807 },
]

/** Wide wordmarks get shorter and square marks taller, so every logo carries similar weight. */
const height = (l: Logo) => (l.ar ** -0.35 * (l.scale ?? 1)).toFixed(3)

function LogoRow({ copy }: { copy?: boolean }) {
  return (
    <ul className="spons__set" aria-hidden={copy || undefined}>
      {LOGOS.map((l) => (
        <li key={l.slug} className="spons__item">
          <span
            className="spons__logo"
            role={copy ? undefined : 'img'}
            aria-label={copy ? undefined : l.name}
            style={{ '--src': `url(/sponsors/${l.slug}.webp)`, '--ar': l.ar, '--h': height(l) } as CSSProperties}
          />
        </li>
      ))}
    </ul>
  )
}

export function Sponsors() {
  return (
    <section className="spons theme-ink" data-theme="ink" aria-labelledby="spons-title">
      <div className="spons__head wrap">
        <h2 id="spons-title" className="spons__title mono">
          In the room with
        </h2>
        <p className="spons__note mono">Brands and partners at Genesis weekends, 2024–26</p>
      </div>
      <div className="spons__window">
        <div className="spons__track">
          <LogoRow />
          <LogoRow copy />
        </div>
      </div>
    </section>
  )
}
