/// <summary>
/// Priorita úkolu.
/// </summary>
export type TaskPriority = 'low' | 'medium' | 'high'

/// <summary>
/// Úkol nástěnky.
/// </summary>
export interface Task {
  /// <summary>
  /// Identifikátor úkolu.
  /// </summary>
  id: number

  /// <summary>
  /// Název úkolu.
  /// </summary>
  title: string

  /// <summary>
  /// Popis úkolu, null pokud není vyplněný.
  /// </summary>
  description: string | null

  /// <summary>
  /// Identifikátor sloupce.
  /// </summary>
  columnId: number

  /// <summary>
  /// Pozice úkolu ve sloupci od nuly.
  /// </summary>
  position: number

  /// <summary>
  /// Priorita úkolu, pokud je stanovena.
  /// </summary>
  priority: TaskPriority | null

  /// <summary>
  /// Jméno řešitele.
  /// </summary>
  assignee: string

  /// <summary>
  /// ID řešitele pro úpravu úkolu.
  /// </summary>
  assigneeId: number

  /// <summary>
  /// Termín ve formátu RRRR-MM-DD, pokud je stanoven.
  /// </summary>
  dueDate: string | null

  /// <summary>
  /// Určuje, zda je úkol přiřazený přihlášenému uživateli.
  /// </summary>
  isMine: boolean

  /// <summary>
  /// Určuje, zda může přihlášený uživatel úkol přesunout.
  /// </summary>
  canMove: boolean
}
