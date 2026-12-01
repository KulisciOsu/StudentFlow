
using System.ComponentModel.DataAnnotations;

namespace StudentFlow.Api.Models;

/// <summary>
/// Vstupní údaje pro vytvoření úkolu.
/// </summary>
public sealed class CreateTaskRequestDto
{
    /// <summary>
    /// Název úkolu.
    /// </summary>
    [Required]
    [MaxLength(200)]
    public string Title { get; set; } = string.Empty;

    /// <summary>
    /// Volitelný popis úkolu.
    /// </summary>
    [MaxLength(1000)]
    public string? Description { get; set; }

    /// <summary>
    /// Identifikátor řešitele jako text kvůli přesnosti velkých ID.
    /// </summary>
    [Required]
    public string AssigneeId { get; set; } = string.Empty;

    /// <summary>
    /// Identifikátor cílového sloupce.
    /// </summary>
    [Range(1, int.MaxValue)]
    public int ColumnId { get; set; }

    /// <summary>
    /// Priorita: low, medium nebo high.
    /// </summary>
    public string? Priority { get; set; }

    /// <summary>
    /// Volitelný termín dokončení.
    /// </summary>
    public DateOnly? DueDate { get; set; }
}
