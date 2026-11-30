import type { Task } from '../../models/tasks/TaskTypes'
import { csrfRequest } from '../http/csrfRequest'

/**
 * Ověří data úkolu.
 */
function isTask(value: unknown): value is Task {
  return typeof value === 'object'
    && value !== null
    && 'id' in value
    && typeof value.id === 'number'
    && Number.isInteger(value.id)
    && 'title' in value
    && typeof value.title === 'string'
    && (!('description' in value)
      || value.description === null
      || typeof value.description === 'string')
    && 'columnId' in value
    && typeof value.columnId === 'number'
    && Number.isInteger(value.columnId)
    && 'position' in value
    && typeof value.position === 'number'
    && Number.isInteger(value.position)
    && value.position >= 0
    && 'priority' in value
    && (value.priority === null || ['low', 'medium', 'high'].includes(value.priority as string))
    && 'assignee' in value
    && (!('assigneeId' in value)
      || (typeof value.assigneeId === 'number'
        && Number.isSafeInteger(value.assigneeId)
        && value.assigneeId > 0))
    && typeof value.assignee === 'string'
    && 'dueDate' in value
    && (value.dueDate === null || typeof value.dueDate === 'string')
    && 'isMine' in value
    && typeof value.isMine === 'boolean'
    && 'canMove' in value
    && typeof value.canMove === 'boolean'
}

/**
 * Načte úkoly nástěnky podle ID projektu.
 */
export async function getTasks(
  projectId: number,
  signal?: AbortSignal,
): Promise<Task[]> {
  const response = await fetch(`/api/projects/${projectId}/tasks`, {
    signal,
    credentials: 'same-origin',
  })

  if (!response.ok) {
    throw new Error('Nepodařilo se načíst úkoly.')
  }

  const tasks: unknown = await response.json()

  if (!Array.isArray(tasks) || !tasks.every(isTask)) {
    throw new Error('Neplatná odpověď API.')
  }

  return tasks
}

/**
 * Uloží nový sloupec a pozici úkolu v konkrétním projektu; požadavek nese CSRF token.
 */
export async function saveTaskMove(
  projectId: number,
  taskId: number,
  columnId: number,
  position: number,
): Promise<void> {
  const response = await csrfRequest(
    'PUT',
    `/api/projects/${projectId}/tasks/${taskId}/position`,
    { columnId, position },
  )

  if (!response.ok) {
    throw new Error('Nepodařilo se uložit přesun úkolu.')
  }
}