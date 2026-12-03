using Microsoft.AspNetCore.Builder;
using PersonalHub.Api.Controllers;
using PersonalHub.Infrastructure.Extensions;
using Microsoft.EntityFrameworkCore;
using PersonalHub.Infrastructure.Data;

namespace PersonalHub.Api.Hosting;

public static class ApiHost
{
    public static WebApplication Create(string[] args, string? url = null)
    {
        var webRootPath = Path.Combine(
            AppContext.BaseDirectory,
            "wwwroot"
        );

        var builder = WebApplication.CreateBuilder(
            new WebApplicationOptions
            {
                Args = args,
                WebRootPath = Directory.Exists(webRootPath)
                    ? webRootPath
                    : null
            }
        );
        var databaseDirectory = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "PersonalHub",
            "Database"
            );

        Directory.CreateDirectory(databaseDirectory);

        var databasePath = Path.Combine(databaseDirectory, "personalhub.db");

        builder.Services.AddInfrastructure(databasePath);

        if (!string.IsNullOrWhiteSpace(url))
        {
            builder.WebHost.UseUrls(url);
        }

        builder.Services
            .AddControllers()
            .AddApplicationPart(typeof(SystemController).Assembly);

        builder.Services.AddOpenApi();

        var app = builder.Build();

        using (var scope = app.Services.CreateScope())
        {
            var dbContext = scope.ServiceProvider
                .GetRequiredService<PersonalHubDbContext>();

            dbContext.Database.Migrate();
            dbContext.Database.ExecuteSqlRaw("CREATE TABLE IF NOT EXISTS FileManagerSettings (Id INTEGER NOT NULL PRIMARY KEY, Path TEXT NULL)");
        }

        if (app.Environment.IsDevelopment())
        {
            app.MapOpenApi();
        }

        // Отдаём index.html для корневого адреса и статические файлы React.
        app.UseDefaultFiles();
        app.UseStaticFiles();

        app.MapControllers();

        // Для адресов клиентского React-приложения отдаём index.html.
        app.MapFallbackToFile("index.html");

        return app;
    }
}
