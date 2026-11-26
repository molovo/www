import { Organization, Person, WebSite } from 'schema-dts'
import { Metadata } from 'next'
import Schema from '@/components/schema'
import MenuCaseStudies from '@/components/menu-case-studies'
import SetHeaderStyle from '@/components/set-header-style'
import { getStudies } from '@/data/studies'
import { getProjects } from '@/data/projects'
import { getPosts } from '@/data/posts'
import OpenSource from '@/components/home/open-source'
import Listing from '@/components/listing'
import Button from '@/components/button'

export const metadata: Metadata = {
  title: {
    absolute: 'molovo. Design, Development, Branding',
  },
  description:
    "James Dinsdale is a designer and developer from Poole, UK; building immersive, interactive experiences on the web. Let's build something together.",
  alternates: {
    canonical: 'https://molovo.co',
    types: {
      'application/rss+xml': '/feed.xml',
    },
  },
}

const consolidatedJsonLd = {
  '@graph': [
    {
      '@type': 'Organization',
      name: 'molovo',
      email: 'hi@molovo.co',
      url: 'https://molovo.co',
      logo: 'https://molovo.co/logo.svg',
    } as Organization,
    {
      '@type': 'WebSite',
      url: 'https://molovo.co',
      name: 'molovo',
    } as WebSite,
    {
      '@type': 'Person',
      name: 'James Dinsdale',
      url: 'https://molovo.co',
      sameAs: [
        'https://twitter.com/molovo',
        'https://github.com/molovo',
        'https://dribbble.com/molovo',
        'https://bsky.app/profile/molovo.co',
        'https://medium.com/@molovo',
      ],
    } as Person,
  ],
}

export default async function Page() {
  const [studies, projects, posts] = await Promise.all([
    getStudies(),
    getProjects([
      'live-node-list',
      'consumer',
      'zunit',
      'async',
      'phillip',
      'magic-roundabout',
    ]),
    getPosts(['lost-at-sea', 'perpetually-online', 'the-view-from-above']),
  ])

  return (
    <>
      <section className="home">
        <SetHeaderStyle style="red" />
        <div className="home__hero">
          <h1 className="home__title">
            Hi, I&apos;m James.
            <br />I turn caffeine into beautiful websites{' '}
            <span className="swash" data-character="F">
              like these
            </span>
            .
          </h1>
        </div>

        <div className="home__case-studies">
          <MenuCaseStudies
            studies={studies}
            visible={true}
            id="home-case-studies-list"
          />
        </div>

        <div className="home__awards">
          <h2 className="home__section-title">Apparently, the judges agree.</h2>
          <p>
            <em>Awwwards</em> have given my work a{' '}
            <a href="https://www.awwwards.com/sites/superrb">Site of the Day</a>
            , a{' '}
            <a href="https://www.awwwards.com/sites/superrb">Developer Award</a>{' '}
            and two{' '}
            <a href="https://www.awwwards.com/sites/joonbyrd">Honorable</a>{' '}
            <a href="https://www.awwwards.com/sites/octaevo">Mentions</a>, and
            twice shortlisted it for{' '}
            <a href="https://annual.awwwards.com">Site of the Year</a>.
          </p>
          <p>
            <em>CSS Design Awards</em> went for{' '}
            <a href="https://www.cssdesignawards.com/sites/superrb/34642/">
              Site of the Day
            </a>
            ,{' '}
            <a href="https://www.cssdesignawards.com/sites/superrb/34642/">
              Best Innovation
            </a>
            ,{' '}
            <a href="https://www.cssdesignawards.com/sites/superrb/34642/">
              Best UI
            </a>{' '}
            and{' '}
            <a href="https://www.cssdesignawards.com/sites/superrb/34642/">
              Best UX
            </a>
            .
          </p>
        </div>

        <OpenSource
          title="Things I made late at night."
          link={{
            url: 'https://github.com/molovo',
            label: 'View more on Github',
          }}
          projects={projects}
        />

        <div className="home__writing">
          <h2 className="home__section-title">I also write things down.</h2>

          <div className="writing__content">
            <Listing posts={posts} />
          </div>

          <div className="writing__footer">
            <Button href="/writing" className="writing__link">
              View all articles
            </Button>
          </div>
        </div>
        <SetHeaderStyle style="red" />
      </section>
      <Schema content={consolidatedJsonLd} />
    </>
  )
}
