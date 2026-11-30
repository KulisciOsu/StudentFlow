
namespace StudentFlow.Core.Kanban;

/// <summary>
/// Údaje pro aktualizaci existujícího úkolu.
/// </summary>
public sealed class UpdateTaskData
{
    public required int TaskId { get; init; }

    public required int ProjectId { get; init; }

    public required string Title { get; init; }

    public string? Description { get; init; }

    public required long AssigneeId { get; init; }

    public string? Priority { get; init; }

    public DateOnly? DueDate { get; init; }
}
