import Lenis from 'lenis'
import { gsap, ScrollTrigger, isReduced, subscribeMotion } from './motion'

let lenis: Lenis | null = null
let watching = false
const tick = (time: number) => lenis?.raf(time * 1000)

/** Smooth scroll, off when reduced motion is on. Follows the preference live. */
export function initScroll() {
  if (typeof window === 'undefined') return null
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
  if (!watching) {
    watching = true
    subscribeMotion((reduced) => (reduced ? destroyScroll() : initScroll()))
  }
  if (isReduced() || lenis) return lenis
  lenis = new Lenis({ lerp: 0.095, wheelMultiplier: 0.95, smoothWheel: true, anchors: false })
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add(tick)
  gsap.ticker.lagSmoothing(0)
  document.documentElement.classList.add('lenis')
  if (document.body.classList.contains('is-locked')) lenis.stop()
  return lenis
}

function destroyScroll() {
  if (!lenis) return
  gsap.ticker.remove(tick)
  lenis.destroy()
  lenis = null
  document.documentElement.classList.remove('lenis', 'lenis-smooth', 'lenis-stopped')
}

export const getLenis = () => lenis

export function scrollToY(y: number | HTMLElement | string, opts: { immediate?: boolean; offset?: number } = {}) {
  if (lenis) {
    lenis.scrollTo(y, { immediate: opts.immediate, offset: opts.offset ?? 0, duration: 1.4, force: true })
    return
  }
  if (typeof y === 'number') window.scrollTo({ top: y, behavior: 'auto' })
  else {
    const el = typeof y === 'string' ? document.querySelector(y) : y
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY + (opts.offset ?? 0)
      window.scrollTo({ top, behavior: 'auto' })
    }
  }
}

export function lockScroll(lock: boolean) {
  if (lenis) {
    if (lock) lenis.stop()
    else lenis.start()
  }
  document.body.classList.toggle('is-locked', lock)
}
