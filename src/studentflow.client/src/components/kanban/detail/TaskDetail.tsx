
import { useEffect, useState } from 'react'
import type { Column } from '../../../models/columns/ColumnTypes'
import type { Task } from '../../../models/tasks/TaskTypes'
import { deleteTask } from '../../../services/tasks/deleteTaskApi'
import { formatDate, priorityLabels } from '../../../utils/tasks/taskDisplay'
import { TaskEditForm } from './TaskEditForm'
import './TaskDetail.scss'

type TaskDetailProps = {
  task: Task
  columns: Column[]
  projectId: number
  isLeader: boolean
  onClose: () => void
  onTaskUpdated: () => void
}

export function TaskDetail({
  task,
  columns,
  projectId,
  isLeader,
  onClose,
  onTaskUpdated,
}: TaskDetailProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const columnName =
    columns.find((column) => column.id === task.columnId)?.title
    ?? 'Neznámý sloupec'

  function cancelDelete() {
    if (isDeleting) return

    setIsConfirmingDelete(false)
    setDeleteError('')
  }

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape' || isDeleting) return

      if (isConfirmingDelete) {
        setIsConfirmingDelete(false)
        setDeleteError('')
      } else if (isEditing) {
        setIsEditing(false)
      } else {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isEditing, isConfirmingDelete, isDeleting, onClose])

  async function handleDelete() {
    if (isDeleting) return

    setIsDeleting(true)
    setDeleteError('')

    try {
      await deleteTask(projectId, task.id)

      onClose()
      onTaskUpdated()
    } catch (error) {
      setDeleteError(
        error instanceof TypeError
          ? 'Nepodařilo se připojit k serveru. Zkuste to znovu.'
          : error instanceof Error
            ? error.message
            : 'Úkol se nepodařilo smazat.',
      )

      setIsDeleting(false)
    }
  }

  return (
    <div className="task-detail-overlay">
      <section
        className="task-detail"
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-detail-title"
        aria-busy={isDeleting}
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
            disabled={isDeleting}
            onClick={() => {
              if (isConfirmingDelete) {
                cancelDelete()
              } else if (isEditing) {
                setIsEditing(false)
              } else {
                onClose()
              }
            }}
            aria-label={
              isConfirmingDelete
                ? 'Zrušit mazání úkolu'
                : isEditing
                  ? 'Zrušit úpravu úkolu'
                  : 'Zavřít detail úkolu'
            }
          >
            ×
          </button>
        </header>

        {isConfirmingDelete ? (
          <>
            <div className="task-detail__body">
              <h3 className="task-detail__delete-heading">
                Opravdu chcete smazat tento úkol?
              </h3>

              <p className="task-detail__delete-description">
                Úkol „{task.title}“ bude trvale odstraněn.
                Tuto akci nelze vrátit zpět.
              </p>

              {deleteError && (
                <p
                  className="task-detail__error"
                  role="alert"
                >
                  {deleteError}
                </p>
              )}
            </div>

            <footer className="task-detail__footer">
              <button
                type="button"
                onClick={cancelDelete}
                disabled={isDeleting}
                className="task-detail__secondary"
              >
                Zrušit
              </button>

              <button
                type="button"
                className="task-detail__danger"
                disabled={isDeleting}
                onClick={() => void handleDelete()}
              >
                {isDeleting ? 'Mazání…' : 'Ano, smazat'}
              </button>
            </footer>
          </>
        ) : isEditing ? (
          <TaskEditForm
            projectId={projectId}
            task={task}
            isLeader={isLeader}
            onCancel={() => setIsEditing(false)}
            onSaved={() => {
              onClose()
              onTaskUpdated()
            }}
          />
        ) : (
          <>
            <div className="task-detail__body">
              <div className="task-detail__field">
                <h3>Popis</h3>
                <p>
                  {task.description?.trim() || 'Úkol nemá popis.'}
                </p>
              </div>

              <div className="task-detail__grid">
                <div className="task-detail__field">
                  <h3>Řešitel</h3>
                  <p>{task.assignee}</p>
                </div>

                <div className="task-detail__field">
                  <h3>Termín</h3>
                  <p>
                    {task.dueDate
                      ? formatDate(task.dueDate)
                      : 'Bez termínu'}
                  </p>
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

            <footer className="task-detail__footer task-detail__footer--spread">
              {task.canMove && (
                <button
                  type="button"
                  className="task-detail__danger"
                  onClick={() => {
                    setDeleteError('')
                    setIsConfirmingDelete(true)
                  }}
                >
                  Smazat úkol
                </button>
              )}

              <div className="task-detail__footer-actions">
              <button
                type="button"
                className="task-detail__secondary"
                onClick={onClose}
              >
                Zavřít
              </button>

              {task.canMove && (
                <button
                  type="button"
                  className="task-detail__edit"
                  onClick={() => setIsEditing(true)}
                >
                  Upravit
                </button>
              )}
            </div>
            </footer>
          </>
        )}
      </section>
    </div>
  )
}
