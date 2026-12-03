// Формы данных, которые backend возвращает для списка и статистики папки.
export interface FileSystemEntry {
    name: string;
    path: string;
    isDirectory: boolean;
    size: number | null;
    modifiedUtc: string | null;
    isLink: boolean;
}

export interface DirectoryListing {
    path: string;
    parentPath: string | null;
    entries: FileSystemEntry[];
    inaccessibleEntries: number;
    truncated: boolean;
}

export interface FolderStatistics {
    path: string;
    files: number;
    folders: number;
    bytes: number;
    skipped: number;
    truncated: boolean;
}

// Общая обработка HTTP-ошибок, чтобы показывать пользователю ответ backend.
async function request<T>(url: string, options?: RequestInit): Promise<T> {
    const response = await fetch(url, options);
    if (!response.ok) {
        const body = await response.json().catch(() => null) as { detail?: string } | null;
        throw new Error(body?.detail || `Ошибка API: HTTP ${response.status}`);
    }
    return response.json() as Promise<T>;
}

// Тонкие функции доступа к API файлового менеджера.
export const getFileRoots = () => request<FileSystemEntry[]>("/api/files/roots");
export const getDirectory = (path?: string) => request<DirectoryListing>(
    `/api/files/directory${path ? `?path=${encodeURIComponent(path)}` : ""}`,
);
export const getTrackedFolder = () => request<{ path: string | null }>("/api/files/tracked");
export const getFolderStatistics = () => request<FolderStatistics | null>("/api/files/statistics");
export const setTrackedFolder = (path: string) => request<{ path: string }>("/api/files/tracked", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path }),
});
