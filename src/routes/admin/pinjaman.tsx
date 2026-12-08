import * as React from 'react'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import {
  AlertTriangle,
  ArrowLeftRight,
  BookCopy,
  CheckCircle2,
  QrCode,
  RotateCcw,
  ScanBarcode,
  Wallet,
  X,
} from 'lucide-react'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Modal } from '#/components/ui/modal'
import { SegmentedTabs } from '#/components/ui/segmented-tabs'
import { EmptyState } from '#/components/ui/state-feedback'
import { cn } from '#/lib/utils'
import {
  listCirculationFn,
  processBorrowFn,
  processReturnFn,
  verifyFinePaidFn,
} from '#/server/admin-fns'

export const Route = createFileRoute('/admin/pinjaman')({
  validateSearch: (search: Record<string, unknown>): { member?: string } => ({
    member: typeof search.member === 'string' ? search.member : undefined,
  }),
  loader: async () => {
    const transactions = await listCirculationFn()
    return { transactions }
  },
  component: AdminCirculationPage,
})

function AdminCirculationPage() {
  const { transactions } = Route.useLoaderData()
  const { member: initialMember } = Route.useSearch()
  const router = useRouter()

  const [tab, setTab] = React.useState<
    'ALL' | 'ACTIVE' | 'OVERDUE' | 'RETURNED'
  >('ALL')
  const [memberScan, setMemberScan] = React.useState(initialMember || '')
  const [bookScan, setBookScan] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [feedback, setFeedback] = React.useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  const [returnTarget, setReturnTarget] = React.useState<
    (typeof transactions)[number] | null
  >(null)
  const [payImmediately, setPayImmediately] = React.useState(true)

  const memberInputRef = React.useRef<HTMLInputElement>(null)
  const bookInputRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    if (initialMember) {
      setMemberScan(initialMember)
      bookInputRef.current?.focus()
    }
  }, [initialMember])

  const filtered = React.useMemo(() => {
    return transactions.filter((t) => {
      if (tab === 'ALL') return true
      if (tab === 'ACTIVE') return t.status === 'ACTIVE'
      if (tab === 'OVERDUE') return t.status === 'OVERDUE'
      return t.status === 'RETURNED'
    })
  }, [transactions, tab])

  const activeCount = transactions.filter((t) => t.status === 'ACTIVE').length
  const overdueCount = transactions.filter((t) => t.status === 'OVERDUE').length
  const returnedCount = transactions.filter(
    (t) => t.status === 'RETURNED',
  ).length
  const unpaidFineTotal = transactions
    .filter((t) => t.fineStatus === 'UNPAID')
    .reduce((acc, t) => acc + t.fineAmount, 0)

  async function handleBorrow(e: React.FormEvent) {
    e.preventDefault()
    setFeedback(null)
    setBusy(true)
    try {
      const res = await processBorrowFn({
        data: { memberIdentifier: memberScan, barcode: bookScan },
      })
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.error })
        return
      }
      setFeedback({
        type: 'success',
        text: `Peminjaman berhasil: "${res.title}" untuk ${memberScan} (Jatuh tempo ${res.dueDate}).`,
      })
      setBookScan('')
      bookInputRef.current?.focus()
      await router.invalidate()
    } finally {
      setBusy(false)
    }
  }

  async function handleQuickReturn() {
    if (!bookScan.trim()) {
      setFeedback({
        type: 'error',
        text: 'Pindai atau masukkan barcode eksemplar buku untuk pengembalian.',
      })
      bookInputRef.current?.focus()
      return
    }
    setFeedback(null)
    setBusy(true)
    try {
      const res = await processReturnFn({
        data: { barcodeOrBorrowId: bookScan.trim(), payImmediately: false },
      })
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.error })
        return
      }
      setFeedback({
        type: 'success',
        text:
          res.fineAmount > 0
            ? `Pengembalian diproses (${res.daysOverdue} hari terlambat, denda Rp ${res.fineAmount.toLocaleString('id-ID')}).`
            : 'Pengembalian berhasil diproses tepat waktu tanpa denda.',
      })
      setBookScan('')
      await router.invalidate()
    } finally {
      setBusy(false)
    }
  }

  async function confirmReturnModal() {
    if (!returnTarget) return
    setBusy(true)
    setFeedback(null)
    try {
      const res = await processReturnFn({
        data: {
          barcodeOrBorrowId: returnTarget.id,
          payImmediately,
        },
      })
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.error })
        return
      }
      setFeedback({
        type: 'success',
        text:
          res.fineAmount > 0
            ? `"${returnTarget.collectionTitle}" dikembalikan. Denda Rp ${res.fineAmount.toLocaleString('id-ID')} (${payImmediately ? 'Lunas' : 'Belum Lunas'}).`
            : `"${returnTarget.collectionTitle}" dikembalikan dan tersedia kembali di rak.`,
      })
      setReturnTarget(null)
      await router.invalidate()
    } finally {
      setBusy(false)
    }
  }

  async function handleVerifyFine(fineId: string) {
    setBusy(true)
    setFeedback(null)
    try {
      const res = await verifyFinePaidFn({ data: { fineId } })
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.error })
        return
      }
      setFeedback({
        type: 'success',
        text: 'Pelunasan denda berhasil diverifikasi. Hak pinjam anggota aktif kembali.',
      })
      await router.invalidate()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-[#111827]">
            Sirkulasi Pinjaman
          </h1>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Meja sirkulasi peminjaman & pengembalian berbasis pemindai barcode HID (BR-1 hingga BR-5)
          </p>
        </div>

        <SegmentedTabs<'ALL' | 'ACTIVE' | 'OVERDUE' | 'RETURNED'>
          ariaLabel="Filter transaksi sirkulasi"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'ALL', label: 'Semua', count: transactions.length },
            { value: 'ACTIVE', label: 'Aktif', count: activeCount },
            { value: 'OVERDUE', label: 'Terlambat', count: overdueCount },
            { value: 'RETURNED', label: 'Selesai', count: returnedCount },
          ]}
        />
      </div>

      {feedback && (
        <div
          className={cn(
            'flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-medium',
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700',
          )}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Dual HID Barcode Desk Card */}
      <form
        onSubmit={handleBorrow}
        className="rounded-xl border border-[#E5E7EB] bg-white p-5"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FCE7E9] text-[#87000E]">
              <ArrowLeftRight className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#111827]">
                Input Cepat Pemindai HID (QR Anggota + Barcode Buku)
              </h2>
              <p className="text-xs text-[#6B7280]">
                Tekan Enter setelah memindai untuk peminjaman, atau klik Proses Pengembalian
              </p>
            </div>
          </div>
          <Badge variant="neutral">Denda terlambat: Rp 1.000/hari · Maks. 3 buku</Badge>
        </div>

        <div className="grid grid-cols-1 items-center gap-3 lg:grid-cols-12">
          <div className="relative self-start lg:col-span-4">
            <QrCode className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
            <Input
              ref={memberInputRef}
              value={memberScan}
              onChange={(e) => setMemberScan(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !bookScan.trim()) {
                  e.preventDefault()
                  bookInputRef.current?.focus()
                }
              }}
              placeholder="Pindai QR / ID Anggota (mis. MEM-0019)"
              className="pl-10 font-mono"
            />
          </div>

          <div className="relative self-start lg:col-span-4">
            <ScanBarcode className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
            <Input
              ref={bookInputRef}
              value={bookScan}
              onChange={(e) => setBookScan(e.target.value)}
              placeholder="Pindai Barcode Eksemplar Buku (mis. FI-330-001-A)"
              className="pl-10 font-mono"
            />
          </div>

          <div className="flex flex-wrap gap-2 lg:col-span-4">
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => {
                void handleQuickReturn()
              }}
              className="flex-1 whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Kembalikan</span>
            </Button>
            <Button type="submit" disabled={busy} className="flex-1 whitespace-nowrap">
              <CheckCircle2 className="h-4 w-4" />
              <span>Proses Pinjam</span>
            </Button>
          </div>
        </div>
      </form>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B7280]">
              Sedang Dipinjam
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
              <BookCopy className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#111827]">
            {activeCount}
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">Status aktif berjalan</p>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B7280]">
              Terlambat (Overdue)
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-50 text-[#D63B2F]">
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#D63B2F]">
            {overdueCount}
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">Memblokir pinjam & perpanjang</p>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B7280]">
              Denda Belum Lunas
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#111827]">
            Rp {unpaidFineTotal.toLocaleString('id-ID')}
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">Menunggu verifikasi kasir</p>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B7280]">
              Sudah Dikembalikan
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#111827]">
            {returnedCount}
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">Transaksi selesai</p>
        </div>
      </div>

      {/* Circulation Table */}
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
        <h2 className="mb-3 text-sm font-bold text-[#111827]">
          Daftar Transaksi Peminjaman & Pengembalian ({filtered.length})
        </h2>

        {filtered.length === 0 ? (
          <EmptyState
            title="Belum ada transaksi di kategori ini"
            description="Gunakan pemindai barcode di atas untuk memulai peminjaman atau pengembalian."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-[#6B7280]">
                  <th className="py-2.5 pr-3 font-semibold">Anggota</th>
                  <th className="py-2.5 pr-3 font-semibold">Koleksi & Barcode</th>
                  <th className="py-2.5 pr-3 font-semibold">Periode</th>
                  <th className="py-2.5 pr-3 font-semibold">Denda</th>
                  <th className="py-2.5 pr-3 font-semibold">Status</th>
                  <th className="py-2.5 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6]">
                {filtered.map((t) => (
                  <tr key={t.id} className="hover:bg-[#FAFAFB]">
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-[#111827]">
                        {t.memberName}
                      </p>
                      <p className="font-mono text-[11px] text-[#6B7280]">
                        {t.memberNikNpm}
                      </p>
                    </td>
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-[#111827]">
                        {t.collectionTitle}
                      </p>
                      <p className="font-mono text-[11px] text-[#6B7280]">
                        {t.barcode}
                      </p>
                    </td>
                    <td className="py-3 pr-3 font-mono text-[11px] text-[#374151]">
                      <div>Pinjam: {t.borrowDate}</div>
                      <div>Tempo: {t.dueDate}</div>
                      {t.returnDate && <div>Kembali: {t.returnDate}</div>}
                    </td>
                    <td className="py-3 pr-3 font-mono">
                      {t.fineAmount > 0 ? (
                        <div>
                          <span className="font-bold text-[#D63B2F]">
                            Rp {t.fineAmount.toLocaleString('id-ID')}
                          </span>
                          <div className="mt-0.5">
                            <Badge
                              variant={
                                t.fineStatus === 'PAID'
                                  ? 'success'
                                  : t.fineStatus === 'UNPAID'
                                    ? 'danger'
                                    : 'warning'
                              }
                            >
                              {t.fineStatus === 'PAID'
                                ? 'Lunas'
                                : t.fineStatus === 'UNPAID'
                                  ? 'Belum Lunas'
                                  : 'Estimasi (Aktif)'}
                            </Badge>
                          </div>
                        </div>
                      ) : (
                        <span className="text-[#6B7280]">Rp 0</span>
                      )}
                    </td>
                    <td className="py-3 pr-3">
                      <Badge
                        variant={
                          t.status === 'RETURNED'
                            ? 'neutral'
                            : t.status === 'OVERDUE'
                              ? 'danger'
                              : 'success'
                        }
                      >
                        {t.status === 'RETURNED'
                          ? 'Dikembalikan'
                          : t.status === 'OVERDUE'
                            ? `Terlambat ${t.daysOverdue}h`
                            : 'Dipinjam'}
                      </Badge>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        {t.status !== 'RETURNED' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={busy}
                            onClick={() => {
                              setPayImmediately(true)
                              setReturnTarget(t)
                            }}
                          >
                            Kembalikan
                          </Button>
                        )}
                        {t.fineId && t.fineStatus === 'UNPAID' && (
                          <Button
                            size="sm"
                            disabled={busy}
                            onClick={() => {
                              if (t.fineId) {
                                void handleVerifyFine(t.fineId)
                              }
                            }}
                          >
                            Lunasi Denda
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Return Verification Modal */}
      <Modal
        open={Boolean(returnTarget)}
        onClose={() => setReturnTarget(null)}
        title="Konfirmasi Pengembalian Buku"
        description={
          returnTarget
            ? `${returnTarget.collectionTitle} (${returnTarget.barcode}) oleh ${returnTarget.memberName}.`
            : ''
        }
      >
        {returnTarget && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-3.5 text-xs">
              <div className="flex justify-between py-1">
                <span className="text-[#6B7280]">Jatuh Tempo</span>
                <span className="font-mono font-bold text-[#111827]">
                  {returnTarget.dueDate}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-[#6B7280]">Keterlambatan</span>
                <span className="font-mono font-bold text-[#111827]">
                  {returnTarget.daysOverdue} hari
                </span>
              </div>
              <div className="flex justify-between border-t border-[#E5E7EB] pt-2 mt-1">
                <span className="font-semibold text-[#111827]">
                  Total Denda (Rp 1.000/hari)
                </span>
                <span className="font-mono font-extrabold text-[#D63B2F]">
                  Rp {returnTarget.fineAmount.toLocaleString('id-ID')}
                </span>
              </div>
            </div>

            {returnTarget.fineAmount > 0 && (
              <label className="flex items-center gap-2 text-xs font-medium text-[#374151]">
                <input
                  type="checkbox"
                  checked={payImmediately}
                  onChange={(e) => setPayImmediately(e.target.checked)}
                  className="h-4 w-4 rounded border-[#D1D5DB] text-[#87000E]"
                />
                <span>
                  Tandai denda langsung Lunas (pembayaran tunai/QRIS di meja pustakawan)
                </span>
              </label>
            )}

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setReturnTarget(null)}
              >
                Batal
              </Button>
              <Button
                type="button"
                disabled={busy}
                onClick={() => {
                  void confirmReturnModal()
                }}
              >
                {busy ? 'Memproses...' : 'Konfirmasi Pengembalian'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
