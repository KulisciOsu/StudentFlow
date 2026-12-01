
import { useState } from 'react'
import type { HomeLink, NavigateTo } from '../../../models/navigation/NavigationTypes'
import './ProjectSidebar.scss'

type ProjectSidebarProps = {
  projectId: number
  projectName: string
  teamName: string
  isLeader: boolean
  home: HomeLink
  onNavigate: NavigateTo
  activePage?: 'board' | 'settings' | 'task'
}

export function ProjectSidebar({
  projectId,
  projectName,
  teamName,
  isLeader,
  home,
  onNavigate,
  activePage = 'board',
}: ProjectSidebarProps) {
  const [notice, setNotice] = useState('')

  return (
    <aside className="project-sidebar">
      <a
        href={home.path}
        onClick={(event) => {
          event.preventDefault()
          onNavigate(home.path)
        }}
      >
        ← {home.label}
      </a>

      <div className="project-sidebar__project">
        <strong>{projectName}</strong>
        <span>{teamName}</span>
      </div>

      <nav aria-label="Navigace projektu">
        <a
          href={`/board/${projectId}`}
          aria-current={activePage === 'board' ? 'page' : undefined}
          onClick={(event) => {
            event.preventDefault()
            onNavigate(`/board/${projectId}`)
          }}
        >
          Nástěnka
        </a>

        {['Plán a milníky', 'Statistiky', 'Soubory'].map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setNotice(`${item}: V přípravě.`)}
          >
            {item}
          </button>
        ))}

        {isLeader && (
          <a
            href={`/projects/${projectId}/settings`}
            aria-current={activePage === 'settings' ? 'page' : undefined}
            onClick={(event) => {
              event.preventDefault()
              onNavigate(`/projects/${projectId}/settings`)
            }}
          >
            Nastavení
          </a>
        )}
      </nav>

      {notice && (
        <div className="project-sidebar__notice" role="status">
          {notice}
          <button
            type="button"
            onClick={() => setNotice('')}
            aria-label="Zavřít upozornění"
          >
            ×
          </button>
        </div>
      )}
    </aside>
  )
}
