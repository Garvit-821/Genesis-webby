import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { SplitText } from 'gsap/SplitText'
import { Flip } from 'gsap/Flip'

gsap.registerPlugin(ScrollTrigger, SplitText, Flip)
gsap.defaults({ ease: 'expo.out', duration: 1 })
ScrollTrigger.config({ ignoreMobileResize: true })

export { gsap, ScrollTrigger, SplitText, Flip }

type MotionMode = 'reduced' | 'full'
const MOTION_KEY = 'gh-motion'
const mq = typeof window !== 'undefined' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null
const motionListeners = new Set<(reduced: boolean) => void>()

// Startup: an explicit choice made with the site toggle wins over the OS setting.
// (index.html applies 'reduced' before first paint; 'full' is applied here.)
if (typeof window !== 'undefined') {
  try {
    const saved = localStorage.getItem(MOTION_KEY)
    if (saved === 'reduced' || saved === 'full') document.documentElement.dataset.motion = saved
  } catch {
    /* storage blocked */
  }
  mq?.addEventListener?.('change', () => {
    if (!document.documentElement.dataset.motion) motionListeners.forEach((fn) => fn(isReduced()))
  })
}

/**
 * True when the visitor asked for less motion: the site toggle if they used it, otherwise
 * the OS setting (prefers-reduced-motion), read live so an OS change applies at once.
 */
export function isReduced(): boolean {
  if (typeof window === 'undefined') return true
  const mode = document.documentElement.dataset.motion
  if (mode === 'reduced') return true
  if (mode === 'full') return false
  return !!mq?.matches
}

/** Called when the effective preference changes (toggle or OS). Returns an unsubscribe. */
export function subscribeMotion(fn: (reduced: boolean) => void) {
  motionListeners.add(fn)
  return () => {
    motionListeners.delete(fn)
  }
}

/** Site toggle. Persists to localStorage 'gh-motion' and applies without a reload. */
export function setMotionPreference(mode: MotionMode) {
  const before = isReduced()
  try {
    localStorage.setItem(MOTION_KEY, mode)
  } catch {
    /* storage blocked: the toggle still works for this page view */
  }
  document.documentElement.dataset.motion = mode
  if (isReduced() !== before) motionListeners.forEach((fn) => fn(isReduced()))
}

export const isFinePointer = () =>
  typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches

let refreshQueued = 0
/** Sort triggers by page position and refresh once, after pins and splits settle. */
export function requestRefresh() {
  cancelAnimationFrame(refreshQueued)
  refreshQueued = requestAnimationFrame(() => {
    ScrollTrigger.sort()
    ScrollTrigger.refresh()
  })
}
