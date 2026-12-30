import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  ArrowRight,
  BookOpenText,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  FilePlus2,
  LogOut,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { ApiError, createAiDraft, createSession, deleteNote, fetchNotes, saveNote } from './lib/api';
import {
  getTotalPages,
  normalizeSearchQuery,
  NOTE_CATEGORIES,
  validateDraft,
  type Note,
  type NoteDraft,
  type NotesPage,
} from './lib/note-utils';

const PAGE_SIZE = 6;
const EMPTY_PAGE: NotesPage = { items: [], total: 0, page: 1, pageSize: PAGE_SIZE };
const SESSION_KEY = 'ai-notes-session';

function readSavedToken(): string {
  return typeof window === 'undefined' ? '' : window.sessionStorage.getItem(SESSION_KEY) ?? '';
}

function displayDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Baru saja'
    : new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export default function App() {
  const [token, setToken] = useState(readSavedToken);
  const [accessCode, setAccessCode] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [sourceText, setSourceText] = useState('');
  const [draft, setDraft] = useState<NoteDraft | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [draftError, setDraftError] = useState('');
  const [notice, setNotice] = useState('');

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageResult, setPageResult] = useState<NotesPage>(EMPTY_PAGE);
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesError, setNotesError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setDebouncedQuery(normalizeSearchQuery(query));
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timeout);
  }, [query]);

  useEffect(() => {
    if (!token) return;

    let cancelled = false;
    setNotesLoading(true);
    setNotesError('');

    void fetchNotes(
      { page, pageSize: PAGE_SIZE, search: debouncedQuery, category: categoryFilter },
      token,
    )
      .then((result) => {
        if (!cancelled) setPageResult(result);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 401) {
          window.sessionStorage.removeItem(SESSION_KEY);
          setToken('');
          setPageResult(EMPTY_PAGE);
          return;
        }
        setNotesError(errorMessage(error, 'Catatan belum dapat dimuat.'));
      })
      .finally(() => {
        if (!cancelled) setNotesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, page, debouncedQuery, categoryFilter, refreshKey]);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoggingIn(true);
    setLoginError('');
    try {
      const result = await createSession(accessCode);
      window.sessionStorage.setItem(SESSION_KEY, result.accessToken);
      setToken(result.accessToken);
      setAccessCode('');
    } catch (error) {
      setLoginError(errorMessage(error, 'Akses belum berhasil. Periksa kode akses.'));
    } finally {
      setIsLoggingIn(false);
    }
  }

  function handleLogout() {
    window.sessionStorage.removeItem(SESSION_KEY);
    setToken('');
    setPageResult(EMPTY_PAGE);
    setDraft(null);
    setNotice('');
  }

  async function handleGenerateDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDraftError('');
    setNotice('');
    if (sourceText.trim().length < 3) {
      setDraftError('Tulis setidaknya 3 karakter agar Gemini bisa membuat draf.');
      return;
    }
    if (sourceText.length > 2400) {
      setDraftError('Teks sumber maksimal 2.400 karakter.');
      return;
    }

    setIsGenerating(true);
    try {
      const result = await createAiDraft(sourceText.trim(), token);
      setDraft(result);
      setNotice('Draf sudah siap. Tinjau dan ubah isinya sebelum menyimpan.');
    } catch (error) {
      setDraftError(errorMessage(error, 'Gemini belum dapat membuat draf. Coba lagi.'));
    } finally {
      setIsGenerating(false);
    }
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey) return;
    event.preventDefault();
    if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
    event.currentTarget.form?.requestSubmit();
  }

  async function handleSaveDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    const validationError = validateDraft(draft);
    if (validationError) {
      setDraftError(validationError);
      return;
    }

    setIsSaving(true);
    setDraftError('');
    try {
      await saveNote(draft, token);
      setDraft(null);
      setSourceText('');
      setPage(1);
      setNotice('Catatan tersimpan. Draf AI tidak disimpan sebelum Anda menekan tombol ini.');
      setRefreshKey((value) => value + 1);
    } catch (error) {
      setDraftError(errorMessage(error, 'Catatan belum dapat disimpan.'));
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDeleteNote(note: Note) {
    if (!window.confirm(`Hapus catatan “${note.title}”?`)) return;
    setNotesError('');
    try {
      await deleteNote(note.id, token);
      setRefreshKey((value) => value + 1);
    } catch (error) {
      setNotesError(errorMessage(error, 'Catatan belum dapat dihapus.'));
    }
  }

  if (!token) {
    return (
      <main className="flex min-h-screen items-center justify-center px-5 py-10">
        <section className="w-full max-w-md rounded-4xl bg-white p-7 shadow-[0_24px_70px_-35px_rgba(25,60,45,0.3)] sm:p-10">
          <div className="mb-8 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-800 text-white shadow-lg shadow-emerald-900/15">
            <Sparkles aria-hidden="true" size={25} />
          </div>
          <p className="mb-2 text-sm font-semibold uppercase tracking-[0.16em] text-emerald-800">Ruang catatan</p>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Masuk ke studio AI</h1>
          <p className="mt-3 leading-7 text-slate-600">
            Gunakan kode akses untuk membuat draf catatan dengan bantuan Gemini.
          </p>
          <form className="mt-8 space-y-4" onSubmit={handleLogin}>
            <div>
              <label className="mb-2 block text-sm font-semibold text-slate-800" htmlFor="access-code">
                Kode akses
              </label>
              <input
                autoComplete="current-password"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
                id="access-code"
                minLength={8}
                onChange={(event) => setAccessCode(event.target.value)}
                required
                type="password"
                value={accessCode}
              />
              <p className="mt-2 text-xs leading-5 text-slate-500">
                Development default: <code className="rounded bg-slate-100 px-1.5 py-0.5">belajar-ai-local</code>. Ganti dengan <code>APP_ACCESS_CODE</code> untuk production.
              </p>
            </div>
            {loginError && <p className="text-sm text-rose-700" role="alert">{loginError}</p>}
            <button
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 py-3 font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isLoggingIn || accessCode.length < 8}
              type="submit"
            >
              {isLoggingIn ? 'Memeriksa…' : 'Masuk'}
              {!isLoggingIn && <ArrowRight aria-hidden="true" size={18} />}
            </button>
          </form>
          <p className="mt-7 border-t border-slate-100 pt-5 text-xs leading-5 text-slate-500">
            Kode akses adalah perlindungan sederhana untuk demo bersama, bukan sistem akun multi-pengguna.
          </p>
        </section>
      </main>
    );
  }

  const totalPages = getTotalPages(pageResult.total, PAGE_SIZE);

  return (
    <div className="min-h-screen pb-12">
      <header className="border-b border-emerald-950/8 bg-white/85 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <a className="flex items-center gap-3 rounded-lg" href="#main" aria-label="Ruang Catatan AI, ke konten utama">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-800 text-white">
              <Sparkles aria-hidden="true" size={20} />
            </span>
            <span>
              <span className="block text-sm font-bold tracking-tight text-slate-900">Ruang Catatan</span>
              <span className="block text-xs text-slate-500">AI workspace</span>
            </span>
          </a>
          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              Sesi aktif
            </span>
            <button
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
              onClick={handleLogout}
              type="button"
            >
              <LogOut aria-hidden="true" size={16} />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 pt-8 sm:px-8 sm:pt-12" id="main">
        <section className="mb-8 flex flex-col justify-between gap-5 sm:mb-10 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-900/10 bg-white/75 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-emerald-800">
              <BookOpenText aria-hidden="true" size={14} />
              Ruang berpikir
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">Ubah ide jadi catatan.</h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600 sm:text-base">
              Tulis ide mentah, minta Gemini merapikannya, lalu tinjau draf sebelum Anda menyimpan.
            </p>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-white bg-white/75 px-4 py-3 shadow-sm">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <FilePlus2 aria-hidden="true" size={19} />
            </span>
            <span>
              <span className="block text-sm font-semibold text-slate-900">{pageResult.total} catatan</span>
              <span className="block text-xs text-slate-500">tersimpan di Neon</span>
            </span>
          </div>
        </section>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)] lg:gap-7">
          <section className="overflow-hidden rounded-[1.75rem] border border-emerald-950/8 bg-white shadow-[0_18px_55px_-42px_rgba(20,50,35,0.4)]">
            <div className="border-b border-slate-100 px-5 py-5 sm:px-7 sm:py-6">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800">
                  <Sparkles aria-hidden="true" size={19} />
                </span>
                <div>
                  <h2 className="text-lg font-semibold tracking-tight text-slate-900">Buat draf dengan AI</h2>
                  <p className="mt-1 text-sm leading-5 text-slate-500">Teks Anda dikirim ke Gemini untuk diringkas menjadi catatan.</p>
                </div>
              </div>
            </div>

            <form className="space-y-5 p-5 sm:p-7" onSubmit={handleGenerateDraft}>
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-800" htmlFor="source-text">
                  Ide atau catatan mentah
                </label>
                <textarea
                  className="min-h-40 w-full resize-y rounded-2xl border border-slate-300 bg-slate-50/70 px-4 py-3.5 leading-6 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:ring-4 focus:ring-emerald-700/10"
                  id="source-text"
                  maxLength={2400}
                  onChange={(event) => setSourceText(event.target.value)}
                  onKeyDown={handleComposerKeyDown}
                  placeholder="Contoh: minggu depan mulai belajar React Query, pahami query key, coba buat halaman pencarian…"
                  value={sourceText}
                  aria-describedby="source-help"
                />
                <div className="mt-2 flex justify-between gap-3 text-xs text-slate-500" id="source-help">
                  <span>Enter untuk membuat draf · Shift + Enter untuk baris baru</span>
                  <span className="shrink-0 tabular-nums">{sourceText.length}/2.400</span>
                </div>
              </div>
              <button
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-55"
                disabled={isGenerating || sourceText.trim().length < 3}
                type="submit"
              >
                {isGenerating ? (
                  <span className="animate-pulse">Gemini sedang menyusun…</span>
                ) : (
                  <><Sparkles aria-hidden="true" size={17} /> Buat draf</>
                )}
              </button>

              {draftError && (
                <p className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-5 text-rose-800" role="alert">
                  <CircleAlert aria-hidden="true" className="mt-0.5 shrink-0" size={16} />
                  {draftError}
                </p>
              )}
              {notice && <p className="text-sm leading-5 text-emerald-800" role="status">{notice}</p>}
            </form>

            {draft && (
              <form className="border-t border-emerald-100 bg-emerald-50/45 p-5 sm:p-7" onSubmit={handleSaveDraft}>
                <div className="mb-5 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-800">Draf · belum tersimpan</p>
                    <h3 className="mt-1 text-lg font-semibold text-slate-900">Periksa hasil Gemini</h3>
                  </div>
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-emerald-800">Tinjau dulu</span>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="draft-title">Judul</label>
                    <input
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
                      id="draft-title"
                      maxLength={120}
                      onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                      value={draft.title}
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="draft-summary">Ringkasan</label>
                    <textarea
                      className="min-h-24 w-full resize-y rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-6 text-slate-900 outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
                      id="draft-summary"
                      maxLength={1200}
                      onChange={(event) => setDraft({ ...draft, summary: event.target.value })}
                      value={draft.summary}
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="draft-category">Kategori</label>
                      <select
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
                        id="draft-category"
                        onChange={(event) => setDraft({ ...draft, category: event.target.value as NoteDraft['category'] })}
                        value={draft.category}
                      >
                        {NOTE_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="draft-tags">Tag</label>
                      <input
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
                        id="draft-tags"
                        onChange={(event) => setDraft({
                          ...draft,
                          tags: event.target.value.split(',').map((tag) => tag.trim()).filter(Boolean).slice(0, 8),
                        })}
                        placeholder="contoh: ide, kuliah"
                        value={draft.tags.join(', ')}
                      />
                    </div>
                  </div>
                </div>

                {draftError && (
                  <p className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">
                    <CircleAlert aria-hidden="true" className="mt-0.5 shrink-0" size={16} />
                    {draftError}
                  </p>
                )}
                <button
                  className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={isSaving}
                  type="submit"
                >
                  <Check aria-hidden="true" size={17} />
                  {isSaving ? 'Menyimpan…' : 'Konfirmasi & simpan catatan'}
                </button>
                <p className="mt-3 text-center text-xs leading-5 text-slate-500">Tidak ada draf yang masuk ke database sebelum tombol konfirmasi ditekan.</p>
              </form>
            )}
          </section>

          <section className="rounded-[1.75rem] border border-emerald-950/8 bg-white p-5 shadow-[0_18px_55px_-42px_rgba(20,50,35,0.4)] sm:p-7" aria-labelledby="notes-heading">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-emerald-800">Koleksi Anda</p>
                <h2 className="mt-1 text-xl font-semibold tracking-tight text-slate-900" id="notes-heading">Catatan tersimpan</h2>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold tabular-nums text-slate-600">{pageResult.total}</span>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
              <div className="relative">
                <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
                <label className="sr-only" htmlFor="search-notes">Cari catatan</label>
                <input
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-900 outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
                  id="search-notes"
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Cari catatan…"
                  type="search"
                  value={query}
                />
              </div>
              <div>
                <label className="sr-only" htmlFor="filter-category">Filter kategori</label>
                <select
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10 sm:w-auto"
                  id="filter-category"
                  onChange={(event) => { setCategoryFilter(event.target.value); setPage(1); }}
                  value={categoryFilter}
                >
                  <option value="">Semua kategori</option>
                  {NOTE_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
                </select>
              </div>
            </div>

            {notesError && (
              <p className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">
                <CircleAlert aria-hidden="true" className="mt-0.5 shrink-0" size={16} />{notesError}
              </p>
            )}

            <div aria-live="polite" aria-busy={notesLoading} className="mt-5 space-y-3">
              {notesLoading && pageResult.items.length === 0 ? (
                <div className="rounded-2xl bg-slate-50 px-5 py-10 text-center text-sm text-slate-500">Memuat catatan…</div>
              ) : pageResult.items.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 px-5 py-10 text-center">
                  <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-white text-slate-400 shadow-sm">
                    <BookOpenText aria-hidden="true" size={20} />
                  </span>
                  <p className="mt-3 font-semibold text-slate-800">Belum ada catatan</p>
                  <p className="mx-auto mt-1 max-w-xs text-sm leading-5 text-slate-500">Draf yang sudah Anda konfirmasi akan muncul di sini.</p>
                </div>
              ) : (
                pageResult.items.map((note) => (
                  <article className="rounded-2xl border border-slate-200/90 bg-white p-4 transition hover:border-emerald-200" key={note.id}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">{note.category}</span>
                          <time className="text-xs text-slate-500" dateTime={note.createdAt}>{displayDate(note.createdAt)}</time>
                        </div>
                        <h3 className="wrap-break-word font-semibold leading-5 text-slate-900">{note.title}</h3>
                      </div>
                      <button
                        aria-label={`Hapus catatan ${note.title}`}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-700"
                        onClick={() => void handleDeleteNote(note)}
                        type="button"
                      >
                        <Trash2 aria-hidden="true" size={16} />
                      </button>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap wrap-break-word text-sm leading-6 text-slate-600">{note.summary}</p>
                    {note.tags.length > 0 && (
                      <ul aria-label="Tag catatan" className="mt-3 flex flex-wrap gap-1.5">
                        {note.tags.map((tag) => <li className="rounded-md bg-slate-100 px-2 py-1 text-[11px] text-slate-600" key={`${note.id}-${tag}`}>#{tag}</li>)}
                      </ul>
                    )}
                  </article>
                ))
              )}
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
              <p className="text-xs text-slate-500">Halaman {page} dari {totalPages}</p>
              <div className="flex gap-2">
                <button
                  aria-label="Halaman sebelumnya"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  disabled={page <= 1 || notesLoading}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  type="button"
                ><ChevronLeft aria-hidden="true" size={17} /></button>
                <button
                  aria-label="Halaman berikutnya"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  disabled={page >= totalPages || notesLoading}
                  onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                  type="button"
                ><ChevronRight aria-hidden="true" size={17} /></button>
              </div>
            </div>
          </section>
        </div>

        <footer className="mt-8 flex flex-col justify-between gap-2 border-t border-emerald-950/10 pt-4 text-xs leading-5 text-slate-500 sm:flex-row">
          <p>Gemini membuat saran; keputusan menyimpan tetap di tangan Anda.</p>
          <p>API key tidak dikirim ke browser.</p>
        </footer>
      </main>
    </div>
  );
}
