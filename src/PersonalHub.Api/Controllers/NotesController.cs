
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PersonalHub.Core.Entities;
using PersonalHub.Infrastructure.Data;

namespace PersonalHub.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class NotesController : ControllerBase
{
    private readonly PersonalHubDbContext _dbContext;

    public NotesController(PersonalHubDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    // Получить все заметки
    [HttpGet]
    public async Task<ActionResult<List<Note>>> GetAll()
    {
        var notes = await _dbContext.Notes
            .OrderByDescending(note => note.UpdatedAt)
            .ToListAsync();

        return Ok(notes);
    }

    // Получить одну заметку
    [HttpGet("{id:guid}")]
    public async Task<ActionResult<Note>> GetById(Guid id)
    {
        var note = await _dbContext.Notes.FindAsync(id);

        if (note is null)
            return NotFound();

        return Ok(note);
    }

    // Создать заметку
    [HttpPost]
    public async Task<ActionResult<Note>> Create(
        [FromBody] CreateNoteRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Title))
            return BadRequest("Заголовок не может быть пустым.");

        if (request.Title.Trim().Length > 200)
            return BadRequest("Заголовок не должен превышать 200 символов.");

        var now = DateTime.UtcNow;

        var note = new Note
        {
            Title = request.Title.Trim(),
            Content = request.Content ?? string.Empty,
            CreatedAt = now,
            UpdatedAt = now
        };

        // Сохраняем только после валидации, чтобы не записывать неполные заметки.
        _dbContext.Notes.Add(note);
        await _dbContext.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetById),
            new { id = note.Id },
            note
        );
    }

    // Изменить заметку
    [HttpPut("{id:guid}")]
    public async Task<ActionResult<Note>> Update(
        Guid id,
        [FromBody] UpdateNoteRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Title))
            return BadRequest("Заголовок не может быть пустым.");

        if (request.Title.Trim().Length > 200)
            return BadRequest("Заголовок не должен превышать 200 символов.");

        var note = await _dbContext.Notes.FindAsync(id);

        if (note is null)
            return NotFound();

        note.Title = request.Title.Trim();
        note.Content = request.Content ?? string.Empty;
        note.UpdatedAt = DateTime.UtcNow;

        await _dbContext.SaveChangesAsync();

        return Ok(note);
    }

    // Удалить заметку
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id)
    {
        var note = await _dbContext.Notes.FindAsync(id);

        if (note is null)
            return NotFound();

        _dbContext.Notes.Remove(note);
        await _dbContext.SaveChangesAsync();

        return NoContent();
    }
}

public record CreateNoteRequest(string Title, string? Content);

public record UpdateNoteRequest(string Title, string? Content);
