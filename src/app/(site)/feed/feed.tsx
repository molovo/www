'use client'

import type { AppBskyEmbedExternal, AppBskyEmbedImages } from '@atproto/api'
import { RichText } from '@atproto/api'
import type { PostView } from '@atproto/api/dist/client/types/app/bsky/feed/defs'
import type { Record } from '@atproto/api/dist/client/types/app/bsky/feed/post'

import Image from '@/components/image'
import ContentVideo from '@/components/content-video'
import Button from '@/components/button'
import Repost from '@/components/images/icons/repost.svg'

import TimeAgo from 'javascript-time-ago'
import en from 'javascript-time-ago/locale/en'
import { useIsInViewport } from '@superrb/react-addons/hooks'
import {
  CSSProperties,
  PropsWithChildren,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { gtAmericaMono } from '@/fonts/homepage'
import { feedUrl } from './feed-url'

TimeAgo.addDefaultLocale(en)
const timeAgo = new TimeAgo('en-GB')

enum Type {
  ImagesView = 'app.bsky.embed.images#view',
  VideoView = 'app.bsky.embed.video#view',
  ExternalView = 'app.bsky.embed.external#view',
}

export type Post = PostView & { record: Record }
export type FeedItem = { post: Post; reason?: { indexedAt?: string } }

const tagUrl = (tag?: string) =>
  `https://bsky.app/tag/${encodeURIComponent(tag ?? '')}`

// Post text comes from any author we repost, so only allow https links
const safeUrl = (uri?: string) => {
  try {
    return new URL(uri ?? '').protocol === 'https:' ? uri : undefined
  } catch {
    return undefined
  }
}

const External = ({ href, children }: PropsWithChildren<{ href?: string }>) =>
  href ? (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ) : (
    children
  )

// Hashtags at the end of a post become tags; ones mid-sentence stay inline
const renderRichText = (rt: RichText) => {
  const segments = [...rt.segments()]
  let end = segments.length
  while (
    end > 0 &&
    (segments[end - 1].isTag() || !segments[end - 1].text.trim())
  ) {
    end--
  }

  const body = segments.slice(0, end)
  const last = body.length - 1

  const nodes = body.map((segment, i) => {
    let text = segment.text
    if (i === 0) text = text.trimStart()
    if (i === last) text = text.trimEnd()

    if (segment.isLink()) {
      return (
        <External key={i} href={safeUrl(segment.link?.uri)}>
          {text}
        </External>
      )
    }
    if (segment.isMention()) {
      return (
        <External
          key={i}
          href={`https://bsky.app/profile/${encodeURIComponent(
            segment.mention?.did ?? '',
          )}`}
        >
          {text}
        </External>
      )
    }
    if (segment.isTag()) {
      return (
        <External key={i} href={tagUrl(segment.tag?.tag)}>
          {text}
        </External>
      )
    }
    return text
  })

  return {
    nodes: body.length ? nodes : null,
    tags: segments
      .slice(end)
      .filter((segment) => segment.isTag())
      .map((segment) => segment.tag?.tag as string),
  }
}

const getPostUrl = (post: Post) =>
  `https://bsky.app/profile/${post.author?.did}/post/${post.uri
    .split('/')
    .pop()}`

// A fixed time zone keeps server and client output identical
const timeZone = 'Europe/London'
const shortDate = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  timeZone,
})
const longDate = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone,
})
const yearOf = new Intl.DateTimeFormat('en-GB', { year: 'numeric', timeZone })

const getDomain = (uri: string) => {
  try {
    return new URL(uri).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

const url = feedUrl()

const noop = () => () => {}

const FeedPost = ({
  post,
  index,
  hydrated,
}: {
  post: Post
  index: number
  hydrated: boolean
}) => {
  const { nodes, tags } = renderRichText(
    new RichText({ text: post.record?.text, facets: post.record?.facets }),
  )
  const date = new Date(post.record?.createdAt)
  const external = post.embed?.external as
    | AppBskyEmbedExternal.ViewExternal
    | undefined

  return (
    <li
      className="feed__item"
      style={{ '--i': Math.min(index, 10) } as CSSProperties}
    >
      <a href={getPostUrl(post)} className="feed__date">
        <time
          dateTime={post.record?.createdAt}
          title={`${longDate.format(date)}${
            hydrated ? ` · ${timeAgo.format(date, 'round-minute')}` : ''
          }`}
        >
          {shortDate.format(date)}
          <span className="feed__date-year"> {yearOf.format(date)}</span>
        </time>
      </a>

      <div className="feed__body">
        {post.author?.handle !== 'molovo.co' && (
          <p className="feed__repost">
            <Repost />
            <span>
              Reposted from{' '}
              <a
                href={`https://bsky.app/profile/${encodeURIComponent(
                  post.author?.handle ?? '',
                )}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                @{post.author?.handle}
              </a>
            </span>
          </p>
        )}

        {nodes && <p className="feed__text">{nodes}</p>}

        {post.embed?.$type === Type.ImagesView &&
          (post.embed?.images as AppBskyEmbedImages.Image[]).map(
            ({
              fullsize: image,
              alt,
              aspectRatio,
            }: AppBskyEmbedImages.Image) => (
              <Image
                key={image as string}
                src={image as string}
                height={aspectRatio?.height}
                width={aspectRatio?.width}
                alt={alt}
                sizes="32em"
                className="feed__embed-image"
              />
            ),
          )}

        {post.embed?.$type === Type.VideoView && (
          <ContentVideo
            url={post.embed?.playlist as string}
            controls
            width="100%"
            height="100%"
            className="feed__embed-video"
          />
        )}

        {post.embed?.$type === Type.ExternalView && external && (
          <a href={safeUrl(external.uri)} className="feed__card">
            {external.thumb && (
              <Image
                src={external.thumb}
                alt=""
                width="1200"
                height="630"
                sizes="10em"
                zoomable={false}
                className="feed__card-image"
              />
            )}
            <div className="feed__card-content">
              <p className="feed__card-title">
                {external.title.split(' | ')[0]}
              </p>
              {external.description && (
                <p className="feed__card-description">{external.description}</p>
              )}
              <span className="feed__card-domain">
                {getDomain(external.uri)}
              </span>
            </div>
          </a>
        )}

        {tags.length > 0 && (
          <ul className="feed__tags">
            {tags.map((tag) => (
              <li key={tag}>
                <a href={tagUrl(tag)} target="_blank" rel="noopener noreferrer">
                  #{tag}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  )
}

// Fixed reference so the hook's observer isn't recreated every render
const yearThreshold = [0]

const FeedYear = ({ year, children }: PropsWithChildren<{ year: string }>) => {
  const { isInViewport, setRef } = useIsInViewport(
    false,
    '-40% 0px -55% 0px',
    yearThreshold,
  )

  return (
    <section
      className={`feed__year ${isInViewport ? 'feed__year--current' : ''}`}
      aria-labelledby={`feed-${year}`}
      ref={setRef}
    >
      <h2 className="feed__year-label" id={`feed-${year}`}>
        {year}
      </h2>
      <ol className="feed__items">{children}</ol>
    </section>
  )
}

export default function Feed({
  initialFeed,
  cursor,
}: {
  initialFeed: FeedItem[]
  cursor: string | null
}) {
  const { isInViewport, setRef } = useIsInViewport()
  // Relative times depend on the current time, so only render them on the client
  const hydrated = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  )
  const [nextPost, setNextPost] = useState<string | null>(cursor)
  const [feed, setFeed] = useState<FeedItem[]>(initialFeed)

  const hasMore = feed.length === 0 || !!nextPost
  const loading = useRef(false)

  // Without the hasMore check, reaching the end refetches the first page forever
  const loadMore = useCallback(() => {
    if (!hasMore || loading.current) {
      return
    }

    loading.current = true
    url.searchParams.set('cursor', nextPost || '')
    fetch(url)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Feed request failed: ${response.status}`)
        }
        return response.json()
      })
      .then(({ feed, cursor }) => {
        setFeed((state) => [...state, ...(feed ?? [])])
        setNextPost(cursor ?? null)
      })
      .catch(console.error)
      .finally(() => {
        loading.current = false
      })
  }, [hasMore, nextPost])

  useEffect(() => {
    if (isInViewport) {
      loadMore()
    }
  }, [isInViewport, loadMore])

  // Group by when each item appeared in the feed, so reposts sit under the year they were reposted
  const years: { year: string; items: FeedItem[] }[] = []
  for (const item of feed) {
    const year = yearOf.format(
      new Date(item.reason?.indexedAt ?? item.post.indexedAt),
    )
    if (years.at(-1)?.year !== year) {
      years.push({ year, items: [] })
    }
    years.at(-1)?.items.push(item)
  }

  let index = 0

  return (
    <section className={`feed ${gtAmericaMono.variable}`}>
      <header className="feed__header">
        <h1 className="feed__title">Things I said out loud.</h1>
        <p className="feed__intro">
          Short thoughts, links and the occasional rant, pulled in from{' '}
          <a
            href="https://bsky.app/profile/molovo.co"
            target="_blank"
            rel="noopener noreferrer"
          >
            Bluesky
          </a>
          .
        </p>
      </header>

      {years.map(({ year, items }) => (
        <FeedYear key={year} year={year}>
          {items.map(({ post }) => (
            <FeedPost
              key={post.cid}
              post={post}
              index={index++}
              hydrated={hydrated}
            />
          ))}
        </FeedYear>
      ))}

      {hasMore && (
        <div className="feed__more" ref={setRef}>
          <Button type="button" onClick={loadMore}>
            Load older posts
          </Button>
        </div>
      )}
    </section>
  )
}
