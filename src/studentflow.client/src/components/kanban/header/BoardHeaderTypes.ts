import type { HomeLink, NavigateTo } from '../../../models/navigation/NavigationTypes'
import type { Project } from '../../../models/projects/ProjectTypes'
import type { Column } from '../../../models/columns/ColumnTypes'

/// <summary>
/// Vstupní parametry hlavičky nástěnky.
/// </summary>
export interface BoardHeaderProps {
  /// <summary>
  /// Zavolá se po úspěšném vytvoření úkolu.
  /// </summary>
  onTaskCreated: () => void
  
  /// <summary>
  /// Projekt nástěnky.
  /// </summary>
  project: Project

  /// <summary>
  /// Přehled, na který vede drobečková navigace.
  /// </summary>
  home: HomeLink

  /// <summary>
  /// Přechod na jinou stránku aplikace.
  /// </summary>
  onNavigate: NavigateTo

  /// <summary>
  /// Sloupce načtené pro aktuální nástěnku.
  /// </summary>
  columns: Column[]
}
