using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PersonalHub.Infrastructure.Data;

namespace PersonalHub.Api.Controllers;

// Серверная граница файлового менеджера: интерфейс передаёт пути только этим API-методам.
[ApiController]
[Route("api/files")]
public sealed class FilesController(PersonalHubDbContext db) : ControllerBase
{
    // Ограничения не дают одному запросу прочитать чрезмерно большой каталог.
    private const int MaxStatisticsEntries = 100_000;
    private const int MaxDirectoryEntries = 5_000;

    // Возвращает Рабочий стол и доступные диски, с которых начинается навигация.
    [HttpGet("roots")]
    public IActionResult GetRoots()
    {
        var roots = new List<FileSystemEntry>();
        var desktop = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
        if (Directory.Exists(desktop)) roots.Add(Entry(desktop, true));
        if (OperatingSystem.IsWindows())
        {
            foreach (var drive in DriveInfo.GetDrives())
            {
                try { if (drive.IsReady) roots.Add(Entry(drive.RootDirectory.FullName, true)); }
                catch (IOException) { }
                catch (UnauthorizedAccessException) { }
            }
        }
        else
        {
            var home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
            if (Directory.Exists(home) && roots.All(x => x.Path != home)) roots.Add(Entry(home, true));
        }
        return Ok(roots);
    }

    // Показывает содержимое одной папки; путь проверяется до чтения файловой системы.
    [HttpGet("directory")]
    public IActionResult GetDirectory([FromQuery] string? path)
    {
        var target = path;
        if (string.IsNullOrWhiteSpace(target))
            target = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
        if (string.IsNullOrWhiteSpace(target)) target = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);

        try
        {
            target = ValidateDirectory(target);
            var info = new DirectoryInfo(target);
            var entries = new List<FileSystemEntry>();
            var inaccessible = 0;
            var scannedEntries = info.EnumerateFileSystemInfos().Take(MaxDirectoryEntries + 1).ToArray();
            var truncated = scannedEntries.Length > MaxDirectoryEntries;
            foreach (var item in scannedEntries.Take(MaxDirectoryEntries))
            {
                try
                {
                    var isDirectory = (item.Attributes & FileAttributes.Directory) != 0;
                    entries.Add(new(item.Name, item.FullName, isDirectory,
                        isDirectory ? null : ((FileInfo)item).Length,
                        item.LastWriteTimeUtc,
                        (item.Attributes & FileAttributes.ReparsePoint) != 0));
                }
                catch (UnauthorizedAccessException) { inaccessible++; }
                catch (IOException) { inaccessible++; }
            }
            return Ok(new DirectoryListing(target, info.Parent?.FullName, entries
                .OrderByDescending(x => x.IsDirectory).ThenBy(x => x.Name, StringComparer.CurrentCultureIgnoreCase)
                .ToArray(), inaccessible, truncated));
        }
        catch (UnauthorizedAccessException) { return Problem("Нет доступа к этой папке.", statusCode: 403); }
        catch (DirectoryNotFoundException) { return Problem("Папка не найдена или недоступна.", statusCode: 404); }
        catch (IOException) { return Problem("Не удалось прочитать папку. Возможно, она занята или отключена.", statusCode: 400); }
        catch (ArgumentException) { return Problem("Некорректный путь к папке.", statusCode: 400); }
        catch (NotSupportedException) { return Problem("Этот путь не поддерживается.", statusCode: 400); }
    }

    // Читает сохранённую папку статистики; при первом запуске используется Рабочий стол.
    [HttpGet("tracked")]
    public async Task<IActionResult> GetTracked(CancellationToken cancellationToken)
    {
        var path = await db.Database.SqlQueryRaw<string?>("SELECT Path AS Value FROM FileManagerSettings WHERE Id = 1")
            .FirstOrDefaultAsync(cancellationToken);
        path ??= Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
        return Ok(new { path });
    }

    // Сохраняет выбранный путь после серверной проверки его доступности.
    [HttpPut("tracked")]
    public async Task<IActionResult> SetTracked([FromBody] SetTrackedRequest request, CancellationToken cancellationToken)
    {
        try { request.Path = ValidateDirectory(request.Path); }
        catch (UnauthorizedAccessException) { return Problem("Нет доступа к этой папке.", statusCode: 403); }
        catch (Exception ex) when (ex is IOException or ArgumentException or NotSupportedException)
        { return Problem("Выберите существующую доступную папку.", statusCode: 400); }
        await db.Database.ExecuteSqlInterpolatedAsync($"INSERT INTO FileManagerSettings (Id, Path) VALUES (1, {request.Path}) ON CONFLICT(Id) DO UPDATE SET Path = excluded.Path", cancellationToken);
        return Ok(new { path = request.Path });
    }

    // Обходит выбранную папку без перехода по ссылкам и возвращает агрегированные показатели.
    [HttpGet("statistics")]
    public async Task<IActionResult> GetStatistics(CancellationToken cancellationToken)
    {
        var path = await db.Database.SqlQueryRaw<string?>("SELECT Path AS Value FROM FileManagerSettings WHERE Id = 1")
            .FirstOrDefaultAsync(cancellationToken);
        path ??= Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
        if (string.IsNullOrWhiteSpace(path)) return Ok(null);
        try
        {
            path = ValidateDirectory(path);
            long files = 0, folders = 0, bytes = 0;
            var skipped = 0;
            var truncated = false;
            var pending = new Stack<string>(); pending.Push(path);
            var visited = 0;
            while (pending.Count > 0 && visited < MaxStatisticsEntries)
            {
                cancellationToken.ThrowIfCancellationRequested();
                var current = pending.Pop();
                try
                {
                    foreach (var child in Directory.EnumerateFileSystemEntries(current))
                    {
                        if (++visited >= MaxStatisticsEntries) { truncated = true; break; }
                        try
                        {
                            var attributes = System.IO.File.GetAttributes(child);
                            if ((attributes & FileAttributes.ReparsePoint) != 0) { skipped++; continue; }
                            if ((attributes & FileAttributes.Directory) != 0) { folders++; pending.Push(child); }
                            else { files++; bytes += new FileInfo(child).Length; }
                        }
                        catch (UnauthorizedAccessException) { skipped++; }
                        catch (IOException) { skipped++; }
                    }
                }
                catch (UnauthorizedAccessException) { skipped++; }
                catch (IOException) { skipped++; }
            }
            return Ok(new { path, files, folders, bytes, skipped, truncated = truncated || pending.Count > 0 });
        }
        catch (UnauthorizedAccessException) { return Problem("Нет доступа к отслеживаемой папке.", statusCode: 403); }
        catch (DirectoryNotFoundException) { return Problem("Отслеживаемая папка больше не существует.", statusCode: 404); }
        catch (IOException) { return Problem("Не удалось подсчитать содержимое папки.", statusCode: 400); }
    }

    // Нормализует путь, проверяет существование папки и отклоняет ссылки в любом сегменте пути.
    private static string ValidateDirectory(string path)
    {
        if (string.IsNullOrWhiteSpace(path) || path.Length > 1024 || path.IndexOfAny(Path.GetInvalidPathChars()) >= 0)
            throw new ArgumentException("Invalid path");
        var full = Path.GetFullPath(path);
        if (!Directory.Exists(full)) throw new DirectoryNotFoundException();
        var root = Path.GetPathRoot(full)!;
        var current = root;
        var relative = Path.GetRelativePath(root, full);
        if (relative != ".")
        {
            foreach (var segment in relative.Split([Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar], StringSplitOptions.RemoveEmptyEntries))
            {
                current = Path.Combine(current, segment);
                if ((System.IO.File.GetAttributes(current) & FileAttributes.ReparsePoint) != 0)
                    throw new IOException("Symbolic link directories are not followed.");
            }
        }
        if (string.Equals(full, root, OperatingSystem.IsWindows() ? StringComparison.OrdinalIgnoreCase : StringComparison.Ordinal)) return root;
        return full.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
    }

    // Формирует краткую запись для диска или стартовой папки.
    private static FileSystemEntry Entry(string path, bool isDirectory) => new(Path.GetFileName(Path.TrimEndingDirectorySeparator(path)) is { Length: > 0 } name ? name : path, path, isDirectory, null, null, false);

    // Типы ответов API, используемые контроллером и React-клиентом.
    public sealed class SetTrackedRequest { public string Path { get; set; } = ""; }
    public sealed record FileSystemEntry(string Name, string Path, bool IsDirectory, long? Size, DateTime? ModifiedUtc, bool IsLink);
    public sealed record DirectoryListing(string Path, string? ParentPath, FileSystemEntry[] Entries, int InaccessibleEntries, bool Truncated);
}
