import { describe, expect, it } from 'vitest';
import {
  getTotalPages,
  normalizeSearchQuery,
  validateDraft,
  type NoteDraft,
} from './note-utils';

const validDraft: NoteDraft = {
  title: 'Rencana belajar',
  summary: 'Selesaikan materi React minggu ini.',
  category: 'Belajar',
  tags: ['react', 'mingguan'],
};

describe('validateDraft', () => {
  it('menerima draf lengkap yang valid', () => {
    // Arrange
    const draft = validDraft;

    // Act
    const result = validateDraft(draft);

    // Assert
    expect(result).toBeNull();
  });

  it('tidak mengubah objek draf saat validasi', () => {
    // Arrange
    const draft = { ...validDraft, tags: [...validDraft.tags] };
    const original = { ...draft, tags: [...draft.tags] };

    // Act
    const result = validateDraft(draft);

    // Assert
    expect(result).toBeNull();
    expect(draft).toEqual(original);
  });

  it('menolak judul kosong setelah trim', () => {
    // Arrange
    const draft = { ...validDraft, title: '   ' };

    // Act
    const result = validateDraft(draft);

    // Assert
    expect(result).toBe('Judul catatan wajib diisi.');
  });

  it('menolak judul yang melewati batas panjang', () => {
    // Arrange
    const draft = { ...validDraft, title: 'x'.repeat(121) };

    // Act
    const result = validateDraft(draft);

    // Assert
    expect(result).toBe('Judul maksimal 120 karakter.');
  });

  it('menolak kategori yang tidak dikenal', () => {
    // Arrange
    const draft = { ...validDraft, category: 'Sistem' as NoteDraft['category'] };

    // Act
    const result = validateDraft(draft);

    // Assert
    expect(result).toBe('Pilih kategori yang tersedia.');
  });
});

describe('normalizeSearchQuery', () => {
  it('menghapus spasi di sisi luar query', () => {
    // Arrange
    const query = '  ide belajar  ';

    // Act
    const result = normalizeSearchQuery(query);

    // Assert
    expect(result).toBe('ide belajar');
  });

  it('menghapus karakter kontrol yang tidak terlihat', () => {
    // Arrange
    const query = 'catatan\u0000 baru\u001f';

    // Act
    const result = normalizeSearchQuery(query);

    // Assert
    expect(result).toBe('catatan baru');
  });

  it('membatasi query menjadi 80 karakter', () => {
    // Arrange
    const query = 'a'.repeat(90);

    // Act
    const result = normalizeSearchQuery(query);

    // Assert
    expect(result).toHaveLength(80);
  });
});

describe('getTotalPages', () => {
  it('membulatkan jumlah halaman ke atas', () => {
    // Arrange
    const total = 13;
    const pageSize = 6;

    // Act
    const result = getTotalPages(total, pageSize);

    // Assert
    expect(result).toBe(3);
  });

  it('mempertahankan satu halaman untuk daftar kosong', () => {
    // Arrange
    const total = 0;
    const pageSize = 6;

    // Act
    const result = getTotalPages(total, pageSize);

    // Assert
    expect(result).toBe(1);
  });

  it('menggunakan ukuran halaman aman untuk input tidak valid', () => {
    // Arrange
    const total = Number.NaN;
    const pageSize = 0;

    // Act
    const result = getTotalPages(total, pageSize);

    // Assert
    expect(result).toBe(1);
  });
});
