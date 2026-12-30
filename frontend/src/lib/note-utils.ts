export const NOTE_CATEGORIES = ['Belajar', 'Kerja', 'Ide', 'Pribadi'] as const;

export type NoteCategory = (typeof NOTE_CATEGORIES)[number];

export interface NoteDraft {
  title: string;
  summary: string;
  category: NoteCategory;
  tags: string[];
}

export interface Note extends NoteDraft {
  id: string;
  createdAt: string;
}

export interface NotesPage {
  items: Note[];
  total: number;
  page: number;
  pageSize: number;
}

export function validateDraft(draft: NoteDraft): string | null {
  if (!draft.title.trim()) return 'Judul catatan wajib diisi.';
  if (draft.title.trim().length > 120) return 'Judul maksimal 120 karakter.';
  if (!draft.summary.trim()) return 'Ringkasan catatan wajib diisi.';
  if (draft.summary.trim().length > 1200) return 'Ringkasan maksimal 1.200 karakter.';
  if (!NOTE_CATEGORIES.some((category) => category === draft.category)) {
    return 'Pilih kategori yang tersedia.';
  }
  if (!Array.isArray(draft.tags) || draft.tags.length > 8) {
    return 'Gunakan maksimal 8 tag.';
  }
  if (draft.tags.some((tag) => typeof tag !== 'string' || tag.trim().length > 32)) {
    return 'Setiap tag harus berupa teks maksimal 32 karakter.';
  }

  return null;
}

export function normalizeSearchQuery(query: string): string {
  return query.replace(/[\u0000-\u001f\u007f-\u009f]/g, '').trim().slice(0, 80);
}

export function getTotalPages(total: number, pageSize: number): number {
  const safeTotal = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
  const safePageSize = Number.isFinite(pageSize) ? Math.max(1, Math.floor(pageSize)) : 1;
  return Math.max(1, Math.ceil(safeTotal / safePageSize));
}
