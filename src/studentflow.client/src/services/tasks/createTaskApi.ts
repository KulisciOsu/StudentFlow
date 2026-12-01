
import type { TaskPriority } from '../../models/tasks/TaskTypes'
import { csrfRequest } from '../http/csrfRequest'

/**
 * Údaje odesílané při vytvoření úkolu.
 */
export type CreateTaskRequest = {
  title: string
  description: string | null
  assigneeId: string
  columnId: number
  priority: TaskPriority | null
  dueDate: string | null
}

/**
 * Vytvoří úkol v projektu a vrátí jeho ID.
 */
export async function createTask(
  projectId: number,
  data: CreateTaskRequest,
): Promise<number> {
  const response = await csrfRequest(
    'POST',
    `/api/projects/${projectId}/tasks`,
    data,
  )

  if (!response.ok) {
    if (response.status === 403) {
      throw new Error('Nemáte oprávnění vytvořit tento úkol.')
    }

    if (response.status === 400) {
      throw new Error('Zkontrolujte zadané údaje úkolu.')
    }

    throw new Error('Úkol se nepodařilo vytvořit.')
  }

  const result: unknown = await response.json()

  if (
    typeof result !== 'object'
    || result === null
    || !('id' in result)
    || typeof result.id !== 'number'
    || !Number.isInteger(result.id)
    || result.id <= 0
  ) {
    throw new Error('Server vrátil neplatnou odpověď.')
  }

  return result.id
}
