// src/components/ReleaseFocusOnHide.tsx
'use client'

import { useEffect } from 'react'

// FIX: :focus-within (used to keep the sidebar unfolded for keyboard users)
// tracks *logical DOM focus*, not whether the browser tab/window itself is
// focused. Switching tabs, alt-tabbing to another app, or minimizing the
// window doesn't clear document.activeElement — most browsers deliberately
// preserve it so focus is right where you left it if you come back. That's
// correct browser behavior in general, but it means CSS focus-within has no
// idea the user left the page, so the sidebar stayed permanently unfolded
// after a tab switch even though nothing in it is actually focused from the
// user's point of view anymore.
//
// This blurs whatever's focused the moment the tab loses visibility or the
// window loses focus, which releases focus-within immediately. It's global
// (not scoped to the sidebar) since blurring on tab-away is harmless and
// standard for any focused control on the page — nothing is submitted or
// lost, focus is just released the same way it would be if you'd clicked
// elsewhere.
export function ReleaseFocusOnHide() {
  useEffect(() => {
    const release = () => {
      ;(document.activeElement as HTMLElement | null)?.blur()
    }
    const onVisibilityChange = () => {
      if (document.hidden) release()
    }

    window.addEventListener('blur', release)
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      window.removeEventListener('blur', release)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [])

  return null
}