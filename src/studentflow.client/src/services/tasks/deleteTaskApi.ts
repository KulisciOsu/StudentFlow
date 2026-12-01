
import { csrfRequest } from '../http/csrfRequest'

/**
 * Smaže úkol v daném projektu.
 */
export async function deleteTask(
  projectId: number,
  taskId: number,
): Promise<void> {
  const response = await csrfRequest(
    'DELETE',
    `/api/projects/${projectId}/tasks/${taskId}`,
  )

  if (!response.ok) {
    if (response.status === 403) {
      throw new Error('Nemáte oprávnění smazat tento úkol.')
    }

    if (response.status === 404) {
      throw new Error('Úkol již neexistuje.')
    }

    throw new Error('Úkol se nepodařilo smazat.')
  }
}
