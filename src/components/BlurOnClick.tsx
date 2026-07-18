// src/components/BlurOnClick.tsx
'use client'

// FIX: the sidebar expands on both `hover` and `focus-within` (the latter
// added so keyboard users can reach the nav without a mouse). Clicking
// ThemeToggle focuses it — a mouse click focuses its target the same way
// Tab does — and nothing ever blurs it afterward, so `focus-within` stayed
// true indefinitely and the sidebar was stuck open until the user focused
// something outside the aside entirely.
//
// This wraps any interactive child and blurs whatever was actually clicked,
// listening in the bubble phase — same timing as the child's own onClick —
// so the toggle's real click behavior fires first; this only releases focus
// afterward, it never intercepts or cancels the click. Keyboard users
// tabbing in are unaffected: blur only fires in response to a click event,
// not Tab-driven focus, so focus-within still works for keyboard access.
export function BlurOnClick({ children }: { children: React.ReactNode }) {
  return (
    <div onClick={() => (document.activeElement as HTMLElement | null)?.blur()}>
      {children}
    </div>
  )
}