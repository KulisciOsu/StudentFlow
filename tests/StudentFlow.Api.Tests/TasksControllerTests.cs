using Microsoft.AspNetCore.Mvc;
using StudentFlow.Api.Controllers;
using StudentFlow.Api.Models;

namespace StudentFlow.Api.Tests;

/// <summary>
/// Testy controlleru úkolů.
/// </summary>
public class TasksControllerTests
{
    /// <summary>
    /// Nelze vytvořit úkol s termínem v minulosti.
    /// </summary>
    [Fact]
    public async Task Create_PastDueDate_ReturnsBadRequest()
    {
        var repository = new FakeKanbanBoardRepository();
        var controller = TestUsers.SignIn(
            new TasksController(repository),
            TestUsers.Leader
        );

        var request = new CreateTaskRequestDto
        {
            Title = "Úkol s prošlým termínem",
            AssigneeId = TestUsers.Member.ToString(),
            ColumnId = 1,
            Priority = "medium",
            DueDate = DateOnly.FromDateTime(
                TimeZoneInfo.ConvertTimeFromUtc(
                    DateTime.UtcNow,
                    TimeZoneInfo.FindSystemTimeZoneById("Europe/Prague")
                )
            ).AddDays(-1),
        };

        var result = await controller.Create(1, request);

        Assert.IsType<BadRequestObjectResult>(result);

        var tasks = await repository.GetTasksAsync(1);
        Assert.DoesNotContain(
            tasks,
            task => task.Title == "Úkol s prošlým termínem"
        );
    }

    /// <summary>
    /// Nelze změnit termín úkolu na datum v minulosti.
    /// </summary>
    [Fact]
    public async Task Update_NewPastDueDate_ReturnsBadRequest()
    {
        var repository = new FakeKanbanBoardRepository();
        var controller = TestUsers.SignIn(
            new TasksController(repository),
            TestUsers.Member
        );

        // Úkol 4 patří přihlášenému členovi.
        var originalTask = await repository.GetTaskAsync(4);
        Assert.NotNull(originalTask);

        var today = DateOnly.FromDateTime(
            TimeZoneInfo.ConvertTimeFromUtc(
                DateTime.UtcNow,
                TimeZoneInfo.FindSystemTimeZoneById("Europe/Prague")
            )
        );

        var invalidDate = today.AddDays(-1);

        // Test musí změnit původní termín na jiné prošlé datum.
        if (invalidDate == originalTask.DueDate)
        {
            invalidDate = today.AddDays(-2);
        }

        var request = new UpdateTaskRequestDto
        {
            Title = "Nepovolená změna termínu",
            AssigneeId = TestUsers.Member.ToString(),
            Priority = "medium",
            DueDate = invalidDate,
        };

        var result = await controller.Update(1, 4, request);

        Assert.IsType<BadRequestObjectResult>(result);

        var taskAfter = await repository.GetTaskAsync(4);
        Assert.NotNull(taskAfter);
        Assert.Equal(originalTask.Title, taskAfter.Title);
        Assert.Equal(originalTask.DueDate, taskAfter.DueDate);
    }

    /// <summary>
    /// Úkol s prošlým termínem lze upravit, pokud termín zůstane beze změny.
    /// </summary>
    [Fact]
    public async Task Update_UnchangedPastDueDate_IsAllowed()
    {
        var repository = new FakeKanbanBoardRepository();
        var controller = TestUsers.SignIn(
            new TasksController(repository),
            TestUsers.Member
        );

        // Úkol 4 patří přihlášenému členovi.
        var originalTask = await repository.GetTaskAsync(4);
        Assert.NotNull(originalTask);

        var today = DateOnly.FromDateTime(
            TimeZoneInfo.ConvertTimeFromUtc(
                DateTime.UtcNow,
                TimeZoneInfo.FindSystemTimeZoneById("Europe/Prague")
            )
        );

        // Test předpokládá, že úkol 4 má prošlý termín.
        Assert.NotNull(originalTask.DueDate);
        Assert.True(originalTask.DueDate < today);

        var request = new UpdateTaskRequestDto
        {
            Title = "Upravený starší úkol",
            Description = "Popis upraven bez změny termínu",
            AssigneeId = TestUsers.Member.ToString(),
            Priority = originalTask.Priority,
            DueDate = originalTask.DueDate,
        };

        var result = await controller.Update(1, 4, request);

        Assert.IsType<NoContentResult>(result);

        var updatedTask = await repository.GetTaskAsync(4);
        Assert.NotNull(updatedTask);
        Assert.Equal("Upravený starší úkol", updatedTask.Title);
        Assert.Equal(request.Description, updatedTask.Description);
        Assert.Equal(originalTask.DueDate, updatedTask.DueDate);
    }

    /// <summary>
    /// Člen smí smazat vlastní úkol, ale cizí úkol smazat nesmí.
    /// </summary>
    [Fact]
    public async Task Delete_Member_CanDeleteOnlyOwnTask()
    {
        var repository = new FakeKanbanBoardRepository();
        var controller = TestUsers.SignIn(
            new TasksController(repository),
            TestUsers.Member
        );

        // Úkol 4 patří členovi s ID 2.
        var ownResult = await controller.Delete(1, 4);

        Assert.IsType<NoContentResult>(ownResult);
        Assert.Null(await repository.GetTaskAsync(4));

        // Úkol 2 patří jinému členovi.
        var foreignResult = await controller.Delete(1, 2);

        Assert.IsType<ForbidResult>(foreignResult);
        Assert.NotNull(await repository.GetTaskAsync(2));

        // Po smazání musejí pozice ve sloupci zůstat souvislé.
        var tasks = await repository.GetTasksAsync(1);
        var positions = tasks
            .Where(task => task.ColumnId == 2)
            .Select(task => task.Position)
            .Order()
            .ToArray();

        Assert.Equal(new[] { 0, 1 }, positions);
    }

    /// <summary>
    /// Člen může upravit vlastní úkol, ale nesmí upravit cizí.
    /// </summary>
    [Fact]
    public async Task Update_Member_CanEditOnlyOwnTask()
    {
        var repository = new FakeKanbanBoardRepository();
        var controller = TestUsers.SignIn(
            new TasksController(repository),
            TestUsers.Member
        );

        // Úkol 4 patří členovi s ID 2.
        var ownRequest = new UpdateTaskRequestDto
        {
            Title = "Upravený název úkolu",
            Description = "Nový popis",
            AssigneeId = TestUsers.Member.ToString(),
            Priority = "high",
            DueDate = new DateOnly(2026, 12, 15),
        };

        var ownResult = await controller.Update(1, 4, ownRequest);
        var updatedTask = await repository.GetTaskAsync(4);

        Assert.IsType<NoContentResult>(ownResult);
        Assert.NotNull(updatedTask);
        Assert.Equal("Upravený název úkolu", updatedTask.Title);
        Assert.Equal("Nový popis", updatedTask.Description);
        Assert.Equal("high", updatedTask.Priority);
        Assert.Equal(new DateOnly(2026, 12, 15), updatedTask.DueDate);

        // Úkol 2 patří jinému členovi.
        var foreignRequest = new UpdateTaskRequestDto
        {
            Title = "Nepovolená úprava",
            AssigneeId = TestUsers.Member.ToString(),
            Priority = "medium",
        };

        var foreignResult = await controller.Update(1, 2, foreignRequest);

        Assert.IsType<ForbidResult>(foreignResult);
        Assert.NotEqual(
            "Nepovolená úprava",
            (await repository.GetTaskAsync(2))!.Title
        );
    }

    /// <summary>
    /// Ověří, že vedoucí může vytvořit úkol pro člena svého projektu.
    /// </summary>
    [Fact]
    public async Task Create_Leader_CreatesTaskForTeamMember()
    {
        var repository = new FakeKanbanBoardRepository();
        var controller = TestUsers.SignIn(
            new TasksController(repository),
            TestUsers.Leader
        );

        var request = new CreateTaskRequestDto
        {
            Title = "Nový testovací úkol",
            Description = "Popis nového úkolu",
            AssigneeId = TestUsers.Member.ToString(),
            ColumnId = 1,
            Priority = "medium",
            DueDate = DateOnly.FromDateTime(
                TimeZoneInfo.ConvertTimeFromUtc(
                    DateTime.UtcNow,
                    TimeZoneInfo.FindSystemTimeZoneById("Europe/Prague")
                )
            ).AddDays(7),
        };

        var result = await controller.Create(1, request);
        var created = Assert.IsType<ObjectResult>(result);

        Assert.Equal(201, created.StatusCode);

        var tasks = await repository.GetTasksAsync(1);
        var task = Assert.Single(
            tasks,
            item => item.Title == "Nový testovací úkol"
        );

        Assert.Equal(1, task.ColumnId);
        Assert.Equal(TestUsers.Member, task.AssigneeId);
        Assert.Equal("medium", task.Priority);
        Assert.Equal(request.DueDate, task.DueDate);
    }

    /// <summary>
    /// Člen může vytvořit úkol pro sebe, ale ne pro jiného člena týmu.
    /// </summary>
    [Fact]
    public async Task Create_Member_CanAssignOnlySelf()
    {
        var repository = new FakeKanbanBoardRepository();
        var controller = TestUsers.SignIn(
            new TasksController(repository),
            TestUsers.Member
        );

        var ownRequest = new CreateTaskRequestDto
        {
            Title = "Můj nový úkol",
            AssigneeId = TestUsers.Member.ToString(),
            ColumnId = 1,
            Priority = "medium",
        };

        var ownResult = await controller.Create(1, ownRequest);
        var created = Assert.IsType<ObjectResult>(ownResult);

        Assert.Equal(201, created.StatusCode);

        var foreignRequest = new CreateTaskRequestDto
        {
            Title = "Cizí nový úkol",
            AssigneeId = TestUsers.Leader.ToString(),
            ColumnId = 1,
            Priority = "high",
        };

        var foreignResult = await controller.Create(1, foreignRequest);

        Assert.IsType<ForbidResult>(foreignResult);

        var tasks = await repository.GetTasksAsync(1);

        Assert.Contains(tasks, task => task.Title == "Můj nový úkol");
        Assert.DoesNotContain(tasks, task => task.Title == "Cizí nový úkol");
    }

    /// <summary>
    /// Vyučující nesmí vytvářet úkoly.
    /// </summary>
    [Fact]
    public async Task Create_Teacher_ReturnsForbidden()
    {
        var repository = new FakeKanbanBoardRepository();
        var controller = TestUsers.SignIn(
            new TasksController(repository),
            TestUsers.Teacher
        );

        var request = new CreateTaskRequestDto
        {
            Title = "Nepovolený úkol",
            AssigneeId = TestUsers.Member.ToString(),
            ColumnId = 1,
            Priority = "medium",
        };

        var result = await controller.Create(1, request);

        Assert.IsType<ForbidResult>(result);

        var tasks = await repository.GetTasksAsync(1);

        Assert.DoesNotContain(
            tasks,
            task => task.Title == "Nepovolený úkol"
        );
    }

    /// <summary>
    /// API odmítne úkol s názvem tvořeným pouze mezerami.
    /// </summary>
    [Fact]
    public async Task Create_WhitespaceTitle_ReturnsBadRequest()
    {
        var repository = new FakeKanbanBoardRepository();
        var controller = TestUsers.SignIn(
            new TasksController(repository),
            TestUsers.Leader
        );

        var request = new CreateTaskRequestDto
        {
            Title = "   ",
            AssigneeId = TestUsers.Member.ToString(),
            ColumnId = 1,
            Priority = "medium",
        };

        var result = await controller.Create(1, request);

        Assert.IsType<BadRequestObjectResult>(result);

        var tasks = await repository.GetTasksAsync(1);

        Assert.DoesNotContain(
            tasks,
            task => task.Title == "   "
        );
    }

    /// <summary>
    /// API odmítne přiřazení úkolu uživateli mimo projekt.
    /// </summary>
    [Fact]
    public async Task Create_AssigneeOutsideProject_ReturnsBadRequest()
    {
        var repository = new FakeKanbanBoardRepository();
        var controller = TestUsers.SignIn(
            new TasksController(repository),
            TestUsers.Leader
        );

        var request = new CreateTaskRequestDto
        {
            Title = "Úkol pro cizího uživatele",
            AssigneeId = TestUsers.Outsider.ToString(),
            ColumnId = 1,
            Priority = "medium",
        };

        var result = await controller.Create(1, request);

        Assert.IsType<BadRequestObjectResult>(result);

        var tasks = await repository.GetTasksAsync(1);

        Assert.DoesNotContain(
            tasks,
            task => task.Title == "Úkol pro cizího uživatele"
        );
    }

    /// <summary>
    /// API odmítne vytvoření úkolu ve sloupci jiného projektu.
    /// </summary>
    [Fact]
    public async Task Create_ColumnFromOtherProject_ReturnsBadRequest()
    {
        var repository = new FakeKanbanBoardRepository();
        var controller = TestUsers.SignIn(
            new TasksController(repository),
            TestUsers.Leader
        );

        var request = new CreateTaskRequestDto
        {
            Title = "Úkol v cizím sloupci",
            AssigneeId = TestUsers.Member.ToString(),
            ColumnId = 5,
            Priority = "medium",
        };

        var result = await controller.Create(1, request);

        Assert.IsType<BadRequestObjectResult>(result);

        var tasks = await repository.GetTasksAsync(1);
        Assert.DoesNotContain(
            tasks,
            task => task.Title == "Úkol v cizím sloupci"
        );
    }

    /// <summary>
    /// API odmítne neplatnou prioritu úkolu.
    /// </summary>
    [Fact]
    public async Task Create_InvalidPriority_ReturnsBadRequest()
    {
        var repository = new FakeKanbanBoardRepository();
        var controller = TestUsers.SignIn(
            new TasksController(repository),
            TestUsers.Leader
        );

        var request = new CreateTaskRequestDto
        {
            Title = "Úkol s neplatnou prioritou",
            AssigneeId = TestUsers.Member.ToString(),
            ColumnId = 1,
            Priority = "urgent",
        };

        var result = await controller.Create(1, request);

        Assert.IsType<BadRequestObjectResult>(result);

        var tasks = await repository.GetTasksAsync(1);
        Assert.DoesNotContain(
            tasks,
            task => task.Title == "Úkol s neplatnou prioritou"
        );
    }

    /// <summary>
    /// Ověří, že se vrátí jen úkoly daného projektu.
    /// </summary>
    [Fact]
    public async Task Get_ExistingProject_ReturnsProjectTasksOnly()
    {
        var controller = TestUsers.SignIn(new TasksController(new FakeKanbanBoardRepository()), TestUsers.Leader);

        var result = await controller.Get(1);

        Assert.NotNull(result.Value);
        Assert.Equal(10, result.Value.Count);
        Assert.All(result.Value, task => Assert.Equal(1, task.ProjectId));
    }

    /// <summary>
    /// Ověří, že neexistující projekt vrátí 404.
    /// </summary>
    [Fact]
    public async Task Get_UnknownProject_ReturnsNotFound()
    {
        var controller = TestUsers.SignIn(new TasksController(new FakeKanbanBoardRepository()), TestUsers.Leader);

        var result = await controller.Get(99);

        Assert.IsType<NotFoundResult>(result.Result);
    }

    /// <summary>
    /// Ověří, že platný přesun se uloží.
    /// </summary>
    [Fact]
    public async Task Move_ValidRequest_SavesNewPosition()
    {
        var repository = new FakeKanbanBoardRepository();
        var controller = TestUsers.SignIn(new TasksController(repository), TestUsers.Leader);
        var request = new MoveTaskRequestDto { ColumnId = 3, Position = 0 };

        var result = await controller.Move(1, 2, request);
        var task = await repository.GetTaskAsync(2);

        Assert.IsType<NoContentResult>(result);
        Assert.NotNull(task);
        Assert.Equal(3, task.ColumnId);
        Assert.Equal(0, task.Position);
    }

    /// <summary>
    /// Ověří, že přesun do sloupce jiného projektu vrátí 400.
    /// </summary>
    [Fact]
    public async Task Move_ColumnFromOtherProject_ReturnsBadRequest()
    {
        var controller = TestUsers.SignIn(new TasksController(new FakeKanbanBoardRepository()), TestUsers.Leader);
        var request = new MoveTaskRequestDto { ColumnId = 5, Position = 0 };

        var result = await controller.Move(1, 2, request);

        Assert.IsType<BadRequestObjectResult>(result);
    }

    /// <summary>
    /// Ověří, že záporná pozice vrátí 400.
    /// </summary>
    [Fact]
    public async Task Move_NegativePosition_ReturnsBadRequest()
    {
        var controller = TestUsers.SignIn(new TasksController(new FakeKanbanBoardRepository()), TestUsers.Leader);
        var request = new MoveTaskRequestDto { ColumnId = 2, Position = -1 };

        var result = await controller.Move(1, 2, request);

        Assert.IsType<BadRequestObjectResult>(result);
    }

    /// <summary>
    /// Ověří, že neexistující úkol nebo úkol jiného projektu vrátí 404.
    /// </summary>
    [Fact]
    public async Task Move_UnknownTask_ReturnsNotFound()
    {
        var controller = TestUsers.SignIn(new TasksController(new FakeKanbanBoardRepository()), TestUsers.Leader);
        var request = new MoveTaskRequestDto { ColumnId = 2, Position = 0 };

        var unknownTask = await controller.Move(1, 99, request);
        var otherProjectTask = await controller.Move(1, 11, request);

        Assert.IsType<NotFoundObjectResult>(unknownTask);
        Assert.IsType<NotFoundObjectResult>(otherProjectTask);
    }

    /// <summary>
    /// Ověří, že neexistující sloupec vrátí 404.
    /// </summary>
    [Fact]
    public async Task Move_UnknownColumn_ReturnsNotFound()
    {
        var controller = TestUsers.SignIn(new TasksController(new FakeKanbanBoardRepository()), TestUsers.Leader);
        var request = new MoveTaskRequestDto { ColumnId = 99, Position = 0 };

        var result = await controller.Move(1, 2, request);

        Assert.IsType<NotFoundObjectResult>(result);
    }

    /// <summary>
    /// Ověří, že člen vidí všechny úkoly, ale přesouvat smí jen své.
    /// </summary>
    [Fact]
    public async Task Get_Member_MarksOwnTasksAsMovable()
    {
        var controller = TestUsers.SignIn(new TasksController(new FakeKanbanBoardRepository()), TestUsers.Member);

        var result = await controller.Get(1);

        Assert.Equal(10, result.Value!.Count);
        Assert.Equal(new[] { 4, 9 }, result.Value.Where(task => task.IsMine).Select(task => task.Id).Order());
        Assert.Equal(new[] { 4, 9 }, result.Value.Where(task => task.CanMove).Select(task => task.Id).Order());
    }

    /// <summary>
    /// Ověří, že vyučující nástěnku vidí, ale nesmí přesouvat žádný úkol.
    /// </summary>
    [Fact]
    public async Task Get_Teacher_CannotMoveAnyTask()
    {
        var controller = TestUsers.SignIn(new TasksController(new FakeKanbanBoardRepository()), TestUsers.Teacher);

        var result = await controller.Get(1);

        Assert.Equal(10, result.Value!.Count);
        Assert.All(result.Value, task => Assert.False(task.CanMove));
    }

    /// <summary>
    /// Ověří, že uživatel mimo projekt dostane 403.
    /// </summary>
    [Fact]
    public async Task Get_Outsider_ReturnsForbidden()
    {
        var controller = TestUsers.SignIn(new TasksController(new FakeKanbanBoardRepository()), TestUsers.Outsider);

        var result = await controller.Get(1);

        Assert.IsType<ForbidResult>(result.Result);
    }

    /// <summary>
    /// Ověří, že člen přesune svůj úkol, ale cizí úkol mu API odmítne.
    /// </summary>
    [Fact]
    public async Task Move_Member_MovesOnlyOwnTask()
    {
        var repository = new FakeKanbanBoardRepository();
        var controller = TestUsers.SignIn(new TasksController(repository), TestUsers.Member);
        var request = new MoveTaskRequestDto { ColumnId = 3, Position = 0 };

        var own = await controller.Move(1, 4, request);
        var foreign = await controller.Move(1, 2, request);

        Assert.IsType<NoContentResult>(own);
        Assert.IsType<ForbidResult>(foreign);
        Assert.Equal(1, (await repository.GetTaskAsync(2))!.ColumnId);
    }

    /// <summary>
    /// Ověří, že vyučující ani uživatel mimo projekt nesmí přesouvat.
    /// </summary>
    [Fact]
    public async Task Move_TeacherOrOutsider_ReturnsForbidden()
    {
        var request = new MoveTaskRequestDto { ColumnId = 3, Position = 0 };
        var teacher = TestUsers.SignIn(new TasksController(new FakeKanbanBoardRepository()), TestUsers.Teacher);
        var outsider = TestUsers.SignIn(new TasksController(new FakeKanbanBoardRepository()), TestUsers.Outsider);

        var teacherResult = await teacher.Move(1, 2, request);
        var outsiderResult = await outsider.Move(1, 2, request);

        Assert.IsType<ForbidResult>(teacherResult);
        Assert.IsType<ForbidResult>(outsiderResult);
    }
}
