import { Metadata } from 'next'
import { cacheLife } from 'next/cache'
import Feed, { FeedItem } from './feed'
import { feedUrl } from './feed-url'

export const metadata: Metadata = {
  title: 'Feed',
  description: 'Short thoughts, links and the occasional rant from Bluesky.',
  alternates: { canonical: 'https://molovo.co/feed' },
}

const getFirstPage = async (): Promise<{
  feed: FeedItem[]
  cursor: string | null
}> => {
  'use cache'
  cacheLife('minutes')

  try {
    const response = await fetch(feedUrl())
    const { feed, cursor } = await response.json()

    return { feed: feed ?? [], cursor: cursor ?? null }
  } catch (error) {
    console.error(error)
    return { feed: [], cursor: null }
  }
}

export default async function Page() {
  const { feed, cursor } = await getFirstPage()

  return <Feed initialFeed={feed} cursor={cursor} />
}
