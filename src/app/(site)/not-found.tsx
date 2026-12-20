'use client'

import Link from '@/components/link'
import useHeaderStyle from '@/hooks/use-header-style'
import AutoplayVideo from '@/components/autoplay-video'
import { usePathname } from 'next/navigation'

const NotFound = () => {
  const pathname = usePathname()
  const setRef = useHeaderStyle('red')

  return (
    <section className="error" ref={setRef}>
      <div className="error__content">
        <h1 className="error__title">404</h1>
        <h2 className="error__subtitle">Oh! Are you lost?</h2>
        <p className="error__message">
          This page doesn’t seem to exist any more. If you could please take a
          second to{' '}
          <Link
            href={`https://bsky.app/intent/compose?text=@molovo.co I just found a
            missing page on your site at this url :: https://molovo.co${pathname}`}
            target="_blank"
            rel="nofollow noopenner noreferrer"
          >
            let me know
          </Link>
          , that would be a big help.
        </p>

        <p className="error__message">
          For now, please try heading <Link href="/">back to the homepage</Link>
          .
        </p>
      </div>

      <figure className="error__image">
        <AutoplayVideo
          src="/video/errors/404.mp4"
          poster="/video/errors/404-poster.webp"
          width={720}
          height={720}
          aria-hidden="true"
        />
      </figure>
    </section>
  )
}

export default NotFound
