using System;
using System.Windows;

namespace PersonalHub.Desktop;

public partial class MainWindow : Window
{
    public MainWindow()
    {
        InitializeComponent();

        Loaded += MainWindow_Loaded;
    }

    private async void MainWindow_Loaded(object sender, RoutedEventArgs e)
    {
        try
        {
            await MainWebView.EnsureCoreWebView2Async();

            MainWebView.CoreWebView2.Navigate("http://127.0.0.1:5080/");
        }
        catch (Exception ex)
        {
            MessageBox.Show(
                $"Не удалось открыть интерфейс Personal Hub.\n\n{ex.Message}",
                "Ошибка WebView2",
                MessageBoxButton.OK,
                MessageBoxImage.Error);
        }
    }
}