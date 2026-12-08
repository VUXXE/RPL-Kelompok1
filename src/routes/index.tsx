import * as React from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight, BookOpen, CheckCircle2, ClipboardList, Users } from 'lucide-react'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Modal } from '#/components/ui/modal'
import { getCurrentUserFn } from '#/server/auth-fns'
import { getLandingSummaryFn, submitGuestbookFn } from '#/server/catalog-fns'

export const Route = createFileRoute('/')({
  loader: async () => {
    const [summary, user] = await Promise.all([
      getLandingSummaryFn(),
      getCurrentUserFn(),
    ])
    return { summary, user }
  },
  component: LandingPage,
})

function toneToVariant(tone: 'success' | 'warning' | 'info' | 'danger') {
  if (tone === 'success') return 'success'
  if (tone === 'warning') return 'warning'
  if (tone === 'info') return 'info'
  return 'danger'
}

function LandingPage() {
  const { summary, user } = Route.useLoaderData()
  const [guestModalOpen, setGuestModalOpen] = React.useState(false)
  const [guestName, setGuestName] = React.useState(user?.fullName ?? '')
  const [guestInstitution, setGuestInstitution] = React.useState(
    user?.institution ?? '',
  )
  const [memberCodeOrNik, setMemberCodeOrNik] = React.useState(
    user?.nikNpm ?? '',
  )
  const [purpose, setPurpose] = React.useState('')
  const [guestSubmitting, setGuestSubmitting] = React.useState(false)
  const [guestError, setGuestError] = React.useState<string | null>(null)
  const [guestSuccess, setGuestSuccess] = React.useState<string | null>(null)

  async function handleGuestbookSubmit(e: React.FormEvent) {
    e.preventDefault()
    setGuestError(null)
    setGuestSuccess(null)
    setGuestSubmitting(true)
    try {
      const res = await submitGuestbookFn({
        data: {
          memberCodeOrNik: memberCodeOrNik || undefined,
          guestName,
          guestInstitution,
          purpose,
        },
      })
      if (!res.ok) {
        setGuestError(res.error)
      } else {
        setGuestSuccess(
          res.isRegisteredMember
            ? 'Presensi anggota berhasil dicatat ke buku tamu.'
            : 'Presensi pengunjung umum berhasil dicatat ke buku tamu.',
        )
        setPurpose('')
      }
    } catch {
      setGuestError('Gagal menyimpan presensi buku tamu. Silakan coba lagi.')
    } finally {
      setGuestSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#111827]">
      {/* Dark Editorial Hero */}
      <header className="relative overflow-hidden bg-[#0E0506] text-white">
        <img
          src="/images/hero-bg.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-55"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0E0506]/90 via-[#0E0506]/65 to-[#0E0506]/35"
        />

        <div className="relative mx-auto max-w-6xl px-5 sm:px-8">
          <nav className="flex flex-wrap items-center justify-between gap-4 py-6">
            <Link
              to="/"
              className="inline-flex items-center gap-3 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <img
                src="/images/logo-emblem.png"
                alt="Logo Perpustakaan Freedom"
                className="h-8 w-8 rounded-full object-cover"
              />
              <span className="text-sm font-bold tracking-tight text-white">
                Perpustakaan Freedom
              </span>
            </Link>

            <div className="flex flex-wrap items-center gap-3 sm:gap-6">
              <Link
                to="/opac"
                className="text-sm font-medium text-[#E5E7EB] transition-colors hover:text-white"
              >
                Katalog OPAC
              </Link>
              <a
                href="#layanan"
                className="text-sm font-medium text-[#E5E7EB] transition-colors hover:text-white"
              >
                Layanan
              </a>
              <button
                type="button"
                onClick={() => setGuestModalOpen(true)}
                className="text-sm font-medium text-[#E5E7EB] transition-colors hover:text-white cursor-pointer"
              >
                Buku Tamu
              </button>

              {user ? (
                <Link
                  to={user.role === 'LIBRARIAN' ? '/admin' : '/member'}
                  className="inline-flex h-10 items-center rounded-lg bg-[#87000E] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#6B1822]"
                >
                  {user.role === 'LIBRARIAN' ? 'Dasbor Admin' : 'Portal Anggota'}
                </Link>
              ) : (
                <div className="flex items-center gap-3">
                  <Link
                    to="/login"
                    className="text-sm font-semibold text-white transition-colors hover:text-[#FCE7E9]"
                  >
                    Masuk
                  </Link>
                  <Link
                    to="/register"
                    className="inline-flex h-10 items-center rounded-lg bg-[#87000E] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#6B1822]"
                  >
                    Daftar Anggota
                  </Link>
                </div>
              )}
            </div>
          </nav>

          <div className="max-w-2xl pt-14 pb-24 sm:pt-20 sm:pb-32">
            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl sm:leading-[1.12]">
              Akses Terbuka Literatur Kebebasan dan Ekonomi Politik.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#E5E7EB]">
              Telusuri katalog OPAC secara langsung, pinjam hingga 3 buku
              koleksi fisik, atau reservasi ruang diskusi berkapasitas 8 orang.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/opac"
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#87000E] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#6B1822]"
              >
                <span>Cari Katalog OPAC</span>
              </Link>
              <button
                type="button"
                onClick={() => setGuestModalOpen(true)}
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/15 cursor-pointer"
              >
                <ClipboardList className="h-4 w-4" />
                <span>Isi Buku Tamu</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Live Shelf Preview Section */}
      <section className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <h2 className="text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
              Cek ketersediaan rak secara langsung.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#6B7280]">
              Pengunjung dapat menelusuri judul buku teks, jurnal internasional,
              nomor panggil DDC, dan lokasi rak fisik tanpa harus masuk akun
              terlebih dahulu.
            </p>
            <div className="mt-5 flex items-center gap-6 text-xs font-semibold text-[#374151]">
              <span>{summary.totalCollections} judul terindeks</span>
              <span>{summary.availableCollections} judul siap baca/pinjam</span>
            </div>
            <Link
              to="/opac"
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#87000E] hover:text-[#6B1822]"
            >
              <span>Buka Katalog OPAC Lengkap</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#E5E7EB] bg-white lg:col-span-7">
            <div className="flex items-center justify-between border-b border-[#E5E7EB] bg-[#F9FAFB] px-5 py-3 text-xs font-semibold text-[#6B7280]">
              <span>Judul Koleksi & Pengarang</span>
              <span>Lokasi Rak & Status</span>
            </div>
            <div className="divide-y divide-[#E5E7EB]">
              {summary.featuredCollections.map((item) => (
                <Link
                  key={item.id}
                  to="/opac"
                  search={{ selected: item.id }}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-[#F9FAFB]"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#111827]">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[#6B7280]">
                      {item.author} · DDC {item.ddcCode}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-medium text-[#374151]">
                      {item.primaryRack}
                    </span>
                    <Badge variant={toneToVariant(item.availabilityTone)}>
                      {item.availabilityLabel}
                    </Badge>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Services Section */}
      <section
        id="layanan"
        className="border-t border-[#E5E7EB] bg-[#F9FAFB] py-16 sm:py-20"
      >
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-5 sm:px-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
              Membaca di tempat atau meminjam untuk riset.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#6B7280]">
              Seluruh aturan sirkulasi dan reservasi ruang tercatat secara
              transparan di dasbor anggota.
            </p>
          </div>

          <div className="divide-y divide-[#E5E7EB] border-t border-b border-[#E5E7EB] lg:col-span-7">
            <div className="flex flex-col justify-between gap-2 py-6 sm:flex-row sm:items-start">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#111827]">
                  <BookOpen className="h-4 w-4 text-[#87000E]" />
                  <span>Peminjaman Koleksi Anggota</span>
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
                  Anggota aktif dapat meminjam maksimal 3 eksemplar buku
                  sekaligus selama 7 hari kalender, dengan opsi 1 kali
                  perpanjangan mandiri.
                </p>
              </div>
              <span className="shrink-0 text-xs font-semibold text-[#87000E]">
                Maks. 3 buku · 7 hari
              </span>
            </div>

            <div className="flex flex-col justify-between gap-2 py-6 sm:flex-row sm:items-start">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#111827]">
                  <Users className="h-4 w-4 text-[#87000E]" />
                  <span>Ruang Diskusi Kapasitas 8 Orang</span>
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
                  Tersedia {summary.activeRoomsCount} ruang diskusi tertutup
                  dengan Wi-Fi gratis yang dapat dipesan sesuai slot jam harian.
                </p>
              </div>
              <span className="shrink-0 text-xs font-semibold text-[#87000E]">
                Maks. 8 peserta/ruang
              </span>
            </div>

            <div className="flex flex-col justify-between gap-2 py-6 sm:flex-row sm:items-start">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#111827]">
                  <CheckCircle2 className="h-4 w-4 text-[#87000E]" />
                  <span>Usulan Pengadaan & Ulasan Buku</span>
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
                  Ajukan judul literatur yang dibutuhkan untuk penelitian dan
                  pantau status kurasi pustakawan secara terbuka (
                  {summary.approvedRequestsCount} usulan disetujui).
                </p>
              </div>
              <span className="shrink-0 text-xs font-semibold text-[#87000E]">
                Kurasi transparan
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Dark CTA Banner */}
      <section className="bg-[#0E0506] text-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-5 py-14 sm:flex-row sm:items-center sm:px-8">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-white">
              Satu kartu anggota digital untuk seluruh akses.
            </h2>
            <p className="mt-2 text-sm text-[#E5E7EB]">
              Daftar mandiri menggunakan NIK atau NPM untuk mendapatkan kartu QR
              digital dan mengelola pinjaman.
            </p>
          </div>
          <Link
            to="/register"
            className="inline-flex h-11 shrink-0 items-center rounded-lg bg-[#87000E] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#6B1822]"
          >
            Daftar Anggota Baru
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#E5E7EB] bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-5 py-6 sm:flex-row sm:items-center sm:px-8">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <img
              src="/images/logo-emblem.png"
              alt="Logo Perpustakaan Freedom"
              className="h-6 w-6 rounded-full object-cover"
            />
            <span className="text-xs font-bold text-[#111827]">
              Perpustakaan Freedom - Freedom Institute
            </span>
          </Link>
          <div className="flex items-center gap-5 text-xs font-semibold text-[#374151]">
            <Link to="/opac" className="hover:text-[#111827]">
              Katalog OPAC
            </Link>
            <Link to="/login" className="hover:text-[#111827]">
              Masuk
            </Link>
            <Link to="/register" className="text-[#87000E] hover:text-[#6B1822]">
              Daftar Anggota
            </Link>
          </div>
        </div>
      </footer>

      {/* Public Visitor Guestbook Modal (FR-30) */}
      <Modal
        open={guestModalOpen}
        onClose={() => setGuestModalOpen(false)}
        title="Catat Presensi Buku Tamu"
        description="Isi presensi kunjungan Perpustakaan Freedom Institute (pengunjung umum maupun anggota)."
      >
        <form onSubmit={handleGuestbookSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#111827]">
              ID Anggota / NIK / NPM (Opsional)
            </label>
            <Input
              value={memberCodeOrNik}
              onChange={(e) => setMemberCodeOrNik(e.target.value)}
              placeholder="Contoh: MEM-0019 (kosongkan jika tamu umum)"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#111827]">
              Nama Lengkap
            </label>
            <Input
              required
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Masukkan nama lengkap pengunjung"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#111827]">
              Instansi / Universitas
            </label>
            <Input
              required
              value={guestInstitution}
              onChange={(e) => setGuestInstitution(e.target.value)}
              placeholder="Contoh: Universitas Indonesia / Umum"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#111827]">
              Keperluan Kunjungan
            </label>
            <Input
              required
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="Contoh: Riset literatur ekonomi politik"
            />
          </div>

          {guestError ? (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#DC2626]">
              {guestError}
            </p>
          ) : null}
          {guestSuccess ? (
            <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
              {guestSuccess}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setGuestModalOpen(false)}
            >
              Tutup
            </Button>
            <Button type="submit" disabled={guestSubmitting}>
              {guestSubmitting ? 'Menyimpan...' : 'Simpan Presensi'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
