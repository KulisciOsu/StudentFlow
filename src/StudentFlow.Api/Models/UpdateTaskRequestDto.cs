
using System.ComponentModel.DataAnnotations;

namespace StudentFlow.Api.Models;

/// <summary>
/// Údaje pro úpravu existujícího úkolu.
/// </summary>
public sealed class UpdateTaskRequestDto
{
    [Required]
    [MaxLength(200)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string? Description { get; set; }

    [Required]
    public string AssigneeId { get; set; } = string.Empty;

    public string? Priority { get; set; }

    public DateOnly? DueDate { get; set; }
}
