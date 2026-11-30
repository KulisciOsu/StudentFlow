
import type { TaskPriority } from '../../models/tasks/TaskTypes'
import { csrfRequest } from '../http/csrfRequest'

/**
 * Údaje pro aktualizaci existujícího úkolu.
 */
export type UpdateTaskRequest = {
  title: string
  description: string | null
  assigneeId: string
  priority: TaskPriority | null
  dueDate: string | null
}

/**
 * Uloží změny úkolu přes API.
 */
export async function updateTask(
  projectId: number,
  taskId: number,
  data: UpdateTaskRequest,
): Promise<void> {
  const response = await csrfRequest(
    'PUT',
    `/api/projects/${projectId}/tasks/${taskId}`,
    data,
  )

  if (!response.ok) {
    if (response.status === 403) {
      throw new Error('Nemáte oprávnění upravit tento úkol.')
    }

    if (response.status === 404) {
      throw new Error('Úkol již neexistuje.')
    }

    if (response.status === 400) {
      throw new Error('Zkontrolujte zadané údaje úkolu.')
    }

    throw new Error('Změny úkolu se nepodařilo uložit.')
  }
}
