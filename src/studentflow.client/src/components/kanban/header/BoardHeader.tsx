import { useState } from 'react'
import { TaskForm } from '../form/TaskForm'
import { formatDate } from '../../../utils/tasks/taskDisplay'
import type { BoardHeaderProps } from './BoardHeaderTypes'
import './BoardHeader.scss'

/// <summary>
/// Zobrazuje drobečkovou navigaci, název projektu, termín odevzdání a vedoucímu odkaz na nastavení.
/// </summary>
export function BoardHeader({
  project,
  home,
  onNavigate,
  columns,
  onTaskCreated,
}: BoardHeaderProps) {
  const [isTaskFormOpen, setIsTaskFormOpen] = useState(false)
   
  return (
    <>
      <header className="board-header">
        <nav className="board-header-breadcrumb" aria-label="Drobečková navigace">
          <a
            href={home.path}
            onClick={(event) => {
              event.preventDefault()
              onNavigate(home.path)
            }}
          >
            {home.label}
          </a>
          <span aria-hidden="true"> / </span>
          <span>{project.name} · {project.teamName}</span>
        </nav>

        <div className="board-header-title">
          <h2 id="kanban-board-title">Nástěnka</h2>

          {!project.isReadOnly && (
            <button
              type="button"
              className="board-header-new-task"
              onClick={() => setIsTaskFormOpen(true)}
            >
              + Nový úkol
            </button>
          )}
        </div>

        {project.isReadOnly && (
          <p className="board-header-readonly">Jen pro čtení</p>
        )}

        {project.dueDate && (
          <p className="board-header-due">
            Odevzdání {formatDate(project.dueDate)}
          </p>
        )}
      </header>

      {isTaskFormOpen && (
        <TaskForm
          projectId={project.id}
          projectName={project.name}
          teamName={project.teamName}
          isLeader={project.isLeader}
          columns={columns}
          onClose={() => setIsTaskFormOpen(false)}
          onCreated={onTaskCreated}
        />
      )}
    </>
  )
}
