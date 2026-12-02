using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace PersonalHub.Infrastructure.Data;

public class PersonalHubDbContextFactory
    : IDesignTimeDbContextFactory<PersonalHubDbContext>
{
    public PersonalHubDbContext CreateDbContext(string[] args)
    {
        var databaseDirectory = Path.Combine(
            Environment.GetFolderPath(
                Environment.SpecialFolder.LocalApplicationData),
            "PersonalHub",
            "Database"
        );

        Directory.CreateDirectory(databaseDirectory);

        var databasePath = Path.Combine(
            databaseDirectory,
            "personalhub.db"
        );

        var options = new DbContextOptionsBuilder<PersonalHubDbContext>()
            .UseSqlite($"Data Source={databasePath}")
            .Options;

        return new PersonalHubDbContext(options);
    }
}
