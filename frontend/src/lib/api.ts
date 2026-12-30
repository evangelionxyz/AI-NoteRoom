import type { Note, NoteDraft, NotesPage } from './note-utils';

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8000/api').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(
  path: string,
  options: { token?: string; method?: 'GET' | 'POST' | 'DELETE'; body?: unknown } = {},
): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
    },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });

  if (response.status === 204) return undefined as T;

  const payload = (await response.json().catch(() => ({}))) as {
    message?: string | string[];
  };

  if (!response.ok) {
    const message = Array.isArray(payload.message)
      ? payload.message.join(' ')
      : payload.message || 'Permintaan belum berhasil. Coba lagi.';
    throw new ApiError(message, response.status);
  }

  return payload as T;
}

export function createSession(accessCode: string): Promise<{ accessToken: string }> {
  return request('/auth/session', { method: 'POST', body: { accessCode } });
}

export function createAiDraft(text: string, token: string): Promise<NoteDraft> {
  return request('/ai/draft', { method: 'POST', token, body: { text } });
}

export function fetchNotes(
  options: { page: number; pageSize: number; search: string; category: string },
  token: string,
): Promise<NotesPage> {
  const params = new URLSearchParams({
    page: String(options.page),
    pageSize: String(options.pageSize),
  });
  if (options.search) params.set('search', options.search);
  if (options.category) params.set('category', options.category);
  return request(`/notes?${params.toString()}`, { token });
}

export function saveNote(draft: NoteDraft, token: string): Promise<Note> {
  return request('/notes', { method: 'POST', token, body: draft });
}

export function deleteNote(id: string, token: string): Promise<void> {
  return request(`/notes/${encodeURIComponent(id)}`, { method: 'DELETE', token });
}
