import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { NAV } from '../../data/routes'
import { Roll } from '../ui/Button'
import { onCoverChange } from '../../lib/transition'
import { Menu } from './Menu'
import { LogoMark } from '../ui/Logo'

// 'violet' sections are vermilion with ink text now, so they take the light header.
const DARK = new Set(['ink', 'night'])
type Tone = 'light' | 'dark'
/** Fired by <Page> when a route's page enters the DOM, with its declared theme. */
export const PAGE_EVENT = 'gh:page'

function istClock() {
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata', hour12: false }).format(new Date())
}

const themeTone = (theme?: string | null): Tone => (theme && DARK.has(theme) ? 'dark' : 'light')

function luminance(rgb: string) {
  const m = rgb.match(/[\d.]+/g)
  if (!m || m.length < 3) return null
  const [r, g, b] = m.slice(0, 3).map((x) => {
    const c = Number(x) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/**
 * What sits under the bar: walks up from the topmost page element at the header's centre line.
 * An explicit data-header wins; otherwise the first opaque background decides, then the
 * nearest data-theme, then the page's own theme.
 */
function sampleUnderBar(y: number): { tone: Tone; bg: string } | null {
  const stack = document.elementsFromPoint(window.innerWidth / 2, y)
  const hit = stack.find((el) => !el.closest('.hdr, .curtain, .cursor, .menu, .pre, .clock, .skip-link'))
  if (!hit) return null
  for (let el: Element | null = hit; el && el !== document.documentElement; el = el.parentElement) {
    const h = el as HTMLElement
    const cs = getComputedStyle(h)
    const forced = h.dataset?.header
    if (forced === 'dark' || forced === 'light') return { tone: forced, bg: cs.getPropertyValue('--bg').trim() || cs.backgroundColor }
    const bg = cs.backgroundColor
    const alpha = bg.startsWith('rgba') ? Number(bg.match(/[\d.]+/g)?.[3] ?? 1) : bg === 'transparent' ? 0 : 1
    if (alpha >= 0.6) {
      const lum = luminance(bg)
      if (lum != null) return { tone: lum < 0.3 ? 'dark' : 'light', bg }
    }
    if (h.dataset?.theme) return { tone: themeTone(h.dataset.theme), bg: cs.getPropertyValue('--bg').trim() }
  }
  return null
}

/**
 * Reads the theme of whatever section sits under the header, so the bar is always legible.
 * The tone starts from the page's declared theme (set before paint on every route change),
 * then is refined from the element under the bar on scroll, resize and after the curtain
 * lifts. Hides on the way down, returns on the way up, and gets a frosted backing once the
 * page has scrolled past the bar.
 */
export function Header() {
  const [tone, setTone] = useState<Tone>(() => themeTone(document.querySelector<HTMLElement>('main[data-theme]')?.dataset.theme))
  const [backing, setBacking] = useState('')
  const [hidden, setHidden] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const [clock, setClock] = useState(istClock)
  const ref = useRef<HTMLElement>(null)
  const menuBtn = useRef<HTMLButtonElement>(null)
  const { pathname } = useLocation()

  useEffect(() => {
    const t = window.setInterval(() => setClock(istClock()), 15_000)
    return () => window.clearInterval(t)
  }, [])

  // Sampling: shared by scroll, resize, page mount and curtain reveal.
  const sample = useRef<() => void>(() => {})
  useLayoutEffect(() => {
    let lastY = window.scrollY
    sample.current = () => {
      const y = window.scrollY
      const dy = y - lastY
      if (Math.abs(dy) > 4) {
        setHidden(y > 160 && dy > 0)
        lastY = y
      }
      const h = ref.current?.offsetHeight || 72
      setScrolled(y > h)
      const hit = sampleUnderBar(Math.round(h / 2))
      if (hit) {
        setTone(hit.tone)
        setBacking(hit.bg)
      } else {
        const theme = document.querySelector<HTMLElement>('main[data-theme]')?.dataset.theme
        setTone(themeTone(theme))
        setBacking('')
      }
    }
    // First paint: the page's declared theme, then a real sample.
    sample.current()
    let raf = 0
    const queue = () => {
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0
          sample.current()
        })
    }
    const onPage = (e: Event) => {
      // Before paint: the declared theme of the page that just mounted.
      setTone(themeTone((e as CustomEvent<{ theme?: string }>).detail?.theme))
      setBacking('')
      setScrolled(false)
      setHidden(false)
      lastY = 0
      // After layout settles (pins, splits), sample what is really under the bar.
      requestAnimationFrame(() => requestAnimationFrame(() => sample.current()))
      window.setTimeout(() => sample.current(), 600)
    }
    const offCover = onCoverChange((covered) => {
      if (!covered) {
        queue()
        window.setTimeout(() => sample.current(), 400)
      }
    })
    // Lenis drives native scrolling, so window scroll events cover smooth scroll too.
    window.addEventListener('scroll', queue, { passive: true })
    window.addEventListener('resize', queue)
    window.addEventListener(PAGE_EVENT, onPage)
    return () => {
      offCover()
      window.removeEventListener('scroll', queue)
      window.removeEventListener('resize', queue)
      window.removeEventListener(PAGE_EVENT, onPage)
      cancelAnimationFrame(raf)
    }
  }, [])

  useEffect(() => setOpen(false), [pathname])

  return (
    <>
      <header
        ref={ref}
        className={`hdr hdr--${open ? 'dark' : tone} ${hidden && !open ? 'is-hidden' : ''} ${scrolled && !open ? 'is-scrolled' : ''}`}
        style={backing ? ({ '--hdr-bg': backing } as CSSProperties) : undefined}
      >
        <div className="hdr__bar wrap">
          <Link to="/" className="hdr__logo" aria-label="Genesis Hacks, home">
            <LogoMark className="hdr__mark" />
            <span className="hdr__word">
              <Roll>Genesis</Roll>
            </span>
          </Link>
          <nav className="hdr__nav" aria-label="Primary">
            {NAV.primary.map((l) => (
              <NavLink key={l.to} to={l.to} className={({ isActive }) => `hdr__link ${isActive ? 'is-active' : ''}`}>
                <Roll>{l.label}</Roll>
              </NavLink>
            ))}
          </nav>
          <div className="hdr__right">
            <span className="hdr__clock mono" aria-label={`India time ${clock}`}>
              <span className="hdr__pulse" aria-hidden="true" />
              IST {clock}
            </span>
            <Link to="/events/hackers-occupied-delhi" className="hdr__cta mono" data-magnetic>
              <Roll>Delhi ’27</Roll>
            </Link>
            <button ref={menuBtn} type="button" className="hdr__menu mono" aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen((v) => !v)} data-magnetic>
              <span className="hdr__burger" aria-hidden="true">
                <span />
                <span />
              </span>
              <Roll>{open ? 'Close' : 'Menu'}</Roll>
            </button>
          </div>
        </div>
      </header>
      <Menu open={open} onClose={() => setOpen(false)} trigger={menuBtn} />
    </>
  )
}
