using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace StudentFlow.Api.IntegrationTests;

/// <summary>
/// Ověřuje API nástěnky přes skutečnou HTTP pipeline, přihlášení a databázi s ukázkovým projektem.
/// </summary>
public class BoardApiTests
{
    private const string Password = "TestHeslo1!";

    /// <summary>
    /// Ověří, že nepřihlášený uživatel dostane 401.
    /// </summary>
    [Fact]
    public async Task Board_Anonymous_ReturnsUnauthorized()
    {
        await using var app = await CreateAppAsync();

        var response = await app.Client.GetAsync("/api/projects/1/tasks");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    /// <summary>
    /// Ověří, že člen načte nástěnku, přesune svůj úkol a přesun zůstane uložený, ale cizí úkol přesunout nesmí.
    /// </summary>
    [Fact]
    public async Task Board_Member_MovesOnlyOwnTaskAndMoveIsPersisted()
    {
        await using var app = await CreateAppAsync();
        await SignInAsync(app, "clen@example.test", "STUDENT");
        await app.Database.ExecuteAsync("""
            INSERT INTO project_member (project_id, user_id, is_leader)
            SELECT 1, user_id, FALSE FROM app_user WHERE email = 'clen@example.test';
            UPDATE task SET assignee_id = (SELECT user_id FROM app_user WHERE email = 'clen@example.test') WHERE task_id = 4;
            """);

        var project = await GetJsonAsync(app, "/api/projects/1");
        var tasks = await GetJsonAsync(app, "/api/projects/1/tasks");
        var own = await app.Client.PutAsJsonAsync("/api/projects/1/tasks/4/position", new { columnId = 3, position = 0 });
        var foreign = await app.Client.PutAsJsonAsync("/api/projects/1/tasks/2/position", new { columnId = 3, position = 0 });
        var saved = await GetJsonAsync(app, "/api/projects/1/tasks");

        Assert.False(project.GetProperty("isReadOnly").GetBoolean());
        Assert.Equal(10, tasks.GetArrayLength());
        Assert.Equal(new[] { 4 }, tasks.EnumerateArray().Where(task => task.GetProperty("canMove").GetBoolean()).Select(task => task.GetProperty("id").GetInt32()));
        Assert.Equal(HttpStatusCode.NoContent, own.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, foreign.StatusCode);
        Assert.Equal(3, FindTask(saved, 4).GetProperty("columnId").GetInt32());
        Assert.Equal(1, FindTask(saved, 2).GetProperty("columnId").GetInt32());
    }

    /// <summary>
    /// Ověří, že vedoucí smí přesunout cizí úkol.
    /// </summary>
    [Fact]
    public async Task Board_Leader_MovesForeignTask()
    {
        await using var app = await CreateAppAsync();
        await SignInAsync(app, "vedouci@example.test", "STUDENT");
        await app.Database.ExecuteAsync("""
            UPDATE project_member SET is_leader = FALSE WHERE project_id = 1;
            INSERT INTO project_member (project_id, user_id, is_leader)
            SELECT 1, user_id, TRUE FROM app_user WHERE email = 'vedouci@example.test';
            """);

        var response = await app.Client.PutAsJsonAsync("/api/projects/1/tasks/2/position", new { columnId = 3, position = 0 });

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }

    /// <summary>
    /// Ověří, že vyučující nástěnku vidí jen pro čtení a přesun mu API odmítne.
    /// </summary>
    [Fact]
    public async Task Board_Teacher_IsReadOnly()
    {
        await using var app = await CreateAppAsync();
        await SignInAsync(app, "ucitel@example.test", "TEACHER");

        var project = await GetJsonAsync(app, "/api/projects/1");
        var tasks = await GetJsonAsync(app, "/api/projects/1/tasks");
        var move = await app.Client.PutAsJsonAsync("/api/projects/1/tasks/2/position", new { columnId = 3, position = 0 });

        Assert.True(project.GetProperty("isReadOnly").GetBoolean());
        Assert.All(tasks.EnumerateArray(), task => Assert.False(task.GetProperty("canMove").GetBoolean()));
        Assert.Equal(HttpStatusCode.Forbidden, move.StatusCode);
    }

    /// <summary>
    /// Ověří, že student mimo projekt nástěnku nenačte ani nezmění.
    /// </summary>
    [Fact]
    public async Task Board_Outsider_ReturnsForbidden()
    {
        await using var app = await CreateAppAsync();
        await SignInAsync(app, "mimo@example.test", "STUDENT");

        var project = await app.Client.GetAsync("/api/projects/1");
        var columns = await app.Client.GetAsync("/api/projects/1/columns");
        var tasks = await app.Client.GetAsync("/api/projects/1/tasks");
        var move = await app.Client.PutAsJsonAsync("/api/projects/1/tasks/2/position", new { columnId = 3, position = 0 });

        Assert.Equal(HttpStatusCode.Forbidden, project.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, columns.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, tasks.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, move.StatusCode);
    }

    /// <summary>
    /// Ověří, že přesun bez CSRF tokenu API odmítne a úkol zůstane na místě, i když ho posílá jeho řešitel.
    /// </summary>
    [Fact]
    public async Task Board_MoveWithoutCsrfToken_Returns403CsrfInvalid()
    {
        await using var app = await CreateAppAsync();
        await SignInAsync(app, "clen@example.test", "STUDENT");
        await app.Database.ExecuteAsync("""
            INSERT INTO project_member (project_id, user_id, is_leader)
            SELECT 1, user_id, FALSE FROM app_user WHERE email = 'clen@example.test';
            UPDATE task SET assignee_id = (SELECT user_id FROM app_user WHERE email = 'clen@example.test') WHERE task_id = 4;
            """);
        app.Client.DefaultRequestHeaders.Remove("X-CSRF-TOKEN");

        var move = await app.Client.PutAsJsonAsync("/api/projects/1/tasks/4/position", new { columnId = 3, position = 0 });
        var problem = await move.Content.ReadFromJsonAsync<JsonElement>();
        var saved = await GetJsonAsync(app, "/api/projects/1/tasks");

        Assert.Equal(HttpStatusCode.Forbidden, move.StatusCode);
        Assert.Equal("CSRF_INVALID", problem.GetProperty("code").GetString());
        Assert.NotEqual(3, FindTask(saved, 4).GetProperty("columnId").GetInt32());
    }

    /// <summary>
    /// Ověří, že vytvoření, úprava ani smazání úkolu
    /// neprojdou bez platného CSRF tokenu.
    /// </summary>
    [Theory]
    [InlineData("POST", "/api/projects/1/tasks")]
    [InlineData("PUT", "/api/projects/1/tasks/4")]
    [InlineData("DELETE", "/api/projects/1/tasks/4")]
    public async Task Board_TaskCrudWithoutCsrf_Returns403CsrfInvalid(
        string method,
        string url)
    {
        await using var app = await CreateAppAsync();
        await SignInAsync(app, "clen@example.test", "STUDENT");

        await app.Database.ExecuteAsync("""
            INSERT INTO project_member (project_id, user_id, is_leader)
            SELECT 1, user_id, FALSE
            FROM app_user
            WHERE email = 'clen@example.test';

            UPDATE task
            SET assignee_id = (
                SELECT user_id
                FROM app_user
                WHERE email = 'clen@example.test'
            )
            WHERE task_id = 4;
            """);

        var before = await GetJsonAsync(app, "/api/projects/1/tasks");

        app.Client.DefaultRequestHeaders.Remove("X-CSRF-TOKEN");

        using var request = new HttpRequestMessage(
            new HttpMethod(method),
            url);

        if (method == "POST")
        {
            request.Content = JsonContent.Create(new
            {
                title = "Testovací úkol",
                description = "Test CSRF",
                assigneeId = "1",
                columnId = 1,
                priority = "medium",
                dueDate = (string?)null,
            });
        }
        else if (method == "PUT")
        {
            request.Content = JsonContent.Create(new
            {
                title = "Testovací úkol",
                description = "Test CSRF",
                assigneeId = "1",
                priority = "medium",
                dueDate = (string?)null,
            });
        }

        var response = await app.Client.SendAsync(request);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        var after = await GetJsonAsync(app, "/api/projects/1/tasks");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.Equal("CSRF_INVALID", problem.GetProperty("code").GetString());
        Assert.Equal(before.ToString(), after.ToString());
    }

    /// <summary>
    /// Ověří vytvoření, úpravu a smazání vlastního úkolu přes HTTP a PostgreSQL.
    /// </summary>
    [Fact]
    public async Task Board_Member_CreatesUpdatesAndDeletesOwnTask()
    {
        await using var app = await CreateAppAsync();
        await SignInAsync(app, "crud@example.test", "STUDENT");

        await app.Database.ExecuteAsync("""
            INSERT INTO project_member (project_id, user_id, is_leader)
            SELECT 1, user_id, FALSE
            FROM app_user
            WHERE email = 'crud@example.test';
            """);

        var before = await GetJsonAsync(app, "/api/projects/1/tasks");
        var assigneeId = before.EnumerateArray()
            .First()
            .GetProperty("assigneeId")
            .GetInt64();

        // Použijeme skutečné ID přihlášeného člena z databáze.
        var userTasks = await app.Database.DataSource.OpenConnectionAsync();
        long memberId;

        await using (userTasks)
        {
            await using var command = userTasks.CreateCommand();
            command.CommandText = """
                SELECT user_id FROM app_user WHERE email = 'crud@example.test'
                """;
            memberId = (long)(await command.ExecuteScalarAsync())!;
        }

        var create = await app.Client.PostAsJsonAsync(
            "/api/projects/1/tasks",
            new
            {
                title = "Nový integrační úkol",
                description = "Popis vytvořeného úkolu",
                assigneeId = memberId.ToString(),
                columnId = 1,
                priority = "low",
                dueDate = (string?)null,
            });

        Assert.Equal(HttpStatusCode.Created, create.StatusCode);

        var createdJson = await create.Content.ReadFromJsonAsync<JsonElement>();
        var taskId = createdJson.GetProperty("id").GetInt32();

        var afterCreate = await GetJsonAsync(app, "/api/projects/1/tasks");
        var created = FindTask(afterCreate, taskId);

        Assert.Equal("Nový integrační úkol", created.GetProperty("title").GetString());
        Assert.Equal("Popis vytvořeného úkolu", created.GetProperty("description").GetString());
        Assert.Equal(memberId, created.GetProperty("assigneeId").GetInt64());

        var update = await app.Client.PutAsJsonAsync(
            $"/api/projects/1/tasks/{taskId}",
            new
            {
                title = "Upravený integrační úkol",
                description = "Nový popis",
                assigneeId = memberId.ToString(),
                priority = (string?)null,
                dueDate = (string?)null,
            });

        Assert.Equal(HttpStatusCode.NoContent, update.StatusCode);

        var afterUpdate = await GetJsonAsync(app, "/api/projects/1/tasks");
        var updated = FindTask(afterUpdate, taskId);

        Assert.Equal("Upravený integrační úkol", updated.GetProperty("title").GetString());
        Assert.Equal("Nový popis", updated.GetProperty("description").GetString());
        Assert.Equal(JsonValueKind.Null, updated.GetProperty("priority").ValueKind);

        var delete = await app.Client.DeleteAsync($"/api/projects/1/tasks/{taskId}");

        Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);

        var afterDelete = await GetJsonAsync(app, "/api/projects/1/tasks");

        Assert.DoesNotContain(
            afterDelete.EnumerateArray(),
            task => task.GetProperty("id").GetInt32() == taskId);

        Assert.Equal(before.GetArrayLength(), afterDelete.GetArrayLength());
    }

    /// <summary>
    /// Vytvoří API nad databází s ukázkovým projektem a jeho členy.
    /// </summary>
    private static async Task<RegistrationApp> CreateAppAsync()
    {
        var app = await RegistrationApp.CreateAsync(dashboard: true);

        try
        {
            await app.Database.ApplyMigrationAsync("V005__seed_kanban_demo.sql");
            await app.Database.ApplyMigrationAsync("V20261110_1832__seed_kanban_demo_members.sql");

            return app;
        }
        catch
        {
            await app.DisposeAsync();
            throw;
        }
    }

    /// <summary>
    /// Zaregistruje a přihlásí uživatele.
    /// </summary>
    private static async Task SignInAsync(RegistrationApp app, string email, string accountType)
    {
        await app.SetCsrfAsync();

        var registration = await app.Client.PostAsJsonAsync("/api/auth/register", RegistrationApp.Valid(email, accountType, Password));
        var login = await app.Client.PostAsJsonAsync("/api/auth/login", new { email, password = Password });

        Assert.Equal(HttpStatusCode.Created, registration.StatusCode);
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);

        // Token je vázaný na identitu, po přihlášení je proto potřeba nový.
        await app.SetCsrfAsync();
    }

    /// <summary>
    /// Načte JSON odpověď a ověří stav 200.
    /// </summary>
    private static async Task<JsonElement> GetJsonAsync(RegistrationApp app, string url)
    {
        var response = await app.Client.GetAsync(url);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    /// <summary>
    /// Najde úkol v JSON poli podle identifikátoru.
    /// </summary>
    private static JsonElement FindTask(JsonElement tasks, int id)
    {
        return tasks.EnumerateArray().Single(task => task.GetProperty("id").GetInt32() == id);
    }
}
