# Perpustakaan Freedom (Freedom Institute)

Platform Digital Manajemen Perpustakaan dan Katalog OPAC Jakarta Freedom dibangun dengan **TanStack Start**, **Tailwind CSS**, **Drizzle ORM**, dan **Cloudflare Workers + D1** (zero external database setup).

## Menjalankan Secara Lokal

Cukup Node.js 22+ dan `pnpm` (database SQLite lokal D1 dikelola otomatis oleh Wrangler):

```bash
pnpm install
pnpm db:migrate:local
pnpm dev
```

Buka `http://localhost:3000`.

### Akun Demo (Seed)
- **Anggota:** `ernst@freedom.or.id` / `MEM-0019` · kata sandi `freedom123`
- **Pustakawan:** `admin@freedom.or.id` / `LIB-001` · kata sandi `freedom123`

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
