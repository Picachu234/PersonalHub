# Personal Hub

Локальное desktop-приложение для Windows, объединяющее персональные инструменты. Сейчас реализованы оболочка приложения и модуль заметок.

## Стек

- WPF и WebView2 — desktop-оболочка.
- ASP.NET Core Web API — локальный API внутри процесса WPF.
- React, TypeScript и Vite — интерфейс.
- Entity Framework Core и SQLite — локальное хранение данных.
- .NET 10.

## Структура

- `src/PersonalHub.Desktop` — WPF-приложение и WebView2.
- `src/PersonalHub.Api` — API и обслуживание frontend.
- `src/PersonalHub.Core` — предметные сущности.
- `src/PersonalHub.Infrastructure` — EF Core, SQLite и миграции.
- `frontend` — React/TypeScript-приложение.
- `docs` — документация и планы модулей.

## Требования для разработки

- Visual Studio 2026 с компонентами .NET Desktop Development и актуальным .NET 10 SDK.
- Node.js 22 и npm.
- WebView2 Runtime для запуска desktop-приложения.

## Сборка и запуск

Сначала соберите frontend, чтобы создать production-файлы в `frontend/dist`:

```powershell
cd frontend
npm ci
npm run build
cd ..
dotnet build PersonalHub.slnx
```

Затем запустите `src/PersonalHub.Desktop` из Visual Studio или командой:

```powershell
dotnet run --project src/PersonalHub.Desktop/PersonalHub.Desktop.csproj
```

WPF запускает API на `http://127.0.0.1:5080` внутри того же процесса и открывает frontend в WebView2. База заметок хранится в `%LOCALAPPDATA%\PersonalHub\Database\personalhub.db`.

Для frontend-разработки:

```powershell
cd frontend
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Vite проксирует `/api` на локальный API. Чтобы работать только в Vite, API должен быть запущен приложением WPF или отдельным профилем запуска API.

## Документы

- [Модуль заметок](docs/notes-module.md)
- [Модуль файлового менеджера](docs/files-module-plan.md)
- [План модуля задач](docs/tasks-module-plan.md)
