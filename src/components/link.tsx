'use client'

import NextLink, { LinkProps as NextLinkProps } from 'next/link'
import {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  ForwardedRef,
  PropsWithChildren,
  forwardRef,
  useState,
} from 'react'
import { isExternalLink } from '@superrb/react-addons/utils'

type Props = PropsWithChildren<
  | AnchorHTMLAttributes<HTMLAnchorElement>
  | ButtonHTMLAttributes<HTMLButtonElement>
  | Omit<NextLinkProps, 'prefetch'>
> & {
  href?: string
}

const Link = (
  { href, children, ...props }: Props,
  ref: ForwardedRef<HTMLAnchorElement | HTMLButtonElement>,
) => {
  const [active, setActive] = useState(false)

  if (!href) {
    return (
      <button
        ref={ref as ForwardedRef<HTMLButtonElement>}
        {...(props as ButtonHTMLAttributes<HTMLButtonElement>)}
      >
        {children}
      </button>
    )
  }

  const isExternal = isExternalLink(href)

  if (isExternal) {
    return (
      <a
        ref={ref as ForwardedRef<HTMLAnchorElement>}
        href={href}
        target="_blank"
        rel="noopener"
        {...(props as AnchorHTMLAttributes<HTMLAnchorElement>)}
      >
        {children}
      </a>
    )
  }

  const { onMouseEnter, onFocus, onTouchStart, ...rest } =
    props as AnchorHTMLAttributes<HTMLAnchorElement>

  // Prefetch the shared App Shell up front, but only fetch the full
  // page once the user shows intent (hover, focus or touch)
  return (
    <NextLink
      ref={ref as ForwardedRef<HTMLAnchorElement>}
      href={href}
      {...(rest as Omit<NextLinkProps, 'href'>)}
      prefetch={active ? true : 'auto'}
      onMouseEnter={(e) => {
        setActive(true)
        onMouseEnter?.(e)
      }}
      onFocus={(e) => {
        setActive(true)
        onFocus?.(e)
      }}
      onTouchStart={(e) => {
        setActive(true)
        onTouchStart?.(e)
      }}
    >
      {children}
    </NextLink>
  )
}

export default forwardRef(Link)
export type { Props as LinkProps }
