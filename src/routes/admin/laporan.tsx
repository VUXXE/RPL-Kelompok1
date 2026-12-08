import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import {
  BarChart3,
  BookOpen,
  Download,
  FileSpreadsheet,
  Printer,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { SegmentedTabs } from '#/components/ui/segmented-tabs'
import { triggerCsvDownload } from '#/lib/csv'
import { exportReportCsvFn, getAdminReportsFn } from '#/server/admin-fns'

export const Route = createFileRoute('/admin/laporan')({
  loader: async () => {
    const reports = await getAdminReportsFn()
    return { reports }
  },
  component: AdminReportsPage,
})

function AdminReportsPage() {
  const { reports } = Route.useLoaderData()
  const [viewMode, setViewMode] = React.useState<'summary' | 'table'>('summary')
  const [downloading, setDownloading] = React.useState<string | null>(null)
  const [downloadError, setDownloadError] = React.useState<string | null>(null)

  async function downloadDataset(
    dataset: 'sirkulasi' | 'kunjungan' | 'denda' | 'stock-opname',
  ) {
    setDownloading(dataset)
    setDownloadError(null)
    try {
      const res = await exportReportCsvFn({ data: { dataset } })
      triggerCsvDownload(res.filename, res.csv)
    } catch (err) {
      setDownloadError(
        err instanceof Error
          ? err.message
          : 'Gagal mengunduh laporan CSV. Silakan coba lagi.',
      )
    } finally {
      setDownloading(null)
    }
  }

  const maxInst = Math.max(1, ...reports.institutions.map((i) => i.count))
  const maxDdc = Math.max(1, ...reports.popularDdc.map((d) => d.count))

  const archives: Array<{
    key: 'sirkulasi' | 'kunjungan' | 'denda' | 'stock-opname'
    title: string
    desc: string
  }> = [
    {
      key: 'sirkulasi',
      title: 'Rekapitulasi Sirkulasi Peminjaman & Pengembalian',
      desc: 'Daftar lengkap transaksi aktif, jatuh tempo, tanggal kembali, dan denda keterlambatan.',
    },
    {
      key: 'kunjungan',
      title: 'Rekapitulasi Presensi Kunjungan Pemustaka',
      desc: 'Log pengunjung anggota terdaftar maupun tamu umum berdasarkan instansi dan keperluan.',
    },
    {
      key: 'denda',
      title: 'Rekapitulasi Pendapatan & Status Denda',
      desc: 'Rincian denda terlambat Rp 1.000/hari yang telah dilunasi maupun masih tertunggak.',
    },
    {
      key: 'stock-opname',
      title: 'Laporan Audit Fisik Stock Opname Terakhir',
      desc: 'Hasil pencocokan barcode eksemplar fisik pada sesi inventarisasi terakhir.',
    },
  ]

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-[#111827]">
            Laporan Operasional
          </h1>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Statistik sirkulasi, kunjungan, pendapatan denda, dan ekspor arsip CSV / PDF (FR-33 hingga FR-35)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 print:hidden">
          <SegmentedTabs<'summary' | 'table'>
            ariaLabel="Tampilan laporan"
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: 'summary', label: 'Ringkasan' },
              { value: 'table', label: 'Tabel' },
            ]}
          />

          <Button
            size="sm"
            variant="secondary"
            disabled={downloading === 'sirkulasi'}
            onClick={() => {
              void downloadDataset('sirkulasi')
            }}
          >
            <Download className="h-3.5 w-3.5" />
            <span>Ekspor CSV</span>
          </Button>

          <Button size="sm" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" />
            <span>Ekspor PDF</span>
          </Button>
        </div>
      </div>

      {downloadError && (
        <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700 print:hidden">
          <span>{downloadError}</span>
          <button type="button" onClick={() => setDownloadError(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B7280]">
              Total Kunjungan
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FCE7E9] text-[#87000E]">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#111827]">
            {reports.summary.totalVisitors}
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">
            {reports.summary.memberVisits} anggota · {reports.summary.guestVisits} tamu
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B7280]">
              Total Sirkulasi
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
              <BookOpen className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#111827]">
            {reports.summary.totalBorrows}
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">
            {reports.summary.returnedBorrows} selesai dikembalikan
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B7280]">
              Denda Terkumpul
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#111827]">
            Rp {reports.summary.totalFinesCollected.toLocaleString('id-ID')}
          </p>
          <p className="mt-1 text-xs text-[#D63B2F]">
            Belum lunas: Rp{' '}
            {reports.summary.totalFinesOutstanding.toLocaleString('id-ID')}
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B7280]">
              Usulan Disetujui
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <BarChart3 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#111827]">
            {reports.summary.approvedRequests}
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">Rekomendasi pengadaan</p>
        </div>
      </div>

      {viewMode === 'summary' ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Kunjungan per Kategori Instansi */}
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
            <h2 className="mb-4 text-sm font-bold text-[#111827]">
              Kunjungan per Kategori Instansi
            </h2>
            <div className="space-y-3">
              {reports.institutions.map((item) => {
                const pct = Math.round((item.count / maxInst) * 100)
                return (
                  <div key={item.name}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-semibold text-[#111827]">
                        {item.name}
                      </span>
                      <span className="font-mono font-bold text-[#374151]">
                        {item.count} kunjungan
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#F3F4F6]">
                      <div
                        className="h-full rounded-full bg-[#101018]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Subjek Koleksi Terpopuler (DDC) */}
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
            <h2 className="mb-4 text-sm font-bold text-[#111827]">
              Subjek Koleksi Terpopuler (DDC)
            </h2>
            <div className="space-y-3">
              {reports.popularDdc.map((item) => {
                const pct = Math.round((item.count / maxDdc) * 100)
                return (
                  <div key={item.code}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="font-semibold text-[#111827]">
                        {item.label}
                      </span>
                      <span className="font-mono font-bold text-[#87000E]">
                        {item.count} peminjaman
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[#F3F4F6]">
                      <div
                        className="h-full rounded-full bg-[#D63B2F]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
          <h2 className="mb-3 text-sm font-bold text-[#111827]">
            Judul Koleksi Paling Sering Dipinjam
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-[#6B7280]">
                  <th className="py-2 pr-3 font-semibold">Peringkat</th>
                  <th className="py-2 pr-3 font-semibold">Judul Koleksi</th>
                  <th className="py-2 text-right font-semibold">Jumlah Pinjam</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6]">
                {reports.popularTitles.map((item, idx) => (
                  <tr key={item.title}>
                    <td className="py-2.5 pr-3 font-mono font-bold text-[#87000E]">
                      #{idx + 1}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-[#111827]">
                      {item.title}
                    </td>
                    <td className="py-2.5 text-right font-mono font-bold">
                      {item.count}x
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Arsip Rekapitulasi Laporan */}
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-[#87000E]" />
            <h2 className="text-sm font-bold text-[#111827]">
              Arsip Rekapitulasi Laporan
            </h2>
          </div>
          <Badge variant="neutral">Format CSV UTF-8 & Cetak PDF</Badge>
        </div>

        <div className="divide-y divide-[#F3F4F6]">
          {archives.map((item) => (
            <div
              key={item.key}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <div>
                <p className="text-xs font-bold text-[#111827]">{item.title}</p>
                <p className="text-[11px] text-[#6B7280]">{item.desc}</p>
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={downloading === item.key}
                  onClick={() => {
                    void downloadDataset(item.key)
                  }}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>
                    {downloading === item.key ? 'Mengunduh...' : 'Unduh CSV'}
                  </span>
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
