
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '../../../auth/AuthContext'
import type { Column } from '../../../models/columns/ColumnTypes'
import type { ProjectMember } from '../../../models/projects/ProjectMemberTypes'
import type { TaskPriority } from '../../../models/tasks/TaskTypes'
import { getProjectMembers } from '../../../services/projects/projectMembersApi'
import { createTask } from '../../../services/tasks/createTaskApi'
import { todayPragueDate } from '../../projects/create/projectDate'
import './TaskForm.scss'

type TaskFormProps = {
  projectId: number
  projectName: string
  teamName: string
  isLeader: boolean
  columns: Column[]
  onClose: () => void
  onCreated: () => void
}

const priorityOptions: { value: TaskPriority | null; label: string }[] = [
  { value: null, label: 'Bez priority' },
  { value: 'low', label: 'Nízká' },
  { value: 'medium', label: 'Střední' },
  { value: 'high', label: 'Vysoká' },
]

export function TaskForm({
  projectId,
  projectName,
  teamName,
  isLeader,
  columns,
  onClose,
  onCreated,
}: TaskFormProps) {
  const { state: authState } = useAuth()

  const currentUserId =
    authState.status === 'authenticated'
      ? authState.identity.user.id
      : ''

  const [priority, setPriority] = useState<TaskPriority | null>('medium')
  const [notice, setNotice] = useState('')
  const [members, setMembers] = useState<ProjectMember[]>([])
  const [membersLoading, setMembersLoading] = useState(true)
  const [membersError, setMembersError] = useState('')
  const [selectedAssigneeId, setSelectedAssigneeId] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [today] = useState(() => todayPragueDate())

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isSaving) {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isSaving, onClose])

  useEffect(() => {
    const controller = new AbortController()

    getProjectMembers(projectId, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setMembers(result.members)
          setMembersError('')
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setMembersError('Členy týmu se nepodařilo načíst.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setMembersLoading(false)
        }
      })

    return () => controller.abort()
  }, [projectId])

  const availableAssignees = isLeader
    ? members
    : members.filter((member) => member.userId === currentUserId)

  const assigneeId = isLeader
    ? selectedAssigneeId || availableAssignees[0]?.userId || ''
    : availableAssignees[0]?.userId || ''

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isSaving) return

    const form = event.currentTarget
    const data = new FormData(form)

    const title = String(data.get('title') ?? '').trim()
    const description = String(data.get('description') ?? '').trim()
    const dueDate = String(data.get('dueDate') ?? '')
    const columnId = Number(data.get('column'))

    setSaveError('')

    if (
      !title
      || !assigneeId
      || !columns.some((column) => column.id === columnId)
    ) {
      setSaveError('Vyplň název úkolu a vyber platného řešitele a sloupec.')
      return
    }

    setIsSaving(true)

    try {
      await createTask(projectId, {
        title,
        description: description || null,
        assigneeId,
        columnId,
        priority,
        dueDate: dueDate || null,
      })

      onCreated()
      onClose()
    } catch (error) {
      setSaveError(
        error instanceof TypeError
          ? 'Nepodařilo se připojit k serveru. Zkuste to znovu.'
          : error instanceof Error
            ? error.message
            : 'Úkol se nepodařilo vytvořit.',
      )
      setIsSaving(false)
    }
  }

  return (
    <div className="task-form-overlay">
      <section
        className="task-form"
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-form-title"
      >
        <header className="task-form__header">
          <div>
            <h2 id="task-form-title">Nový úkol</h2>
            <p>
              {projectName} · {teamName}
            </p>
          </div>

          <button
            type="button"
            className="task-form__close"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Zavřít formulář"
          >
            ×
          </button>
        </header>

        <form onSubmit={(event) => void handleSubmit(event)}>
          <div className="task-form__field">
            <label htmlFor="task-title">Název úkolu *</label>
            <input
              id="task-title"
              name="title"
              type="text"
              placeholder="Např. Formulář rezervace"
              maxLength={200}
              required
              disabled={isSaving}
            />
          </div>

          <div className="task-form__field">
            <label htmlFor="task-description">Popis</label>
            <textarea
              id="task-description"
              name="description"
              rows={4}
              maxLength={1000}
              placeholder="Co je potřeba udělat a jak poznáme, že je úkol hotový."
              disabled={isSaving}
            />
          </div>

          <div className="task-form__row">
            <div className="task-form__field">
              <label htmlFor="task-assignee">Řešitel</label>

              <select
                id="task-assignee"
                name="assignee"
                value={assigneeId}
                onChange={(event) => {
                  if (isLeader) {
                    setSelectedAssigneeId(event.target.value)
                  }
                }}
                disabled={
                  isSaving
                  || membersLoading
                  || !!membersError
                  || !isLeader
                  || availableAssignees.length === 0
                }
                required
              >
                {membersLoading ? (
                  <option value="">Načítání členů týmu…</option>
                ) : availableAssignees.length === 0 ? (
                  <option value="">Řešitel není dostupný</option>
                ) : (
                  availableAssignees.map((member) => (
                    <option key={member.userId} value={member.userId}>
                      {member.displayName}
                    </option>
                  ))
                )}
              </select>

              <small>
                {isLeader
                  ? 'Vedoucí vybírá z členů týmu.'
                  : 'Člen může úkol přiřadit jen sobě.'}
              </small>

              {membersError && (
                <small role="alert">{membersError}</small>
              )}
            </div>

            <div className="task-form__field">
              <label htmlFor="task-due-date">Termín</label>
              <input
                id="task-due-date"
                name="dueDate"
                type="date"
                min={today}
                disabled={isSaving}
              />
            </div>
          </div>

          <div className="task-form__row">
            <div className="task-form__field">
              <label id="task-priority-label">Priorita</label>

              <div
                className="task-form__priorities"
                role="group"
                aria-labelledby="task-priority-label"
              >
                {priorityOptions.map((option) => (
                  <button
                    key={option.value ?? 'none'}
                    type="button"
                    className={
                      priority === option.value ? 'is-active' : ''
                    }
                    aria-pressed={priority === option.value}
                    onClick={() => setPriority(option.value)}
                    disabled={isSaving}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="task-form__field">
              <label htmlFor="task-milestone">Milník</label>
              <select
                id="task-milestone"
                name="milestone"
                defaultValue=""
                onChange={() => setNotice('Milníky: V přípravě.')}
                disabled={isSaving}
              >
                <option value="">V přípravě</option>
              </select>
            </div>
          </div>

          <div className="task-form__field task-form__column-field">
            <label htmlFor="task-column">Sloupec na nástěnce</label>
            <select
              id="task-column"
              name="column"
              defaultValue={columns[0]?.id ?? ''}
              disabled={isSaving}
              required
            >
              {columns.map((column) => (
                <option key={column.id} value={column.id}>
                  {column.title}
                </option>
              ))}
            </select>
          </div>

          {notice && (
            <div className="task-form__notice" role="status">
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

          {saveError && (
            <p role="alert" className="task-form__error">
              {saveError}
            </p>
          )}

          <footer className="task-form__actions">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
            >
              Zrušit
            </button>

            <button
              type="submit"
              disabled={
                isSaving
                || membersLoading
                || !!membersError
                || !assigneeId
                || columns.length === 0
              }
            >
              {isSaving ? 'Ukládání…' : 'Vytvořit úkol'}
            </button>
          </footer>
        </form>
      </section>
    </div>
  )
}
