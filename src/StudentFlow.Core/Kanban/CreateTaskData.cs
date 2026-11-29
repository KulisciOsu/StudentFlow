
namespace StudentFlow.Core.Kanban;

/// <summary>
/// Údaje potřebné pro vložení nového úkolu do databáze.
/// </summary>
public sealed class CreateTaskData
{
    /// <summary>
    /// Projekt, do kterého úkol patří.
    /// </summary>
    public required int ProjectId { get; init; }

    /// <summary>
    /// Cílový sloupec Kanbanu.
    /// </summary>
    public required int ColumnId { get; init; }

    /// <summary>
    /// Název úkolu.
    /// </summary>
    public required string Title { get; init; }

    /// <summary>
    /// Volitelný popis úkolu.
    /// </summary>
    public string? Description { get; init; }

    /// <summary>
    /// ID řešitele.
    /// </summary>
    public required long AssigneeId { get; init; }

    /// <summary>
    /// Priorita úkolu.
    /// </summary>
    public string? Priority { get; init; }

    /// <summary>
    /// Volitelný termín dokončení.
    /// </summary>
    public DateOnly? DueDate { get; init; }
}
