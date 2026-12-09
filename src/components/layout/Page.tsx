import { useLayoutEffect, type ReactNode } from 'react'
import { pageMounted } from '../../lib/transition'

/** Every route renders inside this. It tells the curtain the new page is in the DOM. */
export function Page({ children, className = '', theme = 'paper' }: { children: ReactNode; className?: string; theme?: string }) {
  useLayoutEffect(() => {
    // Lets the header take this page's tone before the first paint (see Header).
    window.dispatchEvent(new CustomEvent('gh:page', { detail: { theme } }))
    pageMounted()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <main id="main" tabIndex={-1} className={`page ${className} theme-${theme}`} data-theme={theme}>
      {children}
    </main>
  )
}
