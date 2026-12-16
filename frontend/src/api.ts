// Єдине місце, де фронтенд спілкується з сервером.

export interface FieldError {
  field: string;
  message: string;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public type: string,
    public title: string,
    public fieldErrors: FieldError[] = [],
  ) {
    super(title);
  }
}

const TOKEN_KEY = 'token';

// localStorage може бути недоступним, тому завжди обгортаємо в try/catch
export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}
export function setToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ігноруємо */
  }
}

interface Options {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
}

export async function api<T>(path: string, opts: Options = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';

  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: opts.signal,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError(0, 'network-error', 'Немає зв’язку з сервером');
  }

  if (!res.ok) {
    // Сервер повертає помилки у форматі RFC 9457 (problem+json)
    let problem: { type?: string; title?: string; errors?: FieldError[] } = {};
    try {
      problem = await res.json();
    } catch {
      /* тіла може не бути */
    }
    throw new ApiError(
      res.status,
      problem.type ?? 'unknown',
      problem.title ?? 'Помилка запиту',
      problem.errors ?? [],
    );
  }
  if (res.status === 204) return undefined as T; // відповідь без тіла
  return (await res.json()) as T;
}
