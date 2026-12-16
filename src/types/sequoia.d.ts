import type { DetailedHTMLProps, HTMLAttributes } from 'react'

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'sequoia-subscribe': DetailedHTMLProps<
        HTMLAttributes<HTMLElement>,
        HTMLElement
      > & {
        class?: string
        'publication-uri'?: string
        'callback-uri'?: string
        'button-type'?:
          'sequoia' | 'bluesky' | 'blacksky' | 'atmosphere' | 'plain'
        label?: string
        'unsubscribe-label'?: string
        hide?: 'auto'
      }
    }
  }
}
