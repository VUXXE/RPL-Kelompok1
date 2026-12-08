import * as React from 'react'
import { createFileRoute, Link, useRouter } from '@tanstack/react-router'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  Plus,
  ScanBarcode,
  X,
} from 'lucide-react'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { EmptyState } from '#/components/ui/state-feedback'
import { cn } from '#/lib/utils'
import {
  closeOpnameSessionFn,
  getStockOpnameOverviewFn,
  scanOpnameCopyFn,
  startOpnameSessionFn,
} from '#/server/admin-fns'

export const Route = createFileRoute('/admin/stock-opname')({
  loader: async () => {
    const opname = await getStockOpnameOverviewFn()
    return { opname }
  },
  component: AdminStockOpnamePage,
})

function AdminStockOpnamePage() {
  const { opname } = Route.useLoaderData()
  const router = useRouter()

  const [sessionName, setSessionName] = React.useState(
    `Stock Opname ${opname.today}`,
  )
  const [barcode, setBarcode] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [feedback, setFeedback] = React.useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  const activeOpenSession =
    opname.activeSession?.status === 'OPEN' ? opname.activeSession : null

  const verifiedCount = opname.matchedCount + opname.missingCount
  const progressPct =
    opname.auditableCopies > 0
      ? Math.round((verifiedCount / opname.auditableCopies) * 100)
      : 0

  async function handleStartSession(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setFeedback(null)
    try {
      const res = await startOpnameSessionFn({
        data: { sessionName },
      })
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.error })
        return
      }
      setFeedback({
        type: 'success',
        text: `Sesi audit "${sessionName}" dimulai. Silakan pindai barcode fisik rak.`,
      })
      await router.invalidate()
    } finally {
      setBusy(false)
    }
  }

  async function handleScan(
    targetBarcode: string,
    verificationStatus: 'MATCHED' | 'MISSING' = 'MATCHED',
  ) {
    if (!activeOpenSession) return
    setBusy(true)
    setFeedback(null)
    try {
      const res = await scanOpnameCopyFn({
        data: {
          sessionId: activeOpenSession.id,
          barcode: targetBarcode,
          verificationStatus,
        },
      })
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.error })
        return
      }
      setFeedback({
        type: 'success',
        text:
          verificationStatus === 'MATCHED'
            ? `Barcode ${res.barcode} terverifikasi COCOK di rak.`
            : `Barcode ${res.barcode} ditandai HILANG dalam sesi audit.`,
      })
      setBarcode('')
      await router.invalidate()
    } finally {
      setBusy(false)
    }
  }

  async function handleCloseSession() {
    if (!activeOpenSession) return
    setBusy(true)
    setFeedback(null)
    try {
      const res = await closeOpnameSessionFn({
        data: { sessionId: activeOpenSession.id },
      })
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.error })
        return
      }
      setFeedback({
        type: 'success',
        text: `Sesi audit ditutup. ${res.markedMissingCount} eksemplar yang belum terpindai ditandai HILANG.`,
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
          <Link
            to="/admin/buku"
            className="mb-1 inline-flex items-center gap-1 text-xs font-semibold text-[#87000E] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke Koleksi</span>
          </Link>
          <h1 className="text-xl font-extrabold tracking-tight text-[#111827]">
            Audit Fisik Inventarisasi (Stock Opname)
          </h1>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Pencocokan barcode fisik rak terhadap basis data eksemplar (FR-31 & FR-32)
          </p>
        </div>

        {activeOpenSession && (
          <Button
            variant="danger"
            size="sm"
            disabled={busy}
            onClick={() => {
              void handleCloseSession()
            }}
          >
            <Lock className="h-4 w-4" />
            <span>Tutup Sesi Audit</span>
          </Button>
        )}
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

      {/* Active Session or Start Form */}
      {!activeOpenSession ? (
        <form
          onSubmit={handleStartSession}
          className="rounded-xl border border-[#E5E7EB] bg-white p-5"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-[260px] flex-1">
              <label
                htmlFor="opname-session-name"
                className="mb-1 block text-xs font-semibold text-[#374151]"
              >
                Nama Sesi Audit Baru
              </label>
              <Input
                id="opname-session-name"
                value={sessionName}
                onChange={(e) => setSessionName(e.target.value)}
                required
              />
            </div>
            <Button type="submit" disabled={busy}>
              <Plus className="h-4 w-4" />
              <span>{busy ? 'Membuka...' : 'Mulai Sesi Stock Opname'}</span>
            </Button>
          </div>
        </form>
      ) : (
        <div className="space-y-4 rounded-xl border border-[#E5E7EB] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Badge variant="success">SESI AKTIF</Badge>
                <h2 className="text-sm font-bold text-[#111827]">
                  {activeOpenSession.sessionName}
                </h2>
              </div>
              <p className="mt-1 text-xs text-[#6B7280]">
                {verifiedCount} dari {opname.auditableCopies} eksemplar rak sudah diaudit ({progressPct}%)
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {opname.matchedCount} Cocok
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-[#D63B2F]">
                <AlertTriangle className="h-3.5 w-3.5" />
                {opname.missingCount} Hilang
              </span>
            </div>
          </div>

          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F3F4F6]">
            <div
              className="h-full rounded-full bg-[#87000E] transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              void handleScan(barcode, 'MATCHED')
            }}
            className="flex flex-wrap gap-2"
          >
            <div className="relative min-w-[260px] flex-1">
              <ScanBarcode className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
              <Input
                autoFocus
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="Pindai barcode eksemplar di rak (mis. FI-330-001-A)..."
                className="pl-10 font-mono"
                required
              />
            </div>
            <Button type="submit" disabled={busy}>
              <ClipboardCheck className="h-4 w-4" />
              <span>Cocokkan Barcode</span>
            </Button>
          </form>
        </div>
      )}

      {/* Checklist Table */}
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
        <h2 className="mb-3 text-sm font-bold text-[#111827]">
          Daftar Eksemplar Audit ({opname.copyChecklist.length})
        </h2>

        {opname.copyChecklist.length === 0 ? (
          <EmptyState
            title="Belum ada eksemplar terdaftar"
            description="Tambahkan koleksi dan eksemplar fisik pada menu Manajemen Buku."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-[#6B7280]">
                  <th className="py-2.5 pr-3 font-semibold">Barcode</th>
                  <th className="py-2.5 pr-3 font-semibold">Judul Koleksi</th>
                  <th className="py-2.5 pr-3 font-semibold">Lokasi Rak</th>
                  <th className="py-2.5 pr-3 font-semibold">Status Katalog</th>
                  <th className="py-2.5 pr-3 font-semibold">Status Audit</th>
                  {activeOpenSession && (
                    <th className="py-2.5 text-right font-semibold">Tindakan</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6]">
                {opname.copyChecklist.map((item) => (
                  <tr key={item.copyId} className="hover:bg-[#FAFAFB]">
                    <td className="py-3 pr-3 font-mono font-bold text-[#111827]">
                      {item.barcode}
                    </td>
                    <td className="py-3 pr-3 font-semibold text-[#111827]">
                      {item.title}
                    </td>
                    <td className="py-3 pr-3 text-[#6B7280]">
                      {item.rackLocation}
                    </td>
                    <td className="py-3 pr-3">
                      <Badge
                        variant={
                          item.copyStatus === 'AVAILABLE'
                            ? 'success'
                            : item.copyStatus === 'BORROWED'
                              ? 'info'
                              : item.copyStatus === 'LOST'
                                ? 'danger'
                                : 'warning'
                        }
                      >
                        {item.copyStatus}
                      </Badge>
                    </td>
                    <td className="py-3 pr-3">
                      {item.verificationStatus === 'MATCHED' ? (
                        <Badge variant="success">Cocok</Badge>
                      ) : item.verificationStatus === 'MISSING' ? (
                        <Badge variant="danger">Hilang</Badge>
                      ) : item.copyStatus === 'BORROWED' ? (
                        <Badge variant="neutral">Sedang Dipinjam</Badge>
                      ) : (
                        <Badge variant="neutral">Belum Dicek</Badge>
                      )}
                    </td>
                    {activeOpenSession && (
                      <td className="py-3 text-right">
                        {item.copyStatus === 'BORROWED' ? (
                          <span className="text-[11px] text-[#6B7280]">
                            Lewati (Dipinjam)
                          </span>
                        ) : (
                          <div className="inline-flex gap-1.5">
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={busy}
                              onClick={() => {
                                void handleScan(item.barcode, 'MATCHED')
                              }}
                            >
                              Cocok
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              disabled={busy}
                              onClick={() => {
                                void handleScan(item.barcode, 'MISSING')
                              }}
                            >
                              Tandai Hilang
                            </Button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
