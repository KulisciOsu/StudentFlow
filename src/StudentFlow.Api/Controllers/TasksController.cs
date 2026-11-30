using Microsoft.AspNetCore.Mvc;
using StudentFlow.Api.Authentication;
using StudentFlow.Api.Models;
using StudentFlow.Core.Kanban;

namespace StudentFlow.Api.Controllers;

/// <summary>
/// API úkolů nástěnky.
/// </summary>
[ApiController]
[Route("api/projects/{projectId:int}/tasks")]
public class TasksController : ControllerBase
{
    private readonly IKanbanBoardRepository _repository;

    /// <summary>
    /// Vytvoří controller úkolů.
    /// </summary>
    /// <param name="repository">Data nástěnky.</param>
    public TasksController(IKanbanBoardRepository repository)
    {
        _repository = repository;
    }

    /// <summary>
    /// Vrací úkoly nástěnky projektu.
    /// </summary>
    /// <param name="projectId">Identifikátor projektu.</param>
    /// <returns>Seznam úkolů, 404 pokud projekt neexistuje, nebo 403 pokud k němu uživatel nemá přístup.</returns>
    [HttpGet]
    public async Task<ActionResult<List<KanbanBoardTaskDto>>> Get(int projectId)
    {
        var project = await _repository.GetProjectAsync(projectId);

        if (project is null)
        {
            return NotFound();
        }

        var role = await BoardAccess.GetRoleAsync(_repository, User, projectId);

        if (!BoardPermissions.CanView(role))
        {
            return Forbid();
        }

        var userId = BoardAccess.GetUserId(User);
        var tasks = await _repository.GetTasksAsync(projectId);

        foreach (var task in tasks)
        {
            task.IsMine = task.AssigneeId == userId;
            task.CanMove = BoardPermissions.CanMove(role, userId, task);
        }

        return tasks;
    }

    /// <summary>
    /// Vytvoří nový úkol v projektu.
    /// </summary>
    [HttpPost]
    [ServiceFilter(typeof(CsrfValidationFilter))]
    public async Task<IActionResult> Create(int projectId, CreateTaskRequestDto request)
    {
        var project = await _repository.GetProjectAsync(projectId);

        if (project is null)
        {
            return NotFound();
        }

        var role = await BoardAccess.GetRoleAsync(_repository, User, projectId);

        if (role != ProjectRoleEnum.Leader && role != ProjectRoleEnum.Member)
        {
            return Forbid();
        }

        var title = request.Title?.Trim();

        if (string.IsNullOrWhiteSpace(title) || title.Length > 200)
        {
            return BadRequest(CreateProblem(
                StatusCodes.Status400BadRequest,
                "Název úkolu musí obsahovat 1 až 200 znaků."
            ));
        }

        if (request.Priority is not null
            && request.Priority is not ("low" or "medium" or "high"))
        {
            return BadRequest(CreateProblem(
                StatusCodes.Status400BadRequest,
                "Neplatná priorita úkolu."
            ));
        }

        if (!long.TryParse(request.AssigneeId, out var assigneeId)
            || assigneeId <= 0)
        {
            return BadRequest(CreateProblem(
                StatusCodes.Status400BadRequest,
                "Neplatný identifikátor řešitele."
            ));
        }

        var column = await _repository.GetColumnAsync(request.ColumnId);

        if (column is null || column.ProjectId != projectId)
        {
            return BadRequest(CreateProblem(
                StatusCodes.Status400BadRequest,
                "Sloupec nepatří do projektu."
            ));
        }

        var assigneeMembership =
            await _repository.GetMembershipAsync(projectId, assigneeId);

        if (assigneeMembership is null)
        {
            return BadRequest(CreateProblem(
                StatusCodes.Status400BadRequest,
                "Řešitel není členem projektu."
            ));
        }

        var currentUserId = BoardAccess.GetUserId(User);

        if (role == ProjectRoleEnum.Member && assigneeId != currentUserId)
        {
            return Forbid();
        }

        var today = DateOnly.FromDateTime(
            TimeZoneInfo.ConvertTimeFromUtc(
                DateTime.UtcNow,
                TimeZoneInfo.FindSystemTimeZoneById("Europe/Prague")
            )
        );

        if (request.DueDate is { } dueDate && dueDate < today)
        {
            return BadRequest("Termín úkolu nesmí být v minulosti.");
        }

        var taskId = await _repository.CreateTaskAsync(new CreateTaskData
        {
            ProjectId = projectId,
            ColumnId = request.ColumnId,
            Title = title,
            Description = request.Description,
            AssigneeId = assigneeId,
            Priority = request.Priority,
            DueDate = request.DueDate,
        });

        return StatusCode(StatusCodes.Status201Created, new { id = taskId });
    }

    /// <summary>
    /// Aktualizuje údaje existujícího úkolu.
    /// </summary>
    [HttpPut("{taskId:int}")]
    [ServiceFilter(typeof(CsrfValidationFilter))]
    public async Task<IActionResult> Update(
        int projectId,
        int taskId,
        UpdateTaskRequestDto request)
    {
        var project = await _repository.GetProjectAsync(projectId);

        if (project is null)
        {
            return NotFound();
        }

        var role = await BoardAccess.GetRoleAsync(_repository, User, projectId);

        if (role != ProjectRoleEnum.Leader && role != ProjectRoleEnum.Member)
        {
            return Forbid();
        }

        var task = await _repository.GetTaskAsync(taskId);

        if (task is null || task.ProjectId != projectId)
        {
            return NotFound();
        }

        var currentUserId = BoardAccess.GetUserId(User);

        if (role == ProjectRoleEnum.Member && task.AssigneeId != currentUserId)
        {
            return Forbid();
        }

        var title = request.Title?.Trim();

        if (string.IsNullOrWhiteSpace(title) || title.Length > 200)
        {
            return BadRequest(CreateProblem(
                StatusCodes.Status400BadRequest,
                "Název úkolu musí obsahovat 1 až 200 znaků."
            ));
        }

        if (request.Priority is not null
            && request.Priority is not ("low" or "medium" or "high"))
        {
            return BadRequest(CreateProblem(
                StatusCodes.Status400BadRequest,
                "Neplatná priorita úkolu."
            ));
        }

        if (!long.TryParse(request.AssigneeId, out var assigneeId)
            || assigneeId <= 0)
        {
            return BadRequest(CreateProblem(
                StatusCodes.Status400BadRequest,
                "Neplatný identifikátor řešitele."
            ));
        }

        if (role == ProjectRoleEnum.Member && assigneeId != currentUserId)
        {
            return Forbid();
        }

        var membership = await _repository.GetMembershipAsync(projectId, assigneeId);

        if (membership is null)
        {
            return BadRequest(CreateProblem(
                StatusCodes.Status400BadRequest,
                "Řešitel není členem projektu."
            ));
        }

        var today = DateOnly.FromDateTime(
            TimeZoneInfo.ConvertTimeFromUtc(
                DateTime.UtcNow,
                TimeZoneInfo.FindSystemTimeZoneById("Europe/Prague")
            )
        );

        if (request.DueDate is { } dueDate
            && dueDate < today
            && dueDate != task.DueDate)
        {
            return BadRequest("Termín úkolu nesmí být v minulosti.");
        }

        var updated = await _repository.UpdateTaskAsync(new UpdateTaskData
        {
            TaskId = taskId,
            ProjectId = projectId,
            Title = title,
            Description = request.Description,
            AssigneeId = assigneeId,
            Priority = request.Priority,
            DueDate = request.DueDate,
        });

        return updated ? NoContent() : NotFound();
    }

    /// <summary>
    /// Smaže úkol z projektu.
    /// </summary>
    [HttpDelete("{taskId:int}")]
    [ServiceFilter(typeof(CsrfValidationFilter))]
    public async Task<IActionResult> Delete(int projectId, int taskId)
    {
        var project = await _repository.GetProjectAsync(projectId);

        if (project is null)
        {
            return NotFound();
        }

        var role = await BoardAccess.GetRoleAsync(_repository, User, projectId);

        if (role != ProjectRoleEnum.Leader && role != ProjectRoleEnum.Member)
        {
            return Forbid();
        }

        var task = await _repository.GetTaskAsync(taskId);

        if (task is null || task.ProjectId != projectId)
        {
            return NotFound();
        }

        var currentUserId = BoardAccess.GetUserId(User);

        if (role == ProjectRoleEnum.Member && task.AssigneeId != currentUserId)
        {
            return Forbid();
        }

        var deleted = await _repository.DeleteTaskAsync(projectId, taskId);

        return deleted ? NoContent() : NotFound();
    }

    /// <summary>
    /// Přesune úkol do sloupce na danou pozici a uloží změnu.
    /// </summary>
    /// <param name="projectId">Identifikátor projektu.</param>
    /// <param name="taskId">Identifikátor úkolu.</param>
    /// <param name="request">Cílový sloupec a pozice.</param>
    /// <returns>204 při úspěchu, 400 při neplatném přesunu, 403 bez oprávnění nebo bez platného CSRF tokenu, 404 pokud úkol nebo sloupec neexistuje.</returns>
    [HttpPut("{taskId:int}/position")]
    [ServiceFilter(typeof(CsrfValidationFilter))]
    public async Task<IActionResult> Move(int projectId, int taskId, MoveTaskRequestDto request)
    {
        var role = await BoardAccess.GetRoleAsync(_repository, User, projectId);

        if (!BoardPermissions.CanView(role))
        {
            return Forbid();
        }

        var task = await _repository.GetTaskAsync(taskId);
        var column = await _repository.GetColumnAsync(request.ColumnId);
        var error = TaskMoveRules.Validate(projectId, task, column, request.Position);

        if (error == MoveTaskErrorEnum.TaskNotFound)
        {
            return NotFound(CreateProblem(StatusCodes.Status404NotFound, "Úkol v projektu neexistuje."));
        }

        if (error == MoveTaskErrorEnum.ColumnNotFound)
        {
            return NotFound(CreateProblem(StatusCodes.Status404NotFound, "Cílový sloupec neexistuje."));
        }

        if (error == MoveTaskErrorEnum.DifferentProject)
        {
            return BadRequest(CreateProblem(StatusCodes.Status400BadRequest, "Cílový sloupec nepatří do projektu úkolu."));
        }

        if (error == MoveTaskErrorEnum.InvalidPosition)
        {
            return BadRequest(CreateProblem(StatusCodes.Status400BadRequest, "Pozice nesmí být záporná."));
        }

        if (!BoardPermissions.CanMove(role, BoardAccess.GetUserId(User), task!))
        {
            return Forbid();
        }

        var tasks = await _repository.GetTasksAsync(projectId);
        var movedTasks = TaskMoveRules.Move(tasks, taskId, request.ColumnId, request.Position);

        await _repository.SaveTasksAsync(projectId, movedTasks);

        return NoContent();
    }

    /// <summary>
    /// Vytvoří popis chyby pro odpověď API.
    /// </summary>
    /// <param name="status">HTTP stavový kód.</param>
    /// <param name="title">Popis chyby.</param>
    /// <returns>Popis chyby.</returns>
    private static ProblemDetails CreateProblem(int status, string title)
    {
        return new ProblemDetails
        {
            Status = status,
            Title = title,
        };
    }
}
