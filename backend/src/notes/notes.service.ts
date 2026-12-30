import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { CreateNoteDto } from './create-note.dto';
import { ListNotesQueryDto } from './list-notes-query.dto';

interface NoteRow {
  id: string;
  title: string;
  summary: string;
  category: string;
  tags: string[];
  created_at: Date;
}

function toNote(row: NoteRow) {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    category: row.category,
    tags: row.tags,
    createdAt: row.created_at.toISOString(),
  };
}

@Injectable()
export class NotesService {
  constructor(private readonly database: DatabaseService) {}

  async list(query: ListNotesQueryDto) {
    const page = query.page || 1;
    const pageSize = query.pageSize || 6;
    const search = query.search?.trim() || null;
    const category = query.category || null;
    const values = [category, search];
    const where = `
      ($1::text IS NULL OR category = $1)
      AND (
        $2::text IS NULL
        OR title ILIKE '%' || $2 || '%'
        OR summary ILIKE '%' || $2 || '%'
        OR $2 = ANY(tags)
      )`;

    const [rowsResult, countResult] = await Promise.all([
      this.database.query<NoteRow>(
        `SELECT id, title, summary, category, tags, created_at
         FROM ai_notes.notes
         WHERE ${where}
         ORDER BY created_at DESC, id DESC
         LIMIT $3 OFFSET $4`,
        [...values, pageSize, (page - 1) * pageSize],
      ),
      this.database.query<{ count: string }>(
        `SELECT count(*)::text AS count FROM ai_notes.notes WHERE ${where}`,
        values,
      ),
    ]);

    return {
      items: rowsResult.rows.map(toNote),
      total: Number(countResult.rows[0]?.count ?? 0),
      page,
      pageSize,
    };
  }

  async create(dto: CreateNoteDto) {
    const title = dto.title.trim();
    const summary = dto.summary.trim();
    if (!title || !summary) {
      throw new BadRequestException('Judul dan ringkasan tidak boleh kosong.');
    }

    const tags = [...new Set(dto.tags.map((tag) => tag.trim()).filter(Boolean))].slice(0, 8);
    const result = await this.database.query<NoteRow>(
      `INSERT INTO ai_notes.notes (title, summary, category, tags)
       VALUES ($1, $2, $3, $4)
       RETURNING id, title, summary, category, tags, created_at`,
      [title, summary, dto.category, tags],
    );
    return toNote(result.rows[0]);
  }

  async remove(id: string): Promise<void> {
    const result = await this.database.query<{ id: string }>(
      'DELETE FROM ai_notes.notes WHERE id = $1 RETURNING id',
      [id],
    );
    if (result.rowCount === 0) throw new NotFoundException('Catatan tidak ditemukan.');
  }
}
