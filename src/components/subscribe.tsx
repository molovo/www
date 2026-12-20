'use client'

import { publicationUri } from '@/utils/standard-site'
import { useEffect } from 'react'

/**
 * Lets readers subscribe to the publication with their atproto account,
 * which writes a site.standard.graph.subscription record to their repo.
 *
 * Uses Sequoia's web component (vendored in src/vendor/sequoia). Sign-in goes
 * through sequoia.pub's hosted OAuth flow, then returns to the page.
 */
const Subscribe = () => {
  // Not empty: the import's side effect registers the custom element
  // eslint-disable-next-line react-you-might-not-need-an-effect/no-empty-effect
  useEffect(() => {
    // Registers <sequoia-subscribe>. Browser-only, as it touches customElements
    import('@/vendor/sequoia/sequoia-subscribe.js')
  }, [])

  return (
    <aside className="subscribe" aria-label="Subscribe">
      <p className="subscribe__text">
        If you&rsquo;d like to know when I write something new, you can
        subscribe with your Bluesky account.
      </p>
      <sequoia-subscribe
        class="subscribe__button"
        publication-uri={publicationUri()}
        button-type="bluesky"
        label="Subscribe with Bluesky"
        hide="auto"
      />
    </aside>
  )
}

export default Subscribe
