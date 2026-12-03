
import { useEffect, useState } from "react";
import {
    getSystemStatus,
    type SystemStatus,
} from "./services/systemService";
import {
    getNotes,
    createNote,
    updateNote,
    deleteNote,
    type Note,
} from "./services/notesService";
import { getFolderStatistics, type FolderStatistics } from "./services/filesService";
import { FilesPage } from "./components/FilesPage";

import {
    Activity,
    Archive,
    ArrowLeft,
    ArrowUpRight,
    CheckCircle2,
    Clock3,
    FileText,
    Folder,
    Home,
    Plus,
    Search,
    Settings,
    ShieldCheck,
    Sparkles,
    Terminal,
    Workflow,
    Trash2,
    Save,
    LayoutGrid,
    List,
} from "lucide-react";

import "./styles.css";

// Пункты бокового меню и их значки.
const navigation = [
    { label: "Главная", icon: Home },
    { label: "Файлы", icon: Folder },
    { label: "Заметки", icon: FileText },
    { label: "Задачи", icon: CheckCircle2 },
    { label: "Аналитика", icon: Activity },
    { label: "Мониторинг", icon: Terminal },
    { label: "Автоматизация", icon: Workflow },
];

// Форматирует даты заметок для списка и главной страницы.
function formatDate(date: string) {
    return new Date(date).toLocaleString("ru-RU", {
        day: "numeric",
        month: "long",
        hour: "2-digit",
        minute: "2-digit",
    });
}

// Для недавних заметок показывает время, для более старых — дату.
function formatLastSaved(date: string) {
    const savedAt = new Date(date);
    const today = new Date();

    const wasSavedToday =
        savedAt.getFullYear() === today.getFullYear() &&
        savedAt.getMonth() === today.getMonth() &&
        savedAt.getDate() === today.getDate();

    if (wasSavedToday) {
        return savedAt.toLocaleTimeString("ru-RU", {
            hour: "2-digit",
            minute: "2-digit",
        });
    }

    return savedAt.toLocaleDateString("ru-RU", {
        day: "numeric",
        month: "long",
        year: "numeric",
    });
}

function App() {
    // Состояние навигации и индикатора соединения с локальным API.
    const [activePage, setActivePage] = useState("Главная");

    const [systemStatus, setSystemStatus] =
        useState<SystemStatus | null>(null);

    const [systemError, setSystemError] =
        useState<string | null>(null);

    // Данные заметок, режим списка и состояние редактора.
    const [notes, setNotes] = useState<Note[]>([]);
    // Вид списка хранится в состоянии интерфейса и не меняет сами заметки.
    const [notesView, setNotesView] = useState<"cards" | "list">("cards");
    const [notesLoading, setNotesLoading] = useState(false);
    const [notesError, setNotesError] = useState<string | null>(null);

    const [selectedNote, setSelectedNote] = useState<Note | null>(null);
    const [isCreating, setIsCreating] = useState(false);

    const [title, setTitle] = useState("");
    const [content, setContent] = useState("");

    // Состояние сохранённой папки, показываемой в карточке главной страницы.
    const [saving, setSaving] = useState(false);
    const [folderStats, setFolderStats] = useState<FolderStatistics | null>(null);
    const [folderStatsError, setFolderStatsError] = useState<string | null>(null);

    // Загружает сводку папки и используется также после смены отслеживаемого пути.
    const loadFolderStats = async () => {
        try {
            setFolderStats(await getFolderStatistics());
            setFolderStatsError(null);
        } catch (error: unknown) {
            setFolderStats(null);
            setFolderStatsError(error instanceof Error ? error.message : "Не удалось подсчитать папку");
        }
    };

    useEffect(() => { void loadFolderStats(); }, []);

    // Переводит размер папки в удобные для карточки единицы.
    const formatBytes = (bytes: number) => {
        if (bytes < 1024) return `${bytes} Б`;
        const units = ["КБ", "МБ", "ГБ", "ТБ"];
        let value = bytes / 1024;
        let unit = 0;
        while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit++; }
        return `${value.toLocaleString("ru-RU", { maximumFractionDigits: 1 })} ${units[unit]}`;
    };

    // Верхний индикатор API обновляется периодически, пока открыт интерфейс.
    useEffect(() => {
        let isMounted = true;

        const checkSystemStatus = async () => {
            try {
                const status = await getSystemStatus();

                if (isMounted) {
                    setSystemStatus(status);
                    setSystemError(null);
                }
            } catch (error: unknown) {
                if (isMounted) {
                    setSystemStatus(null);
                    setSystemError(
                        error instanceof Error
                            ? error.message
                            : "Не удалось получить статус API"
                    );
                }
            }
        };

        void checkSystemStatus();

        const intervalId = window.setInterval(() => {
            void checkSystemStatus();
        }, 5000);

        return () => {
            isMounted = false;
            window.clearInterval(intervalId);
        };
    }, []);

    // Загружает заметки для страницы заметок и блока недавних заметок.
    const loadNotes = async () => {
        // Список загружается повторно после CRUD-операций и используется на dashboard.
        setNotesLoading(true);
        setNotesError(null);

        try {
            const result = await getNotes();
            setNotes(result);
        } catch (error: unknown) {
            setNotesError(
                error instanceof Error
                    ? error.message
                    : "Не удалось загрузить заметки"
            );
        } finally {
            setNotesLoading(false);
        }
    };

    useEffect(() => {
        void loadNotes();
    }, []);

    // Действия редактора: создать, открыть, закрыть, сохранить или удалить заметку.
    // Открывает пустую форму новой заметки.
    const handleCreate = () => {
        setSelectedNote(null);
        setTitle("");
        setContent("");
        setIsCreating(true);
    };

    // Открыть существующую заметку
    const handleOpenNote = (note: Note) => {
        setSelectedNote(note);
        setTitle(note.title);
        setContent(note.content);
        setIsCreating(true);
    };

    // Закрыть редактор
    const handleCloseEditor = () => {
        setSelectedNote(null);
        setIsCreating(false);
        setTitle("");
        setContent("");
    };

    // Сохранение заметки
    const handleSave = async () => {
        // Проверка на клиенте даёт быстрый отклик; API повторяет её как границу доверия.
        if (!title.trim()) {
            setNotesError("Введите заголовок заметки.");
            return;
        }

        setSaving(true);
        setNotesError(null);

        try {
            if (selectedNote) {
                await updateNote(selectedNote.id, {
                    title: title.trim(),
                    content,
                });
            } else {
                await createNote({
                    title: title.trim(),
                    content,
                });
            }

            await loadNotes();
            handleCloseEditor();
        } catch (error: unknown) {
            setNotesError(
                error instanceof Error
                    ? error.message
                    : "Не удалось сохранить заметку"
            );
        } finally {
            setSaving(false);
        }
    };

    // Удаление заметки
    const handleDelete = async () => {
        if (!selectedNote) return;

        const confirmed = window.confirm(
            `Удалить заметку "${selectedNote.title}"?`
        );

        if (!confirmed) return;

        setSaving(true);
        setNotesError(null);

        try {
            await deleteNote(selectedNote.id);
            await loadNotes();
            handleCloseEditor();
        } catch (error: unknown) {
            setNotesError(
                error instanceof Error
                    ? error.message
                    : "Не удалось удалить заметку"
            );
        } finally {
            setSaving(false);
        }
    };

    const latestNotes = notes.slice(0, 3);

    // Общая оболочка: боковая навигация, верхняя панель и активная страница.
    return (
        <div className="app-shell">
            {/* Брендинг, переключение разделов и сведения о локальном профиле. */}
            <aside className="sidebar">
                <div className="brand">
                    <div className="brand-mark">
                        <Sparkles size={20} />
                    </div>
                    <div>
                        <div className="brand-name">Personal Hub</div>
                        <div className="brand-caption">PERSONAL WORKSPACE</div>
                    </div>
                </div>

                <div className="sidebar-label">РАБОЧЕЕ ПРОСТРАНСТВО</div>

                <nav className="navigation">
                    {navigation.map(({ label, icon: Icon }) => (
                        <button
                            className={`nav-item ${activePage === label ? "active" : ""
                                }`}
                            key={label}
                            type="button"
                            onClick={() => {
                                if (label === "Главная" || label === "Заметки" || label === "Файлы") {
                                    handleCloseEditor();
                                    setActivePage(label);
                                }
                            }}
                        >
                            <Icon size={18} />
                            <span>{label}</span>
                            {activePage === label && (
                                <span className="active-indicator" />
                            )}
                        </button>
                    ))}
                </nav>

                <div className="sidebar-spacer" />

                <div className="storage-card">
                    <div className="storage-heading">
                        <Archive size={16} />
                        <span>Хранилище</span>
                    </div>
                    <div className="storage-bar">
                        <div className="storage-fill" />
                    </div>
                    <div className="storage-caption">
                        Локальное пространство
                    </div>
                </div>

                <button className="nav-item settings-item" type="button">
                    <Settings size={18} />
                    <span>Настройки</span>
                </button>

                <div className="profile">
                    <div className="profile-avatar">PH</div>
                    <div className="profile-info">
                        <div className="profile-name">Личное пространство</div>
                        <div className="profile-caption">Локальный пользователь</div>
                    </div>
                </div>
            </aside>

            {/* Верхняя панель контекста и контейнер содержимого текущей страницы. */}
            <main className="main-content">
                <header className="topbar">
                    <div className="breadcrumb">
                        <span>Рабочее пространство</span>
                        <span className="breadcrumb-separator">/</span>
                        <strong>{isCreating ? "Редактор заметки" : activePage}</strong>
                    </div>

                    <div className="topbar-actions">
                        <label className="search-box">
                            <Search size={16} />
                            <input placeholder="Поиск по Personal Hub..." />
                            <kbd>Ctrl K</kbd>
                        </label>

                        <div className="system-status">
                            <span className="status-dot" />
                            Система активна
                        </div>
                    </div>
                </header>

                <div className="page-content">
                    {/* Главная: приветствие, сводные карточки и последние заметки. */}
                    {activePage === "Главная" && !isCreating && (
                        <>
                            <section className="welcome-section">
                                <div>
                                    <div className="eyebrow">
                                        ЛИЧНОЕ ПРОСТРАНСТВО
                                    </div>
                                    <h1>С возвращением</h1>
                                    <p>
                                        Всё необходимое для работы и личных проектов —
                                        в одном месте.
                                    </p>
                                </div>

                                <div className="welcome-decoration">
                                    <Sparkles size={30} />
                                </div>
                            </section>

                            <section className="section">
                                <div className="section-heading">
                                    <div>
                                        <h2>Обзор</h2>
                                        <p>Краткая сводка вашего пространства</p>
                                    </div>
                                </div>

                                <div className="overview-grid">
                                    <article className="overview-card">
                                        <div className="card-topline">
                                            <div className="card-icon purple">
                                                <CheckCircle2 size={19} />
                                            </div>
                                            <span className="card-tag">На сегодня</span>
                                        </div>
                                        <div className="card-value">4 <span>/ 7</span></div>
                                        <div className="card-title">Выполнено задач</div>
                                        <div className="card-footnote">
                                            3 задачи ещё ожидают
                                        </div>
                                    </article>

                                    <article className="overview-card">
                                        <div className="card-topline">
                                            <div className="card-icon blue">
                                                <FileText size={19} />
                                            </div>
                                            <span className="card-tag">База знаний</span>
                                        </div>
                                        <div className="card-value">{notes.length}</div>
                                        <div className="card-title">Заметок</div>
                                        <div className="card-footnote">
                                            Сохранено в SQLite
                                        </div>
                                    </article>

                                    <article className="overview-card">
                                        <div className="card-topline">
                                            <div className="card-icon green">
                                                <Folder size={19} />
                                            </div>
                                            <span className="card-tag">Файлы</span>
                                        </div>
                                        <div className="card-value">{folderStats ? folderStats.files.toLocaleString("ru-RU") : "—"}</div>
                                        <div className="card-title">
                                            Файлов · {folderStats?.folders.toLocaleString("ru-RU") ?? "—"} папок
                                        </div>
                                        <div className="card-footnote">
                                            {folderStatsError || (folderStats ? `${formatBytes(folderStats.bytes)} · ${folderStats.path}` : "Подсчёт содержимого…")}
                                        </div>
                                    </article>

                                    <article className="overview-card">
                                        <div className="card-topline">
                                            <div className="card-icon orange">
                                                <Activity size={19} />
                                            </div>
                                            <span className="card-tag">Мониторинг</span>
                                        </div>
                                        <div className="card-value">24<span>%</span></div>
                                        <div className="card-title">
                                            Загрузка процессора
                                        </div>
                                        <div className="card-footnote">
                                            Демонстрационное значение
                                        </div>
                                    </article>
                                </div>
                            </section>

                            <div className="dashboard-grid">
                                <section className="panel">
                                    <div className="section-heading">
                                        <div>
                                            <h2>Последние заметки</h2>
                                            <p>Недавно изменённые материалы</p>
                                        </div>
                                        <button
                                            className="icon-button"
                                            type="button"
                                            aria-label="Открыть заметки"
                                            onClick={() => setActivePage("Заметки")}
                                        >
                                            <ArrowUpRight size={17} />
                                        </button>
                                    </div>

                                    {notesLoading ? (
                                        <p>Загрузка заметок...</p>
                                    ) : notesError ? (
                                        <p className="notes-error">{notesError}</p>
                                    ) : latestNotes.length === 0 ? (
                                        <div className="notes-empty">
                                            <FileText size={28} />
                                            <p>Пока нет заметок</p>
                                            <button
                                                className="text-button"
                                                type="button"
                                                onClick={() => {
                                                    setActivePage("Заметки");
                                                    handleCreate();
                                                }}
                                            >
                                                Создать первую заметку
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="note-list">
                                            {latestNotes.map((note) => (
                                                <button
                                                    className="note-row"
                                                    type="button"
                                                    key={note.id}
                                                    onClick={() => {
                                                        setActivePage("Заметки");
                                                        handleOpenNote(note);
                                                    }}
                                                >
                                                    <div className="note-icon blue">
                                                        <FileText size={17} />
                                                    </div>
                                                    <div className="note-info">
                                                        <strong>{note.title}</strong>
                                                        <span>{formatDate(note.updatedAt)}</span>
                                                    </div>
                                                    <ArrowUpRight
                                                        className="note-arrow"
                                                        size={16}
                                                    />
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </section>

                                <section className="panel activity-panel">
                                    <div className="section-heading">
                                        <div>
                                            <h2>Состояние системы</h2>
                                            <p>Локальные компоненты</p>
                                        </div>
                                        <ShieldCheck size={19} className="muted-icon" />
                                    </div>

                                    <div className="service-row">
                                        <div className="service-icon">
                                            <Terminal size={17} />
                                        </div>
                                        <div className="service-info">
                                            <strong>Локальный API</strong>
                                            <span>
                                                {systemStatus
                                                    ? `${systemStatus.application} · PID ${systemStatus.processId}`
                                                    : systemError || "Проверка соединения..."}
                                            </span>
                                        </div>
                                    </div>

                                    <span className="service-badge">
                                        {systemStatus
                                            ? systemStatus.status
                                            : systemError
                                                ? "Ошибка"
                                                : "Проверка"}
                                    </span>

                                    <div className="service-row">
                                        <div className="service-icon">
                                            <Clock3 size={17} />
                                        </div>
                                        <div className="service-info">
                                            <strong>Frontend</strong>
                                            <span>Production-сборка</span>
                                        </div>
                                        <span className="service-badge">Активен</span>
                                    </div>

                                    <div className="system-message">
                                        <Sparkles size={16} />
                                        <span>Рабочее пространство готово к работе.</span>
                                    </div>
                                </section>
                            </div>
                        </>
                    )}

                    {/* Каталог заметок: переключение вида, пустое состояние и список. */}
                    {activePage === "Заметки" && !isCreating && (
                        <section className="notes-page">
                            <div className="notes-heading-actions">
                                <button
                                    className="notes-view-toggle"
                                    type="button"
                                    onClick={() =>
                                        setNotesView((currentView) =>
                                            currentView === "cards" ? "list" : "cards"
                                        )
                                    }
                                    aria-label={
                                        notesView === "cards"
                                            ? "Показать заметки строками"
                                            : "Показать заметки карточками"
                                    }
                                    title={
                                        notesView === "cards"
                                            ? "Переключить на строки"
                                            : "Переключить на карточки"
                                    }
                                >
                                    {notesView === "cards" ? (
                                        <List size={18} />
                                    ) : (
                                        <LayoutGrid size={18} />
                                    )}
                                </button>

                                <button
                                    className="notes-create-button"
                                    type="button"
                                    onClick={handleCreate}
                                >
                                    <Plus size={18} />
                                    Новая заметка
                                </button>
                            </div>

                            {notesError && (
                                <div className="notes-error">{notesError}</div>
                            )}

                            {notesLoading ? (
                                <div className="notes-empty">Загрузка заметок...</div>
                            ) : notes.length === 0 ? (
                                <div className="notes-empty">
                                    <FileText size={36} />
                                    <h2>Здесь пока пусто</h2>
                                    <p>Создай первую заметку, чтобы начать.</p>
                                    <button
                                        className="notes-create-button"
                                        type="button"
                                        onClick={handleCreate}
                                    >
                                        <Plus size={18} />
                                        Создать заметку
                                    </button>
                                </div>
                            ) : (
                                        <div className={`notes-grid ${notesView === "list" ? "notes-grid--list" : ""}`}>
                                    {notes.map((note) => (
                                        <button
                                            className="notes-card"
                                            key={note.id}
                                            type="button"
                                            onClick={() => handleOpenNote(note)}
                                        >
                                            <div className="notes-card-top">
                                                <FileText size={20} />
                                                <ArrowUpRight size={17} />
                                            </div>
                                            <h3>{note.title}</h3>
                                            <p>{note.content || "Нет содержимого"}</p>
                                            <span>
                                                {notesView === "list"
                                                    ? formatLastSaved(note.updatedAt)
                                                    : formatDate(note.updatedAt)}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </section>
                    )}

                    {/* Файловый менеджер вынесен в отдельный экран и компонент. */}
                    {activePage === "Файлы" && !isCreating && (
                        <FilesPage onTrackedFolderChanged={() => void loadFolderStats()} />
                    )}

                    {/* Редактор общей для создания и изменения заметки. */}
                    {activePage === "Заметки" && isCreating && (
                        <section className="note-editor">
                            <div className="note-editor-heading">
                                <button
                                    className="text-button"
                                    type="button"
                                    onClick={handleCloseEditor}
                                    disabled={saving}
                                >
                                    <ArrowLeft size={17} />
                                    Назад к заметкам
                                </button>

                                <div className="note-editor-actions">
                                    {selectedNote && (
                                        <button
                                            className="note-delete-button"
                                            type="button"
                                            onClick={() => void handleDelete()}
                                            disabled={saving}
                                        >
                                            <Trash2 size={17} />
                                            Удалить
                                        </button>
                                    )}

                                    <button
                                        className="notes-create-button"
                                        type="button"
                                        onClick={() => void handleSave()}
                                        disabled={saving || !title.trim()}
                                    >
                                        <Save size={17} />
                                        {saving ? "Сохранение..." : "Сохранить"}
                                    </button>
                                </div>
                            </div>

                            {notesError && (
                                <div className="notes-error">{notesError}</div>
                            )}

                            <input
                                className="note-title-input"
                                value={title}
                                onChange={(event) => setTitle(event.target.value)}
                                placeholder="Название заметки"
                                maxLength={200}
                                aria-label="Название заметки (до 200 символов)"
                                autoFocus
                            />

                            {selectedNote && (
                                <div className="note-editor-date">
                                    Создана: {formatDate(selectedNote.createdAt)}
                                    {" · "}
                                    Изменена: {formatDate(selectedNote.updatedAt)}
                                </div>
                            )}

                            <textarea
                                className="note-content-input"
                                value={content}
                                onChange={(event) => setContent(event.target.value)}
                                placeholder="Начните писать..."
                            />

                            <div className="note-editor-footer">
                                <span>
                                    {content.length} символов
                                </span>
                                <span>Personal Hub · Локальная заметка</span>
                            </div>
                        </section>
                    )}

                    {/* Заглушки ещё не реализованных разделов приложения. */}
                    {activePage !== "Главная" && activePage !== "Заметки" && (
                        <section className="placeholder-page">
                            <Sparkles size={30} />
                            <h1>{activePage}</h1>
                            <p>Этот раздел появится в следующих этапах разработки.</p>
                        </section>
                    )}

                    {/* Подвал страницы с названием и статусом приложения. */}
                    <footer className="page-footer">
                        <span>Personal Hub</span>
                        <span>Локальное приложение · Предварительный интерфейс</span>
                    </footer>
                </div>
            </main>
        </div>
    );
}

export default App;
