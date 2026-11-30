
import { useEffect } from 'react'
import type { Column } from '../../../models/columns/ColumnTypes'
import type { Task } from '../../../models/tasks/TaskTypes'
import { formatDate, priorityLabels } from '../../../utils/tasks/taskDisplay'
import './TaskDetail.scss'

type TaskDetailProps = {
  task: Task
  columns: Column[]
  onClose: () => void
}

export function TaskDetail({ task, columns, onClose }: TaskDetailProps) {
  const columnName =
    columns.find((column) => column.id === task.columnId)?.title
    ?? 'Neznámý sloupec'

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  return (
    <div className="task-detail-overlay">
      <section
        className="task-detail"
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-detail-title"
      >
        <header className="task-detail__header">
          <div>
            <span className="task-detail__subtitle">
              Detail úkolu #{task.id}
            </span>
            <h2 id="task-detail-title">{task.title}</h2>
          </div>

          <button
            type="button"
            className="task-detail__close"
            onClick={onClose}
            aria-label="Zavřít detail úkolu"
          >
            ×
          </button>
        </header>

        <div className="task-detail__body">
          <div className="task-detail__field">
            <h3>Popis</h3>
            <p>{task.description?.trim() || 'Úkol nemá popis.'}</p>
          </div>

          <div className="task-detail__grid">
            <div className="task-detail__field">
              <h3>Řešitel</h3>
              <p>{task.assignee}</p>
            </div>

            <div className="task-detail__field">
              <h3>Termín</h3>
              <p>{task.dueDate ? formatDate(task.dueDate) : 'Bez termínu'}</p>
            </div>

            <div className="task-detail__field">
              <h3>Priorita</h3>
              <p>
                {task.priority
                  ? priorityLabels[task.priority]
                  : 'Bez priority'}
              </p>
            </div>

            <div className="task-detail__field">
              <h3>Sloupec</h3>
              <p>{columnName}</p>
            </div>
          </div>
        </div>

        <footer className="task-detail__footer">
          <button type="button" onClick={onClose}>
            Zavřít
          </button>
        </footer>
      </section>
    </div>
  )
}
