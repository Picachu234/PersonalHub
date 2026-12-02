using Microsoft.AspNetCore.Builder;
using PersonalHub.Api.Hosting;

namespace PersonalHub.Desktop.Services;

public sealed class ApiServerService : IAsyncDisposable
{
    private WebApplication? _application;

    public async Task StartAsync()
    {
        if (_application is not null)
            return;

        var application = ApiHost.Create(
            [],
            "http://127.0.0.1:5080"
        );

        try
        {
            await application.StartAsync();

            _application = application;

            System.Diagnostics.Debug.WriteLine(
                "Personal Hub API запущен: http://127.0.0.1:5080"
            );
        }
        catch
        {
            await application.DisposeAsync();
            throw;
        }
    }

    public async Task StopAsync()
    {
        if (_application is null)
            return;

        await _application.StopAsync();
        await _application.DisposeAsync();

        _application = null;
    }

    public async ValueTask DisposeAsync()
    {
        await StopAsync();
    }
}