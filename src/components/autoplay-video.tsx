'use client'

import { ComponentPropsWithoutRef, useEffect, useRef } from 'react'

type AutoplayVideoProps = Omit<
  ComponentPropsWithoutRef<'video'>,
  'autoPlay' | 'muted' | 'loop' | 'playsInline' | 'preload' | 'controls'
>

// Plays only while in view, so off-screen videos cost no bandwidth.
// With reduced motion it never autoplays, and shows controls instead.
const AutoplayVideo = (props: AutoplayVideoProps) => {
  const ref = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.controls = true
      return
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.muted = true
          el.play().catch(() => {})
        } else {
          el.pause()
        }
      },
      { rootMargin: '200px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return <video ref={ref} muted loop playsInline preload="none" {...props} />
}

export default AutoplayVideo
