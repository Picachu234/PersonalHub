using Microsoft.EntityFrameworkCore;
using PersonalHub.Core.Entities;
using System.Reflection.Emit;

namespace PersonalHub.Infrastructure.Data;

public class PersonalHubDbContext : DbContext
{
    public PersonalHubDbContext(
        DbContextOptions<PersonalHubDbContext> options)
        : base(options)
    {
    }

    public DbSet<Note> Notes => Set<Note>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Note>(entity =>
        {
            entity.HasKey(note => note.Id);

            entity.Property(note => note.Title)
                .IsRequired()
                .HasMaxLength(200);

            entity.Property(note => note.Content)
                .IsRequired();

            entity.Property(note => note.CreatedAt)
                .IsRequired();

            entity.Property(note => note.UpdatedAt)
                .IsRequired();
        });
    }
}
