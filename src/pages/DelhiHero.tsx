import type { CSSProperties, ReactNode } from 'react'
import { Button } from '../components/ui/Bits'
import { gsap, isFinePointer } from '../lib/motion'
import { whenRevealed } from '../lib/transition'
import { DELHI } from '../data/site'

/**
 * Hackers Occupied Delhi: the city name stands on five strips cut from one photograph of the
 * Red Fort's Lahori Gate. Each letter rests on its own strip; the strips are staggered like
 * slats, so the fort reads as one picture seen through gaps. Inspired by a Delhi travel poster.
 */
const PHOTO = '/images/delhi/red-fort-lahori-gate.webp'
const CREDIT_URL = 'https://commons.wikimedia.org/wiki/File:Lahori_Gate_-_Red_Fort_-_Delhi_2014-05-13_3151-3160_Compress.JPG'

/** One column per letter: where its strip starts (t) and stops short of the bottom (b), in % of the stage. */
const COLS = [
  { ch: 'D', t: 13, b: 8 },
  { ch: 'E', t: 21, b: 0 },
  { ch: 'L', t: 5, b: 4 },
  { ch: 'H', t: 18, b: 1 },
  { ch: 'I', t: 10, b: 9 },
]

export function DelhiHero({ children }: { children?: ReactNode }) {
  return (
    <section className="dh" data-theme="night" aria-labelledby="dh-title">
      <div className="dh__grain" aria-hidden="true" />
      <div className="wrap dh__inner">
        <div className="dh__top">
          <p className="dh__when">
            <span>Mid-January</span>
            <span>2027</span>
            <span className="dh__tbc mono">{DELHI.datesConfirmed ? DELHI.where : 'Dates announced soon'}</span>
          </p>
          <h1 id="dh-title" className="dh__title">
            <span>Hackers</span>
            <span>Occupied</span>
            <em>Delhi ’27</em>
          </h1>
        </div>
        <div className="dh__dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <div className="dh__stage" aria-hidden="true">
          {COLS.map((c, i) => (
            <div key={c.ch} className="dh__col" style={{ '--i': i, '--t': c.t, '--b': c.b } as CSSProperties}>
              <div className="dh__strip">
                <img className="dh__img" src={PHOTO} alt="" width={1600} height={1045} decoding="async" fetchPriority={i === 2 ? 'high' : undefined} />
              </div>
              <span className="dh__ch">{c.ch}</span>
            </div>
          ))}
        </div>
        <div className="dh__foot">
          <p className="dh__cap">
            Genesis’s own hackathon series comes to <em>Delhi NCR</em>. {DELHI.teams} teams build across {DELHI.tracks.slice(0, -1).join(', ')} and{' '}
            {DELHI.tracks[DELHI.tracks.length - 1]}. Sponsor slots are open now; student registration has not opened yet, so register interest to hear first.
          </p>
          <div className="actions dh__actions">
            <Button to="/partner?event=hackers-occupied-delhi" variant="accent">
              Sponsor Delhi 2027
            </Button>
            <Button href="#register" variant="ghost" arrow="down">
              Register interest
            </Button>
          </div>
          {children}
          <p className="dh__credit mono">
            Lahori Gate, Red Fort · Photo:{' '}
            <a href={CREDIT_URL} target="_blank" rel="noopener noreferrer">
              Biswarup Ganguly
            </a>
            ,{' '}
            <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener noreferrer">
              CC BY 3.0
            </a>
            , cropped
          </p>
        </div>
      </div>
    </section>
  )
}

/** Motion for the Delhi hero: strips rise, letters land, then scroll and pointer give each strip depth. */
export function delhiHeroFx(root: HTMLElement, reduced: boolean) {
  const sec = root.querySelector<HTMLElement>('.dh')
  if (!sec || reduced) return
  const cols = Array.from(sec.querySelectorAll<HTMLElement>('.dh__col'))
  const strips = cols.map((c) => c.querySelector<HTMLElement>('.dh__strip')!)
  const imgs = cols.map((c) => c.querySelector<HTMLElement>('.dh__img')!)
  const chars = cols.map((c) => c.querySelector<HTMLElement>('.dh__ch')!)
  const order = [2, 1, 3, 0, 4] // from the centre out

  gsap.set(strips, { clipPath: 'inset(100% 0% 0% 0%)' })
  gsap.set(imgs, { scale: 1.25 })
  gsap.set(chars, { yPercent: -140, autoAlpha: 0, rotation: (i) => [-8, 6, -4, 7, -6][i] })
  gsap.set(sec.querySelectorAll('.dh__top > *, .dh__dots i, .dh__foot > *'), { autoAlpha: 0, y: 24 })

  const intro = gsap.timeline({ paused: true, defaults: { ease: 'expo.out' } })
  intro
    .to(order.map((i) => strips[i]), { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, stagger: 0.09 }, 0)
    .to(order.map((i) => imgs[i]), { scale: 1.06, duration: 2.2, stagger: 0.09, ease: 'power3.out' }, 0)
    .to(order.map((i) => chars[i]), { yPercent: 0, autoAlpha: 1, rotation: 0, duration: 1.1, stagger: 0.08, ease: 'back.out(1.5)' }, 0.55)
    .to(sec.querySelectorAll('.dh__top > *'), { autoAlpha: 1, y: 0, duration: 1, stagger: 0.08 }, 0.3)
    .to(sec.querySelectorAll('.dh__dots i'), { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.06, ease: 'back.out(3)' }, 0.8)
    .to(sec.querySelectorAll('.dh__foot > *'), { autoAlpha: 1, y: 0, duration: 1, stagger: 0.08 }, 1)
  whenRevealed().then(() => intro.play())

  // Scroll: every strip sits at its own depth, and the fort pans inside it.
  const depth = [0.55, 1, 0.35, 0.85, 0.65]
  cols.forEach((col, i) => {
    gsap.to(col, { yPercent: -18 * depth[i], ease: 'none', scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom top', scrub: true } })
    gsap.fromTo(imgs[i], { yPercent: -4 }, { yPercent: 6, ease: 'none', immediateRender: false, scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom top', scrub: true } })
  })

  if (!isFinePointer()) return
  const qx = cols.map((c) => gsap.quickTo(c, 'x', { duration: 0.9, ease: 'power3.out' }))
  const qc = chars.map((c) => gsap.quickTo(c, 'x', { duration: 1.1, ease: 'power3.out' }))
  const move = (e: PointerEvent) => {
    const k = e.clientX / window.innerWidth - 0.5
    qx.forEach((q, i) => q(k * 26 * depth[i]))
    qc.forEach((q, i) => q(k * 40 * depth[i]))
  }
  sec.addEventListener('pointermove', move)
  return () => sec.removeEventListener('pointermove', move)
}
