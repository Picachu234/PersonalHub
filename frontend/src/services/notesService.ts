export interface Note {
    id: string;
    title: string;
    content: string;
    createdAt: string;
    updatedAt: string;
}

export interface NoteInput {
    title: string;
    content: string;
}

async function handleResponse<T>(response: Response): Promise<T> {
    if (!response.ok) {
        const body = await response.text();
        let message = body;

        // ASP.NET Core возвращает ошибки в разных форматах: обычный текст или ProblemDetails.
        if (body) {
            try {
                const problem = JSON.parse(body) as {
                    title?: string;
                    detail?: string;
                    errors?: Record<string, string[]>;
                };
                message = problem.detail ?? problem.title ??
                    Object.values(problem.errors ?? {}).flat().join(" ") ?? body;
            } catch {
                // Текстовый ответ уже пригоден для показа пользователю.
            }
        }

        throw new Error(message || `Ошибка API: HTTP ${response.status}`);
    }

    if (response.status === 204) {
        return undefined as T;
    }

    return response.json() as Promise<T>;
}

export async function getNotes(): Promise<Note[]> {
    const response = await fetch("/api/notes");
    return handleResponse<Note[]>(response);
}

export async function getNote(id: string): Promise<Note> {
    const response = await fetch(`/api/notes/${id}`);
    return handleResponse<Note>(response);
}

export async function createNote(data: NoteInput): Promise<Note> {
    const response = await fetch("/api/notes", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
    });

    return handleResponse<Note>(response);
}

export async function updateNote(
    id: string,
    data: NoteInput
): Promise<Note> {
    const response = await fetch(`/api/notes/${id}`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
    });

    return handleResponse<Note>(response);
}

export async function deleteNote(id: string): Promise<void> {
    const response = await fetch(`/api/notes/${id}`, {
        method: "DELETE",
    });

    await handleResponse<void>(response);
}
