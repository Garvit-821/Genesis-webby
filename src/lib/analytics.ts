import { track as vercelTrack } from '@vercel/analytics'

type Props = Record<string, string | number | boolean | null>

/**
 * Custom event for Vercel Web Analytics (cookieless, aggregated; page views are tracked
 * automatically by <Analytics /> in App). Use short, stable names, e.g.
 *   track('CTA click', { cta: 'Sponsor Delhi', from: '/partner' })
 *   track('Form submit', { form: 'partner', ok: true })
 * Never pass personal data (names, emails, phone numbers, free text) as props.
 */
export function track(name: string, props?: Props) {
  try {
    vercelTrack(name, props)
  } catch {
    /* analytics must never break the page */
  }
}
