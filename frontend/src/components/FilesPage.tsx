import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ChevronRight, File, Folder, FolderCheck, FolderOpen, HardDrive, RefreshCw } from "lucide-react";
import { getDirectory, getFileRoots, getTrackedFolder, setTrackedFolder, type DirectoryListing, type FileSystemEntry } from "../services/filesService";

// Представляет размеры файлов в компактном русском формате.
function formatSize(bytes: number | null) {
    if (bytes === null) return "—";
    if (bytes < 1024) return `${bytes} Б`;
    const units = ["КБ", "МБ", "ГБ", "ТБ"];
    let value = bytes / 1024;
    let unit = 0;
    while (value >= 1024 && unit < units.length - 1) { value /= 1024; unit++; }
    return `${value.toLocaleString("ru-RU", { maximumFractionDigits: 1 })} ${units[unit]}`;
}

// Показывает дату изменения файла с учётом локали пользователя.
function formatDate(value: string | null) {
    return value ? new Date(value).toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short" }) : "—";
}

export function FilesPage({ onTrackedFolderChanged }: { onTrackedFolderChanged: () => void }) {
    // Состояние текущего каталога, корней дисков, выбранной папки и запросов API.
    const [listing, setListing] = useState<DirectoryListing | null>(null);
    const [roots, setRoots] = useState<FileSystemEntry[]>([]);
    const [trackedPath, setTrackedPath] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [message, setMessage] = useState<string | null>(null);

    // Загружает выбранный каталог и переводит сетевые ошибки в текст для интерфейса.
    const openDirectory = useCallback(async (path?: string) => {
        setLoading(true); setError(null); setMessage(null);
        try { setListing(await getDirectory(path)); }
        catch (cause) { setError(cause instanceof Error ? cause.message : "Не удалось открыть папку."); }
        finally { setLoading(false); }
    }, []);

    // При открытии страницы получает диски, сохранённый путь и Рабочий стол.
    useEffect(() => {
        void Promise.all([getFileRoots(), getTrackedFolder()])
            .then(([availableRoots, tracked]) => { setRoots(availableRoots); setTrackedPath(tracked.path); })
            .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Не удалось загрузить доступные папки."));
        void openDirectory();
    }, [openDirectory]);

    // Запоминает текущую папку для карточки статистики на главной странице.
    const trackCurrentFolder = async () => {
        if (!listing) return;
        setLoading(true); setError(null); setMessage(null);
        try {
            const result = await setTrackedFolder(listing.path);
            setTrackedPath(result.path); setMessage("Папка выбрана для статистики."); onTrackedFolderChanged();
        } catch (cause) { setError(cause instanceof Error ? cause.message : "Не удалось сохранить папку."); }
        finally { setLoading(false); }
    };

    // Экран проводника: панель пути, действия, сообщения и таблица содержимого.
    return <section className="files-page">
        <div className="files-heading">
            <div><div className="eyebrow">ЛОКАЛЬНЫЕ ФАЙЛЫ</div><h1>Файлы и папки</h1><p>Просмотр доступных каталогов на этом компьютере</p></div>
            <button className="files-action" type="button" onClick={() => void openDirectory(listing?.path)} disabled={loading}><RefreshCw size={16} />Обновить</button>
        </div>
        <div className="files-toolbar">
            <div className="files-breadcrumbs">
                <button className="files-crumb" type="button" onClick={() => setListing(null)} title="Доступные диски"><HardDrive size={15} />Этот компьютер</button>
                {listing && <><ChevronRight size={14} /><span title={listing.path}>{listing.path}</span></>}
            </div>
            <button className="files-action primary" type="button" onClick={() => void trackCurrentFolder()} disabled={!listing || loading}>
                <FolderCheck size={16} />{trackedPath === listing?.path ? "Отслеживается на главной" : "Отслеживать эту папку"}
            </button>
        </div>
        {error && <div className="notes-error" role="alert">{error}</div>}
        {message && <div className="files-message" role="status">{message}</div>}
        {listing?.inaccessibleEntries ? <p className="files-notice">Не удалось прочитать элементов: {listing.inaccessibleEntries}. Некоторые файлы могли быть перемещены или защищены системой.</p> : null}
        {listing?.truncated && <p className="files-notice">Показаны первые 5&nbsp;000 элементов, чтобы сохранить отзывчивость приложения.</p>}
        <div className="files-table-wrap">
            <table className="files-table"><thead><tr><th>Имя</th><th>Тип</th><th>Размер</th><th>Изменён</th></tr></thead>
                <tbody>
                    {listing && listing.parentPath && <tr className="file-row parent-row"><td><button type="button" onClick={() => void openDirectory(listing.parentPath!)}><ArrowLeft size={17} /> ..</button></td><td>Папка</td><td>—</td><td>—</td></tr>}
                    {!listing && roots.map(root => <tr className="file-row" key={root.path}><td><button type="button" onClick={() => void openDirectory(root.path)}><HardDrive size={17} />{root.name}</button></td><td>Диск или папка</td><td>—</td><td>—</td></tr>)}
                    {listing?.entries.map(entry => <tr className="file-row" key={entry.path}>
                        <td>{entry.isDirectory && !entry.isLink ? <button type="button" onClick={() => void openDirectory(entry.path)}><Folder size={17} />{entry.name}</button> : <span className="file-name"><File size={17} />{entry.name}{entry.isLink && <small>ярлык</small>}</span>}</td>
                        <td>{entry.isDirectory ? "Папка" : "Файл"}</td><td>{formatSize(entry.size)}</td><td>{formatDate(entry.modifiedUtc)}</td>
                    </tr>)}
                    {loading && <tr><td colSpan={4} className="files-empty">Загрузка папки…</td></tr>}
                    {!loading && listing?.entries.length === 0 && <tr><td colSpan={4} className="files-empty"><FolderOpen size={24} />Папка пуста</td></tr>}
                    {!loading && !listing && roots.length === 0 && <tr><td colSpan={4} className="files-empty">Доступные диски и папки не найдены.</td></tr>}
                </tbody>
            </table>
        </div>
        <p className="files-footnote">Системные ограничения доступа Windows сохраняются. Папки по символическим ссылкам не открываются, чтобы избежать циклов и обхода каталогов.</p>
    </section>;
}
