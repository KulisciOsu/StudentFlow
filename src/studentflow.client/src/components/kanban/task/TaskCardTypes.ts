import type { Task } from '../../../models/tasks/TaskTypes'

/// <summary>
/// Vstupní parametry karty úkolu.
/// </summary>
export interface TaskCardProps {
  /// <summary>
  /// Otevře detail vybraného úkolu.
  /// </summary>
  onOpen?: (taskId: number) => void
  
  /// <summary>
  /// Data úkolu.
  /// </summary>
  task: Task

  /// <summary>
  /// Určuje, zda je úkol ve sloupci hotových úkolů.
  /// </summary>
  isDone: boolean
}
