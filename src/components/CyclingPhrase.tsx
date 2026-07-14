'use client'

// src/components/CyclingPhrase.tsx
// Drop this anywhere in your hero section.
// Customize the `phrases` array below with your own words!

import { useEffect, useState } from 'react'

const phrases = [
  { word: 'Clean.',      color: '#60a5fa' },   // blue
  { word: 'Easy.',       color: '#4ade80' },   // green
  { word: 'Smart.',      color: '#a78bfa' },   // purple
  { word: 'Fast.',       color: '#fbbf24' },   // yellow
  { word: 'Secure.',     color: '#34d399' },   // teal
  { word: 'Transparent.',color: '#f472b6' },   // pink
]

export default function CyclingPhrase() {
  const [index, setIndex]     = useState(0)
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const interval = setInterval(() => {
      // Fade out
      setVisible(false)
      setTimeout(() => {
        setIndex(prev => (prev + 1) % phrases.length)
        // Fade in
        setVisible(true)
      }, 400)
    }, 2600)

    return () => clearInterval(interval)
  }, [])

  const current = phrases[index]

  return (
    <div className="flex flex-col items-center gap-1 my-6 select-none">
      {/* Static prefix */}
      <span
        className="text-sm font-mono uppercase tracking-[0.25em]"
        style={{ color: 'rgba(255,255,255,0.25)' }}
      >
        Lend it Be
      </span>

      {/* Cycling word */}
      <span
        className="font-serif leading-none transition-all duration-300"
        style={{
          fontSize: 'clamp(3rem, 8vw, 6rem)',
          color: current.color,
          opacity: visible ? 1 : 0,
          transform: visible ? 'translateY(0)' : 'translateY(10px)',
          fontStyle: 'italic',
          filter: `drop-shadow(0 0 40px ${current.color}55)`,
          transitionProperty: 'opacity, transform, color, filter',
        }}
      >
        {current.word}
      </span>

      {/* Progress dots */}
      <div className="flex items-center gap-1.5 mt-3">
        {phrases.map((p, i) => (
          <div
            key={i}
            className="rounded-full transition-all duration-500"
            style={{
              width:  i === index ? '20px' : '5px',
              height: '5px',
              background: i === index ? current.color : 'rgba(255,255,255,0.15)',
            }}
          />
        ))}
      </div>
    </div>
  )
}