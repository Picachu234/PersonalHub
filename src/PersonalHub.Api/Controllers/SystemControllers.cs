using Microsoft.AspNetCore.Mvc;

namespace PersonalHub.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class SystemController : ControllerBase
{
    [HttpGet("status")]
    public IActionResult GetStatus()
    {
        var result = new
        {
            Application = "Personal Hub",
            Status = "Running",
            MachineName = Environment.MachineName,
            OperatingSystem = Environment.OSVersion.VersionString,
            IsWindows = OperatingSystem.IsWindows(),
            ServerTimeUtc = DateTimeOffset.UtcNow,
            ProcessId = Environment.ProcessId
        };

        return Ok(result);
    }
}
