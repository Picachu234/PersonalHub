using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using PersonalHub.Infrastructure.Data;

namespace PersonalHub.Infrastructure.Extensions;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        string databasePath)
    {
        services.AddDbContext<PersonalHubDbContext>(options =>
            options.UseSqlite($"Data Source={databasePath}"));

        return services;
    }
}
