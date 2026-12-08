# Perpustakaan Freedom (Freedom Institute)

Platform Digital Manajemen Perpustakaan dan Katalog OPAC Jakarta Freedom dibangun dengan **TanStack Start**, **Tailwind CSS**, **Drizzle ORM**, dan **Cloudflare Workers + D1** (zero external database setup).

## Menjalankan Secara Lokal

Cukup Node.js 22+ dan `pnpm` (database SQLite lokal D1 dikelola otomatis oleh Wrangler):

```bash
pnpm install
pnpm db:migrate:local
pnpm dev
```

Buka `http://localhost:3000` (atau kunjungi deployment produksi: `https://perpustakaan-freedom.bdrrhmnhnn.workers.dev`).

### Akun Demo Siap Pakai (Seed)
- **Pustakawan:** `admin@freedom.or.id` / `LIB-001` (sandi: `freedom123`)
- **Anggota:** `ernst@freedom.or.id` / `MEM-0019` (sandi: `freedom123`)

## Pengujian & Pemeriksaan

```bash
pnpm test
pnpm typecheck
pnpm lint
pnpm build
```

## Deploy ke Cloudflare (Free Tier)

1. Buat database D1 gratis di akun Cloudflare Anda:
   ```bash
   npx wrangler d1 create perpustakaan-freedom-db
   ```
2. Salin `database_id` hasil perintah di atas ke `wrangler.jsonc`.
3. Terapkan migrasi & data awal ke D1 remote:
   ```bash
   pnpm db:migrate:remote
   ```
4. Deploy aplikasi ke Cloudflare Workers:
   ```bash
   pnpm deploy
   ```

## Dokumentasi RPL

Seluruh dokumen akademik & pengujian RPL tersimpan rapi di folder [`docs/`](./docs):
- [Cover.docx](./docs/Cover.docx), [Nama Kelompok.docx](./docs/Nama%20Kelompok.docx), [Latar Belakang.docx](./docs/Latar%20Belakang.docx), [SRS.docx](./docs/SRS.docx)
- Diagram UML & Database (`.drawio`): Use Case, Activity, Class, Object, Sequence, State Machine, dan ERD
- [Figma.md](./docs/Figma.md) & [Figma.docx](./docs/Figma.docx)
- [Github.md](./docs/Github.md) & [Github.docx](./docs/Github.docx)
- [`[TESTING] Test_Case_Black_Box.docx`](./docs/%5BTESTING%5D%20Test_Case_Black_Box.docx)
- [`[TESTING] Test_Case_White_Box_Sirkulasi.docx`](./docs/%5BTESTING%5D%20Test_Case_White_Box_Sirkulasi.docx)
