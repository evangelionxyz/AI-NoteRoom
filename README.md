# Ruang Catatan AI

Aplikasi full-stack sederhana untuk mengubah ide bebas menjadi draf catatan terstruktur dengan Google Gemini. Draf dapat diedit dan **tidak disimpan ke database sampai pengguna menekan tombol konfirmasi**.

## Struktur

- `frontend/` — React + TypeScript + Vite + Tailwind CSS.
- `backend/` — NestJS, validasi DTO, JWT guard, Gemini SDK, dan PostgreSQL.
- `.env` — satu file env lokal di root; tidak dilacak Git.
- `docs/assignment-checklist.md` — checklist bukti tugas 12–14; simpan screenshot pada `docs/screenshots/`.

## Menjalankan lokal dengan Bun

Pastikan Bun tersedia. `.env` yang sekarang ada di root dipakai oleh kedua aplikasi; jangan pindahkan atau commit file tersebut.

Terminal 1 — backend:

```sh
cd backend
bun install
bun run db:migrate
bun run dev
```

Terminal 2 — frontend:

```sh
cd frontend
bun install
bun run dev
```

Frontend berjalan di `http://localhost:5173`, API di `http://localhost:8000/api`, dan health check publik di `http://localhost:8000/api/health`.

Jika `APP_ACCESS_CODE` tidak diatur dan `NODE_ENV` bukan production, kode lokal demo adalah `belajar-ai-local`. Atur `APP_ACCESS_CODE` sendiri agar berbeda. Di production variabel ini wajib ada. Access code ini adalah shared gate untuk demo, bukan autentikasi akun atau isolasi data antar pengguna.

### Environment variables

Salin `.env.example` sebagai referensi, lalu isi secret hanya di `.env` lokal. Key Gemini menggunakan `GOOGLE_GEMINI_API` dan hanya dibaca backend. Jangan gunakan prefix `VITE_` untuk secret.

- `VITE_API_URL` — alamat API frontend; lokal `http://localhost:8000/api`.
- `PORT` — port lokal backend, default 8000.
- `CORS_ORIGIN` — origin frontend yang diizinkan, pisahkan beberapa origin dengan koma.
- `DATABASE_URL` — URL database aplikasi; pooled URL disarankan untuk trafik serverless.
- `DATABASE_URL_UNPOOLED` — URL direct untuk migrasi. Jika belum ada, script migrasi memakai `DATABASE_URL`.
- `GOOGLE_GEMINI_API` — API key Google AI Studio, backend saja.
- `GEMINI_MODEL` — default stable `gemini-3.5-flash`.
- `JWT_SECRET` — secret penandatangan token sesi; harus random dan kuat.
- `APP_ACCESS_CODE` — kode login bersama; wajib di production.

## Database

Migrasi ada di `backend/src/database/migrations/001_create_ai_notes.sql`. Schema dibuat sebagai `ai_notes`, bukan schema `public`; semua query aplikasi menyebut `ai_notes.notes` secara eksplisit. Migrasi aman dijalankan ulang karena menggunakan `IF NOT EXISTS`.

Schema `ai_notes` dan tabel `notes` sudah dibuat pada branch Neon `production` milik database yang diberikan. Untuk deploy berikutnya, jalankan migrasi secara manual dari lingkungan aman dengan URL direct/unpooled. Jangan menjalankan migrasi saat cold start fungsi serverless.

## Alur AI dan batas kepercayaan

```mermaid
flowchart LR
  B[Browser: teks pengguna, token sesi] -->|POST /api/ai/draft| A[Backend NestJS: JWT guard dan DTO]
  A -->|teks sebagai data, key tetap di server| G[Google Gemini API]
  G -->|JSON belum dipercaya| N[Backend: parse dan normalize]
  N -->|draf yang dapat diedit| B
  B -->|konfirmasi manusia| A
  A -->|INSERT terparameterisasi| D[(Neon: schema ai_notes)]
```

Trust boundary utama ada antara browser dan backend, serta backend dan provider Gemini. Backend tidak menerima atau mengirim API key dari browser. Endpoint `/api/ai/draft` dilindungi Bearer JWT; `/api/auth/session` menukar shared access code dengan token 8 jam. Input divalidasi DTO sebelum dikirim ke model. Output model diparse sebagai JSON dan dinormalisasi per field, dibatasi panjangnya, dibatasi kategori, dan diberi fallback jika bentuknya tidak sesuai. Teks tetap ditampilkan sebagai teks React, bukan HTML.

AI hanya membuat draf. Tidak ada write ke Neon pada endpoint AI: pengguna bisa mengubah judul, ringkasan, kategori, dan tag, lalu harus menekan **Konfirmasi & simpan catatan**. Ini mencegah keluaran AI yang keliru atau prompt injection tersimpan tanpa pemeriksaan manusia.

Risiko LLM yang relevan: prompt injection (teks sumber diperlakukan sebagai data; model tidak diberi tools; output dinormalisasi), output tidak aman/format salah (schema JSON, normalizer, UI escaped), excessive agency (AI tidak punya jalur simpan), kebocoran secret (Gemini key hanya server), serta konsumsi berlebihan (JWT, batas 2.400 karakter, respons terstruktur). Shared access code masih sederhana dan rate limiting terdistribusi belum disediakan; untuk penggunaan publik, tambahkan akun per-user dan limiter bersama sebelum membuka aplikasi ke umum.

## Testing dan optimisasi

```sh
cd frontend && bun run test
cd backend && bun run test
cd backend && bun run build
```

Vitest menguji fungsi murni: validasi draf, normalisasi query, dan jumlah halaman (minimal tiga kasus per fungsi). Bun test menguji normalisasi output Gemini. Optimisasi yang diterapkan: pencarian didebounce 250 ms agar tidak meminta API pada setiap ketikan, dan daftar dimuat server-side dalam halaman 6 baris agar tidak merender/mengirim semua catatan sekaligus. Untuk laporan tugas, audit Lighthouse sebelum/sesudah tetap perlu dijalankan dan dicatat dari browser nyata; skor tidak diasumsikan di repo.

## Deployment: Vercel + Railway

Frontend di-deploy ke Vercel dan API NestJS ke Railway. `.env` root hanya untuk lokal; kedua platform **tidak** mengambil file lokal tersebut. Isi variabel environment melalui dashboard masing-masing dan jangan commit secret.

### Backend di Railway

1. Buat project Railway dari repository GitHub, lalu pilih service untuk repository ini.
2. Pada pengaturan service, set **Root Directory** ke `/backend`. Railway akan mendeteksi `backend/Dockerfile` dan membangun container dengan Bun.
3. Tambahkan variabel di **Variables** service:
   - `DATABASE_URL` — Neon pooled connection string untuk trafik aplikasi.
   - `GOOGLE_GEMINI_API` — key Google AI Studio; hanya disimpan di Railway, tidak di Vercel.
   - `JWT_SECRET` — secret random yang kuat.
   - `APP_ACCESS_CODE` — shared access code production.
   - `CORS_ORIGIN` — origin frontend Vercel tanpa path, misalnya `https://nama-app.vercel.app`.
   - `GEMINI_MODEL` — opsional; default aplikasi `gemini-3.5-flash`.
4. Railway menyediakan `PORT` untuk service; aplikasi sudah bind ke `0.0.0.0` dan membaca variabel tersebut. Jangan hardcode port lain.
5. Di **Settings → Networking**, buat public domain Railway. Atur health check path ke `/api/health` bila mengaktifkan health check.
6. Setelah deploy, buka `https://<domain-railway>/api/health`; hasil yang diharapkan adalah `{"status":"ok"}`.

Schema `ai_notes` sudah dibuat pada Neon branch `production`. Jangan jalankan migrasi otomatis saat image build atau container start. Jika suatu saat perlu migrasi, jalankan manual dari lingkungan aman menggunakan URL direct/unpooled; `DATABASE_URL_UNPOOLED` tidak dibutuhkan oleh service runtime.

### Frontend di Vercel

1. Buat Vercel Project dari repository yang sama dan set **Root Directory** ke `frontend`.
2. `frontend/vercel.json` mengatur `bun install`, `bun run build`, output `dist`, dan fallback SPA ke `index.html`.
3. Tambahkan `VITE_API_URL=https://<domain-railway>/api` pada Vercel Project Settings untuk Production dan Preview sesuai domain API yang digunakan.
4. Pastikan `CORS_ORIGIN` di Railway berisi origin Vercel yang tepat (scheme + hostname, tanpa `/api`). Jika memakai preview domain, tambahkan origin preview yang memang akan digunakan.

Setelah keduanya deploy, verifikasi health check, pembuatan sesi, AI draft, dan penyimpanan catatan. Catat URL serta bukti Network/Lighthouse pada `docs/assignment-checklist.md`. Jangan masukkan `GOOGLE_GEMINI_API`, `DATABASE_URL`, atau `JWT_SECRET` ke variabel `VITE_*`.
