namespace StudentFlow.Core.Kanban;

/// <summary>
/// Přístup k datům nástěnky.
/// </summary>
public interface IKanbanBoardRepository
{
    /// <summary>
    /// Vrátí projekt, nebo null, pokud neexistuje.
    /// </summary>
    /// <param name="projectId">Identifikátor projektu.</param>
    /// <returns>Projekt, nebo null.</returns>
    Task<KanbanProjectDto?> GetProjectAsync(int projectId);

    /// <summary>
    /// Vrátí sloupce projektu v zobrazovaném pořadí.
    /// </summary>
    /// <param name="projectId">Identifikátor projektu.</param>
    /// <returns>Sloupce projektu.</returns>
    Task<List<KanbanBoardColumnDto>> GetColumnsAsync(int projectId);

    /// <summary>
    /// Vrátí sloupec, nebo null, pokud neexistuje.
    /// </summary>
    /// <param name="columnId">Identifikátor sloupce.</param>
    /// <returns>Sloupec, nebo null.</returns>
    Task<KanbanBoardColumnDto?> GetColumnAsync(int columnId);

    /// <summary>
    /// Vrátí úkoly projektu.
    /// </summary>
    /// <param name="projectId">Identifikátor projektu.</param>
    /// <returns>Úkoly projektu.</returns>
    Task<List<KanbanBoardTaskDto>> GetTasksAsync(int projectId);

    /// <summary>
    /// Vrátí úkol, nebo null, pokud neexistuje.
    /// </summary>
    /// <param name="taskId">Identifikátor úkolu.</param>
    /// <returns>Úkol, nebo null.</returns>
    Task<KanbanBoardTaskDto?> GetTaskAsync(int taskId);

    /// <summary>
    /// Vytvoří nový úkol v projektu a vrátí jeho ID.
    /// </summary>
    /// <param name="data">Údaje nového úkolu.</param>
    /// <returns>Identifikátor vytvořeného úkolu.</returns>
    Task<int> CreateTaskAsync(CreateTaskData data);

    /// <summary>
    /// Aktualizuje údaje existujícího úkolu.
    /// </summary>
    /// <param name="data">Nové údaje úkolu.</param>
    /// <returns>True, pokud byl úkol nalezen a aktualizován.</returns>
    Task<bool> UpdateTaskAsync(UpdateTaskData data);

    /// <summary>
    /// Smaže úkol konkrétního projektu.
    /// </summary>
    /// <param name="projectId">ID projektu.</param>
    /// <param name="taskId">ID úkolu.</param>
    /// <returns>True, pokud byl úkol smazán.</returns>
    Task<bool> DeleteTaskAsync(int projectId, int taskId);

    /// <summary>
    /// Vrátí členství uživatele v projektu.
    /// </summary>
    /// <param name="projectId">Identifikátor projektu.</param>
    /// <param name="userId">Identifikátor uživatele.</param>
    /// <returns>True pro vedoucího, false pro člena, null pokud uživatel není členem.</returns>
    Task<bool?> GetMembershipAsync(int projectId, long userId);

    /// <summary>
    /// Uloží sloupce a pozice úkolů projektu.
    /// </summary>
    /// <param name="projectId">Identifikátor projektu.</param>
    /// <param name="tasks">Úkoly projektu po změně.</param>
    Task SaveTasksAsync(int projectId, List<KanbanBoardTaskDto> tasks);
}
