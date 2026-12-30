export const AI_NOTE_CATEGORIES = ['Belajar', 'Kerja', 'Ide', 'Pribadi'] as const;
export type AiNoteCategory = (typeof AI_NOTE_CATEGORIES)[number];

export interface NormalizedAiDraft {
  title: string;
  summary: string;
  category: AiNoteCategory;
  tags: string[];
}

function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength)
    .trim();
}

function fallbackTitle(sourceText: string): string {
  const firstLine = sourceText.split(/\r?\n/).find((line) => line.trim());
  return cleanText(firstLine, 120) || 'Catatan baru';
}

export function normalizeAiDraft(value: unknown, sourceText: string): NormalizedAiDraft {
  const candidate = typeof value === 'object' && value !== null
    ? value as Record<string, unknown>
    : {};

  const rawCategory = candidate.category;
  const category = AI_NOTE_CATEGORIES.find((item) => item === rawCategory) ?? 'Pribadi';
  const rawTags = Array.isArray(candidate.tags) ? candidate.tags : [];
  const tags = [...new Set(
    rawTags
      .map((tag) => cleanText(tag, 32))
      .filter(Boolean),
  )].slice(0, 8);

  return {
    title: cleanText(candidate.title, 120) || fallbackTitle(sourceText),
    summary: cleanText(candidate.summary, 1200) || cleanText(sourceText, 1200) || 'Ringkasan belum tersedia.',
    category,
    tags,
  };
}
