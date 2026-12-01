
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useAuth } from '../../../auth/AuthContext'
import type { ProjectMember } from '../../../models/projects/ProjectMemberTypes'
import type { Task, TaskPriority } from '../../../models/tasks/TaskTypes'
import { getProjectMembers } from '../../../services/projects/projectMembersApi'
import { updateTask } from '../../../services/tasks/updateTaskApi'
import '../form/TaskForm.scss'
import { todayPragueDate } from '../../projects/create/projectDate'

type TaskEditFormProps = {
  projectId: number
  task: Task
  isLeader: boolean
  onCancel: () => void
  onSaved: () => void
}

export function TaskEditForm({
  projectId,
  task,
  isLeader,
  onCancel,
  onSaved,
}: TaskEditFormProps) {
  const { state: authState } = useAuth()

  const currentUserId =
    authState.status === 'authenticated'
      ? authState.identity.user.id
      : ''

  const [title, setTitle] = useState(task.title)
  const [description, setDescription] = useState(task.description ?? '')
  const [priority, setPriority] = useState<TaskPriority | null>(task.priority)
  const [dueDate, setDueDate] = useState(task.dueDate ?? '')
  const [today] = useState(() => todayPragueDate())
  const [assigneeId, setAssigneeId] = useState(
    isLeader ? String(task.assigneeId ?? '') : currentUserId,
  )

  const [members, setMembers] = useState<ProjectMember[]>([])
  const [membersLoading, setMembersLoading] = useState(true)
  const [membersError, setMembersError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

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
          setMembersError('Nepodařilo se načíst členy týmu.')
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

  const validAssignee = availableAssignees.some(
    (member) => member.userId === assigneeId,
  )

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isSaving || membersLoading || !validAssignee) return

    const trimmedTitle = title.trim()

    if (!trimmedTitle) {
      setSaveError('Vyplň název úkolu.')
      return
    }

    if (
      dueDate &&
      dueDate < today &&
      dueDate !== (task.dueDate ?? '')
    ) {
      setSaveError('Termín úkolu nesmí být v minulosti.')
      return
    }

    setSaveError('')
    setIsSaving(true)

    try {
      await updateTask(projectId, task.id, {
        title: trimmedTitle,
        description: description.trim() || null,
        assigneeId,
        priority,
        dueDate: dueDate || null,
      })

      onSaved()
    } catch (error) {
      setSaveError(
        error instanceof TypeError
          ? 'Nepodařilo se připojit k serveru. Zkuste to znovu.'
          : error instanceof Error
            ? error.message
            : 'Změny úkolu se nepodařilo uložit.',
      )
      setIsSaving(false)
    }
  }

  return (
    <form
      onSubmit={(event) => void handleSubmit(event)}
      aria-label="Úprava úkolu"
    >
      <div className="task-detail__body">
        <div className="task-form__field">
          <label htmlFor="edit-task-title">Název úkolu *</label>
          <input
            id="edit-task-title"
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={200}
            required
            disabled={isSaving}
          />
        </div>

        <div className="task-form__field">
          <label htmlFor="edit-task-description">Popis</label>
          <textarea
            id="edit-task-description"
            rows={4}
            maxLength={1000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            disabled={isSaving}
          />
        </div>

        <div className="task-form__row">
          <div className="task-form__field">
            <label htmlFor="edit-task-assignee">Řešitel</label>

            <select
              id="edit-task-assignee"
              value={assigneeId}
              onChange={(event) => setAssigneeId(event.target.value)}
              disabled={
                isSaving
                || membersLoading
                || !!membersError
                || !isLeader
              }
              required
            >
              {membersLoading ? (
                <option value="">Načítání členů…</option>
              ) : availableAssignees.length === 0 ? (
                <option value="">Žádný dostupný řešitel</option>
              ) : (
                availableAssignees.map((member) => (
                  <option key={member.userId} value={member.userId}>
                    {member.displayName}
                  </option>
                ))
              )}
            </select>

            {!isLeader && (
              <small>Úkol můžeš ponechat přiřazený pouze sobě.</small>
            )}
          </div>

          <div className="task-form__field">
            <label htmlFor="edit-task-date">Termín</label>
            <input
              id="edit-task-date"
              type="date"
              value={dueDate}
              min={today}
              onChange={(event) => setDueDate(event.target.value)}
              disabled={isSaving}
            />
          </div>
        </div>

        <div className="task-form__field">
          <label id="edit-task-priority-label">Priorita</label>

          <div
            className="task-form__priorities"
            role="group"
            aria-labelledby="edit-task-priority-label"
          >
            {([
              { value: null, label: 'Bez priority' },
              { value: 'low', label: 'Nízká' },
              { value: 'medium', label: 'Střední' },
              { value: 'high', label: 'Vysoká' },
            ] as const).map((option) => (
              <button
                key={option.value ?? 'none'}
                type="button"
                className={priority === option.value ? 'is-active' : ''}
                aria-pressed={priority === option.value}
                onClick={() => setPriority(option.value)}
                disabled={isSaving}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {membersError && (
          <p role="alert" className="task-form__error">
            {membersError}
          </p>
        )}

        {saveError && (
          <p role="alert" className="task-form__error">
            {saveError}
          </p>
        )}
      </div>

      <footer className="task-detail__footer">
        <button
          type="button"
          onClick={onCancel}
          disabled={isSaving}
          className="task-edit__cancel"
        >
          Zrušit
        </button>

        <button
          className="task-edit__save"
          type="submit"
          formNoValidate={
          Boolean(dueDate) &&
          dueDate === (task.dueDate ?? '') &&
          dueDate < today
          }
          disabled={
            isSaving
            || membersLoading
            || !!membersError
            || !validAssignee
          }
        >
          {isSaving ? 'Ukládání…' : 'Uložit změny'}
        </button>
      </footer>
    </form>
  )
}
