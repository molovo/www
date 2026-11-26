'use client'

import ProjectType from '@/types/project'
import CustomScrollbar from '@/components/custom-scrollbar'
import { ReactNode, useRef } from 'react'
import useHeaderStyle from '@/hooks/use-header-style'
import { gtAmericaMono } from '@/fonts/homepage'
import Button from '../button'
import Github from '../images/icons/social/github.svg'

export type HomepageSectionLink = { label: string; url: string }

const OpenSourceInner = ({
  title,
  link,
  projects = [],
}: {
  title: string
  link?: HomepageSectionLink
  projects: (ProjectType & {
    output: ReactNode
  })[]
}) => {
  const setRef = useHeaderStyle('red')
  const projectsContainer = useRef<HTMLDivElement>(null)

  return (
    <div className="home__open-source" id="open-source" ref={setRef}>
      <div className="home__open-source-header">
        <h2 className="home__section-title">{title}</h2>
      </div>

      <div
        className={`open-source__projects ${gtAmericaMono.className}`}
        ref={projectsContainer}
        id="projects-list"
      >
        {projects.map((project) => project.output)}
      </div>

      <div className="open-source__footer">
        <Button icon={<Github />} href={link?.url}>
          {link?.label}
        </Button>

        <CustomScrollbar
          controls={projectsContainer}
          className="open-source__scrollbar"
        />
      </div>
    </div>
  )
}

export default OpenSourceInner
