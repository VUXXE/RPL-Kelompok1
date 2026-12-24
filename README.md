# Perpustakaan Freedom (Freedom Institute)

Platform Digital Manajemen Perpustakaan, Katalog OPAC Real-Time, Meja Sirkulasi HID, Stock Opname, dan Reservasi Ruang Diskusi **Jakarta Freedom (Freedom Institute)** yang dibangun dengan **TanStack Start**, **Tailwind CSS**, **Drizzle ORM**, dan **Cloudflare Workers + D1** (zero external database setup).

- **Live Production (Cloudflare Workers + D1):** https://perpustakaan-freedom.bdrrhmnhnn.workers.dev
- **Desain UI/UX (Figma):** https://www.figma.com/design/IQHVsbUJopZWwQiDsG3NDc/Perpustakaan-Freedom?node-id=0-1
- **Repository GitHub:** https://github.com/VUXXE/RPL-Kelompok1.git

---

## Tim Penyusun (Kelompok 1 — Rekayasa Perangkat Lunak)

| Nama | NIM |
| --- | --- |
| Zahwa Salsabilla | 202343502473 |
| Rahman Muzakki | 202343502478 |
| Asy-Syahid Abdurrahman Hanan Taqiyya | 202343502436 |

---

## Stack Teknologi

- **Framework Full-Stack & Routing:** TanStack Start (`@tanstack/react-start`), TanStack Router, React 19, Vite
- **Bahasa & Validasi:** TypeScript (strict), Zod
- **UI & Styling:** Tailwind CSS v4, `class-variance-authority`, `lucide-react`
- **Database & ORM:** Cloudflare D1 (SQLite) + Drizzle ORM (`drizzle-orm`, `drizzle-kit`)
- **Keamanan & Utilitas:** `bcryptjs` (password hashing), cookie sesi `HttpOnly` bertanda tangan (`HMAC`/token), `qrcode` (kartu anggota digital), `escapeCsvCell` (mitigasi formula injection CSV)
- **Pengujian & Kualitas Kode:** Vitest (`better-sqlite3` in-memory test harness), ESLint, Prettier, Wrangler types

---

## Peta Fitur & Route Aplikasi

### 1. Portal Publik & Autentikasi
| Route | Sumber File | Fungsi Utama |
| --- | --- | --- |
| `/` | [`src/routes/index.tsx`](./src/routes/index.tsx) | Beranda publik, koleksi unggulan, ringkasan layanan, dan presensi kunjungan cepat anggota/tamu (`FR-29`). |
| `/opac` | [`src/routes/opac.tsx`](./src/routes/opac.tsx) | Katalog OPAC real-time (`FR-7..FR-11`) dengan filter tipe koleksi & ketersediaan rak, koleksi terkait DDC, ulasan terverifikasi, dan modal Usulan Disetujui. |
| `/login` | [`src/routes/login.tsx`](./src/routes/login.tsx) | Login Email atau NIK/NPM untuk `MEMBER` & `LIBRARIAN`, lengkap dengan tombol demo sekali klik serta proteksi brute-force `NFR-13`. |
| `/register` | [`src/routes/register.tsx`](./src/routes/register.tsx) | Pendaftaran mandiri akun Pemustaka baru. |

### 2. Portal Pemustaka (`/member/*`)
Dilindungi oleh layout guard [`src/routes/member.tsx`](./src/routes/member.tsx) dan dilengkapi navigasi sidebar + pencarian cepat OPAC `Cmd/Ctrl+K`:

| Route | Sumber File | Fungsi Utama |
| --- | --- | --- |
| `/member` | [`src/routes/member/index.tsx`](./src/routes/member/index.tsx) | Dasbor Pemustaka: 4 kartu KPI, jatuh tempo terdekat, kartu anggota QR digital, rekomendasi koleksi DDC, dan status usulan buku. |
| `/member/pinjaman` | [`src/routes/member/pinjaman.tsx`](./src/routes/member/pinjaman.tsx) | Daftar pinjaman aktif & riwayat, perpanjangan mandiri +7 hari (`BR-2`, `BR-4`), serta pengiriman ulasan/rating terverifikasi (`FR-26`). |
| `/member/usulan` | [`src/routes/member/usulan.tsx`](./src/routes/member/usulan.tsx) | Pengajuan usulan pengadaan buku baru beserta alasan akademik dan pelacakan status kurasi (`FR-23..FR-25`). |
| `/member/ruang-diskusi` | [`src/routes/member/ruang-diskusi.tsx`](./src/routes/member/ruang-diskusi.tsx) | Jadwal ruang diskusi (`08:00–18:00 WIB`), pemesanan slot, dan manajemen booking pribadi (`FR-36..FR-37`, `BR-6`). |
| `/member/profil` | [`src/routes/member/profil.tsx`](./src/routes/member/profil.tsx) | Pembaruan profil pemustaka dan ubah kata sandi dengan verifikasi kata sandi lama (`FR-12`). |

### 3. Portal Pustakawan / Admin Desk (`/admin/*`)
Dilindungi oleh RBAC guard khusus `LIBRARIAN` (`FR-5`) di [`src/routes/admin.tsx`](./src/routes/admin.tsx) dan validasi server [`src/server/admin-fns.ts`](./src/server/admin-fns.ts):

| Route | Sumber File | Fungsi Utama |
| --- | --- | --- |
| `/admin` | [`src/routes/admin/index.tsx`](./src/routes/admin/index.tsx) | Dasbor Administrator: KPI perpustakaan, filter kalender Asia/Jakarta (`Hari Ini`, `7 Hari`, `30 Hari`), grafik batang kunjungan 7 hari, log kunjungan terbaru, dan quick booking ruang. |
| `/admin/members` | [`src/routes/admin/members.tsx`](./src/routes/admin/members.tsx) | Direktori anggota, pendaftaran anggota baru, toolbar aksi massal (`Verifikasi`, `Tangguhkan`, `Ekspor CSV` aman formula), dan panel detail anggota. |
| `/admin/buku` | [`src/routes/admin/buku.tsx`](./src/routes/admin/buku.tsx) | Katalog koleksi DDC, pendaftaran koleksi baru & barcode eksemplar fisik, serta pembaruan kondisi (`AVAILABLE`, `MAINTENANCE`, `LOST`). |
| `/admin/pinjaman` | [`src/routes/admin/pinjaman.tsx`](./src/routes/admin/pinjaman.tsx) | Meja sirkulasi dual-barcode HID (`QR/ID Anggota` + `Barcode Buku`), klaim & pengembalian atomik (`BR-1..BR-5`), denda Rp 1.000/hari, dan pelunasan denda. |
| `/admin/usulan` | [`src/routes/admin/usulan.tsx`](./src/routes/admin/usulan.tsx) | Kurasi usulan pengadaan (`FR-24`, wajib catatan saat penolakan) dan moderasi ulasan OPAC (`FR-28`). |
| `/admin/kunjungan` | [`src/routes/admin/kunjungan.tsx`](./src/routes/admin/kunjungan.tsx) | Check-in resepsionis cepat (`FR-30`) dan filter kategori (`Semua`, `Anggota`, `Peneliti`, `Umum / Tamu`). |
| `/admin/ruang-diskusi` | [`src/routes/admin/ruang-diskusi.tsx`](./src/routes/admin/ruang-diskusi.tsx) | Matriks slot ruang diskusi `08:00–18:00`, check-in/selesai/batal booking, serta kontrol kapasitas `<= 8` orang (`BR-6`). |
| `/admin/stock-opname` | [`src/routes/admin/stock-opname.tsx`](./src/routes/admin/stock-opname.tsx) | Audit inventarisasi fisik (`FR-31..FR-32`), pemindaian `MATCHED`/`MISSING`, pemulihan `LOST -> AVAILABLE`, dan penutupan sesi atomik. |
| `/admin/laporan` | [`src/routes/admin/laporan.tsx`](./src/routes/admin/laporan.tsx) | Statistik operasional, distribusi kunjungan & DDC terpopuler, unduh CSV (4 dataset), serta mode cetak PDF (`FR-33..FR-35`). |

---

## Aturan Bisnis & Keamanan Utama

- **`BR-1` (Kuota Pinjam):** Batas pinjaman aktif per anggota dikontrol berdasarkan `max_loan_quota` (default `3` buku).
- **`BR-2` (Perpanjangan Mandiri):** Setiap pinjaman aktif hanya boleh diperpanjang mandiri maksimal **1 kali** selama **+7 hari**, apabila belum jatuh tempo.
- **`BR-3` (Denda Keterlambatan):** Keterlambatan pengembalian dikenakan denda otomatis **Rp 1.000/hari** berdasarkan kalender `Asia/Jakarta`.
- **`BR-4` (Blokir Tunggakan):** Anggota yang memiliki pinjaman terlambat atau denda `UNPAID` diblokir dari peminjaman baru dan perpanjangan hingga denda diverifikasi `PAID`.
- **`BR-5` (Status & Koleksi Referensi):** Akun `SUSPENDED` tidak dapat meminjam atau memesan ruang; koleksi `is_reference_only` hanya untuk baca di tempat.
- **`BR-6` (Ruang Diskusi):** Jam operasional `08:00–18:00 WIB`, kapasitas `1–8` peserta sesuai ruang aktif, dan anti-bentrok slot waktu.
- **`FR-5` & `NFR-13` (Keamanan):** Pemisahan tegas RBAC `MEMBER` vs `LIBRARIAN`, penguncian sementara setelah 5 kali gagal login dalam 15 menit, serta sanitasi `escapeCsvCell` di [`src/lib/csv.ts`](./src/lib/csv.ts) untuk mencegah CSV Formula Injection.

---

## Skema Database Cloudflare D1

Didefinisikan di [`src/db/schema.ts`](./src/db/schema.ts) dengan 15 tabel:

- `users`, `sessions`, `login_attempts`
- `collections`, `book_copies`
- `borrow_records`, `fine_records`
- `book_requests`, `reviews`
- `stock_opname_sessions`, `stock_opname_items`
- `discussion_rooms`, `room_bookings`
- `visitor_logs`, `audit_logs`

File migrasi & data seed berada di [`drizzle/`](./drizzle):
1. `0000_workable_gabe_jones.sql` — DDL skema lengkap & indeks.
2. `0001_seed.sql` — Seed akun demo, 8 koleksi, 12 eksemplar, ulasan, usulan, ruang diskusi, dan kunjungan awal.
3. `0002_member_demo_seed.sql` — Seed riwayat transaksi peminjaman & jadwal ruang diskusi demo.

---

## Menjalankan Secara Lokal

Prasyarat: **Node.js 22+** dan **pnpm**. Database SQLite D1 lokal dikelola otomatis oleh Wrangler tanpa instalasi PostgreSQL/MySQL terpisah.

```bash
pnpm install
pnpm db:migrate:local
pnpm dev
```

Buka `http://localhost:3000` (atau kunjungi deployment produksi: https://perpustakaan-freedom.bdrrhmnhnn.workers.dev).

### Akun Demo Siap Pakai (Seed)
- **Pustakawan:** `admin@freedom.or.id` / `LIB-001` (sandi: `freedom123`)
- **Anggota:** `ernst@freedom.or.id` / `MEM-0019` (sandi: `freedom123`)

---

## Daftar Skrip & Pengujian

| Perintah | Keterangan |
| --- | --- |
| `pnpm dev` | Menjalankan server pengembangan Vite pada port `3000`. |
| `pnpm build` | Membangun bundle client dan server Worker di `dist/`. |
| `pnpm preview` | Menjalankan pratinjau hasil build secara lokal. |
| `pnpm typecheck` | Menjalankan `wrangler types && tsc --noEmit`. |
| `pnpm lint` | Menjalankan pemeriksaan ESLint. |
| `pnpm check` | Memeriksa format kode menggunakan Prettier. |
| `pnpm test` | Menjalankan semua tes Vitest di [`src/test/`](./src/test), termasuk White Box. |
| `pnpm test:whitebox` | Menampilkan hasil 23 kasus White Box dan grafik cakupan kode di terminal. |
| `pnpm test:whitebox --demo` | Membuka menu interaktif untuk menguji satu modul atau semua modul. |
| `pnpm db:migrate:local` | Menerapkan migrasi & seed ke D1 lokal (`--local -y`). |
| `pnpm db:migrate:remote` | Menerapkan migrasi & seed ke D1 remote Cloudflare (`--remote -y`). |
| `pnpm run deploy` | Menjalankan `pnpm run build && wrangler deploy` ke Cloudflare Workers. |

### Demo White Box di terminal

Setelah `pnpm install`, jalankan perintah berikut dari direktori proyek. Vitest memakai SQLite sementara dengan skema dan data awal dari `drizzle/`. Pengujian bisa berjalan tanpa server aplikasi atau koneksi ke Cloudflare.

```bash
pnpm test:whitebox --demo
```

Ketik **3** lalu tekan **Enter** untuk melihat perhitungan denda empat hari dan perubahan hak pinjam setelah pelunasan. Lanjutkan dengan **5** untuk menguji bentrok jadwal ruang. Tekan **Enter** tanpa pilihan untuk menjalankan seluruh modul, atau ketik **q** lalu **Enter** untuk keluar.

| Perintah langsung | Skenario |
| --- | --- |
| `pnpm test:whitebox WB3` | Pengembalian dan pelunasan denda |
| `pnpm test:whitebox TC-WB5-03` | Bentrok jadwal pukul 11.00–13.00 dengan reservasi pukul 10.00–12.00 |
| `pnpm -s test:whitebox > hasil-whitebox.txt` | Simpan hasil semua kasus sebagai teks tanpa kode warna |

ID kasus, jalur keputusan (`J`), dan kompleksitas siklomatik (`V(G)`) mengikuti [dokumen White Box](./docs/%5BTESTING%5D%20Test_Case_White_Box_Sirkulasi.docx). Setiap baris menampilkan kondisi dan hasil yang diharapkan. Misalnya, `PASS` pada `TC-WB5-03` berarti sistem menolak jadwal yang bentrok dengan kode `409` dan menerima slot berikutnya yang dimulai tepat pukul 12.00.

[Vitest](./src/test/whitebox.test.ts) memeriksa hasil aktual setiap kasus. Saat satu modul dipilih, terminal juga menampilkan jumlah panggilan fungsi dan baris sumber yang dicatat V8. Grafik cakupan menghitung pernyataan, cabang, fungsi, dan baris di seluruh `admin.ts`, `member.ts`, dan `csv.ts` untuk pilihan terakhir. Persentase kasus lulus dan cakupan kode diukur terpisah. Buka `coverage/whitebox/index.html` untuk melihat baris yang belum diuji.

---

## Deploy ke Cloudflare (Free Tier)

1. Login ke Wrangler (`npx wrangler login`) dan buat database D1 gratis bila belum ada:
   ```bash
   npx wrangler d1 create perpustakaan-freedom-db
   ```
2. Pastikan `database_id` pada [`wrangler.jsonc`](./wrangler.jsonc) sesuai dengan ID database D1 akun Anda.
3. Terapkan migrasi & data seed awal ke D1 remote:
   ```bash
   pnpm db:migrate:remote
   ```
4. Deploy aplikasi ke Cloudflare Workers:
   ```bash
   pnpm run deploy
   ```

---

## Struktur Direktori Utama

```text
├── docs/                 # Dokumen RPL (.docx, .md) & diagram UML/ERD (.drawio)
├── drizzle/              # Migrasi SQL & data seed D1
├── public/images/        # Aset logo & ilustrasi beranda
├── src/
│   ├── components/       # UI primitives, brand logo, layout shell, & komponen portal
│   ├── db/               # Konfigurasi D1/Drizzle & definisi 15 tabel schema
│   ├── lib/              # Utilitas tanggal Asia/Jakarta, sanitasi CSV, & helper UI
│   ├── routes/           # File-based routes TanStack Start (Publik, /member/*, /admin/*)
│   ├── server/           # Logika domain, cookie sesi, & server functions RPC
│   └── test/             # Automated unit & integration tests (Vitest + SQLite in-memory)
├── wrangler.jsonc        # Konfigurasi Cloudflare Workers & binding D1
└── package.json
```

---

## Dokumentasi RPL

Seluruh dokumen akademik & pengujian RPL tersimpan rapi di folder [`docs/`](./docs):
- [Cover.docx](./docs/Cover.docx), [Nama Kelompok.docx](./docs/Nama%20Kelompok.docx), [Latar Belakang.docx](./docs/Latar%20Belakang.docx), [SRS.docx](./docs/SRS.docx)
- Diagram UML & Database:
  - [Use_Case_Diagram.drawio](./docs/Use_Case_Diagram.drawio)
  - [Activity-Diagram-Satu-Halaman.drawio](./docs/Activity-Diagram-Satu-Halaman.drawio)
  - [Class-Diagram.drawio](./docs/Class-Diagram.drawio)
  - [Object-Diagram.drawio](./docs/Object-Diagram.drawio)
  - [Sequence-Diagram.drawio](./docs/Sequence-Diagram.drawio)
  - [State-Machine Diagram.drawio](./docs/State-Machine%20Diagram.drawio)
  - [ERD-Struktur-Database.drawio](./docs/ERD-Struktur-Database.drawio)
- Desain & Repository:
  - [Figma.md](./docs/Figma.md) & [Figma.docx](./docs/Figma.docx)
  - [Github.md](./docs/Github.md) & [Github.docx](./docs/Github.docx)
- Pengujian:
  - [`[TESTING] Test_Case_Black_Box.docx`](./docs/%5BTESTING%5D%20Test_Case_Black_Box.docx)
  - [`[TESTING] Test_Case_White_Box_Sirkulasi.docx`](./docs/%5BTESTING%5D%20Test_Case_White_Box_Sirkulasi.docx)
