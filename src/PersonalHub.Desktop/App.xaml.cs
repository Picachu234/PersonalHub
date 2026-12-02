using System.Windows;
using PersonalHub.Desktop.Services;

namespace PersonalHub.Desktop;

public partial class App : Application
{
    private ApiServerService? _apiServerService;

    protected override async void OnStartup(StartupEventArgs e)
    {
        base.OnStartup(e);

        try
        {
            _apiServerService = new ApiServerService();
            await _apiServerService.StartAsync();

            var mainWindow = new MainWindow();
            MainWindow = mainWindow;
            mainWindow.Show();
        }
        catch (Exception ex)
        {
            MessageBox.Show(
                $"Не удалось запустить Personal Hub.\n\n{ex.Message}",
                "Ошибка запуска",
                MessageBoxButton.OK,
                MessageBoxImage.Error);

            Shutdown();
        }
    }

    protected override void OnExit(ExitEventArgs e)
    {
        _apiServerService?.DisposeAsync()
            .AsTask()
            .GetAwaiter()
            .GetResult();

        base.OnExit(e);
    }
}