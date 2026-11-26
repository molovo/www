'use client'

import useHeaderStyle from '@/hooks/use-header-style'
import { PropsWithChildren } from 'react'

export default function HomeWrapper({ children }: PropsWithChildren) {
  const setRef = useHeaderStyle('red')

  return (
    <section className="home" ref={setRef}>
      {children}
    </section>
  )
}
