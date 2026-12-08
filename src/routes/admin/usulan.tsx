import * as React from 'react'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FileCheck2,
  MessageSquareQuote,
  Star,
  ThumbsDown,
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
  curateRequestFn,
  listAdminCurationFn,
  moderateReviewFn,
} from '#/server/admin-fns'

export const Route = createFileRoute('/admin/usulan')({
  loader: async () => {
    const curation = await listAdminCurationFn()
    return { curation }
  },
  component: AdminCurationPage,
})

function requestBadge(status: string) {
  if (status === 'APPROVED') return <Badge variant="success">Disetujui</Badge>
  if (status === 'COMPLETED')
    return <Badge variant="success">Selesai / Tersedia</Badge>
  if (status === 'REVIEWED') return <Badge variant="warning">Ditinjau</Badge>
  if (status === 'REJECTED') return <Badge variant="danger">Ditolak</Badge>
  return <Badge variant="info">Diajukan</Badge>
}

function AdminCurationPage() {
  const { curation } = Route.useLoaderData()
  const router = useRouter()

  const [tab, setTab] = React.useState<'requests' | 'reviews'>('requests')
  const [curateTarget, setCurateTarget] = React.useState<{
    id: string
    title: string
    status: 'SUBMITTED' | 'REVIEWED' | 'APPROVED' | 'REJECTED' | 'COMPLETED'
    note: string
  } | null>(null)
  const [curateError, setCurateError] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [feedback, setFeedback] = React.useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  async function submitCuration(e: React.FormEvent) {
    e.preventDefault()
    if (!curateTarget) return
    setBusy(true)
    setCurateError(null)
    setFeedback(null)
    try {
      const res = await curateRequestFn({
        data: {
          requestId: curateTarget.id,
          status: curateTarget.status,
          adminNote: curateTarget.note,
        },
      })
      if (!res.ok) {
        setCurateError(res.error)
        return
      }
      setFeedback({
        type: 'success',
        text: `Usulan "${curateTarget.title}" diperbarui menjadi ${curateTarget.status}.`,
      })
      setCurateTarget(null)
      await router.invalidate()
    } finally {
      setBusy(false)
    }
  }

  async function handleModerateReview(
    reviewId: string,
    status: 'PUBLISHED' | 'MODERATED',
  ) {
    setBusy(true)
    setFeedback(null)
    try {
      const res = await moderateReviewFn({ data: { reviewId, status } })
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.error })
        return
      }
      setFeedback({
        type: 'success',
        text:
          status === 'MODERATED'
            ? 'Ulasan disembunyikan dari OPAC publik.'
            : 'Ulasan dipulihkan dan tampil kembali di OPAC.',
      })
      await router.invalidate()
    } finally {
      setBusy(false)
    }
  }

  const pendingReqCount = curation.requests.filter(
    (r) => r.status === 'SUBMITTED' || r.status === 'REVIEWED',
  ).length

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-[#111827]">
            Kurasi Usulan Buku & Moderasi Ulasan
          </h1>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Proses persetujuan pengadaan koleksi baru (FR-24) dan moderasi ulasan anggota (FR-28)
          </p>
        </div>

        <SegmentedTabs<'requests' | 'reviews'>
          ariaLabel="Mode kurasi"
          value={tab}
          onChange={setTab}
          options={[
            {
              value: 'requests',
              label: 'Usulan Pengadaan',
              count: curation.requests.length,
            },
            {
              value: 'reviews',
              label: 'Moderasi Ulasan',
              count: curation.reviews.length,
            },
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

      {/* 3 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B7280]">
              Menunggu Kurasi
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#111827]">
            {pendingReqCount}
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">Usulan perlu keputusan</p>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B7280]">
              Disetujui / Tersedia
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <FileCheck2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#111827]">
            {
              curation.requests.filter(
                (r) => r.status === 'APPROVED' || r.status === 'COMPLETED',
              ).length
            }
          </p>
          <p className="mt-1 text-xs text-emerald-700">Masuk daftar pengadaan</p>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B7280]">
              Ulasan Termoderasi
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FCE7E9] text-[#87000E]">
              <MessageSquareQuote className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#111827]">
            {
              curation.reviews.filter((r) => r.status === 'MODERATED').length
            }{' '}
            / {curation.reviews.length}
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">Disembunyikan dari OPAC</p>
        </div>
      </div>

      {tab === 'requests' ? (
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
          <h2 className="mb-3 text-sm font-bold text-[#111827]">
            Antrean Usulan Pengadaan Buku ({curation.requests.length})
          </h2>

          {curation.requests.length === 0 ? (
            <EmptyState
              title="Belum ada usulan buku"
              description="Usulan buku dari pemustaka akan muncul di sini untuk ditinjau."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E5E7EB] text-[#6B7280]">
                    <th className="py-2.5 pr-3 font-semibold">Judul & Pengarang</th>
                    <th className="py-2.5 pr-3 font-semibold">Pengusul</th>
                    <th className="py-2.5 pr-3 font-semibold">Alasan Akademik</th>
                    <th className="py-2.5 pr-3 font-semibold">Status</th>
                    <th className="py-2.5 text-right font-semibold">Tindakan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F6]">
                  {curation.requests.map((req) => (
                    <tr key={req.id} className="hover:bg-[#FAFAFB]">
                      <td className="py-3 pr-3">
                        <p className="font-bold text-[#111827]">{req.title}</p>
                        <p className="text-[11px] text-[#6B7280]">
                          {req.author} · {req.publisher}
                          {req.publishYear ? ` (${req.publishYear})` : ''}
                        </p>
                        {req.adminNote && (
                          <p className="mt-1 text-[11px] font-medium text-[#87000E]">
                            Catatan: {req.adminNote}
                          </p>
                        )}
                      </td>
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-[#111827]">
                          {req.memberName}
                        </p>
                        <p className="font-mono text-[11px] text-[#6B7280]">
                          {req.memberNikNpm}
                        </p>
                      </td>
                      <td className="max-w-xs py-3 pr-3 text-[#374151]">
                        {req.academicReason}
                      </td>
                      <td className="py-3 pr-3">{requestBadge(req.status)}</td>
                      <td className="py-3 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setCurateError(null)
                              setCurateTarget({
                                id: req.id,
                                title: req.title,
                                status: 'REVIEWED',
                                note: req.adminNote ?? 'Sedang dalam kajian pengadaan.',
                              })
                            }}
                          >
                            Tinjau
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => {
                              setCurateError(null)
                              setCurateTarget({
                                id: req.id,
                                title: req.title,
                                status: 'APPROVED',
                                note: req.adminNote ?? 'Disetujui untuk pengadaan kuartal ini.',
                              })
                            }}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Setujui</span>
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => {
                              setCurateError(null)
                              setCurateTarget({
                                id: req.id,
                                title: req.title,
                                status: 'REJECTED',
                                note: req.adminNote ?? '',
                              })
                            }}
                          >
                            <ThumbsDown className="h-3.5 w-3.5" />
                            <span>Tolak</span>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
          <h2 className="mb-3 text-sm font-bold text-[#111827]">
            Moderasi Ulasan & Rating Koleksi ({curation.reviews.length})
          </h2>

          {curation.reviews.length === 0 ? (
            <EmptyState
              title="Belum ada ulasan"
              description="Ulasan terverifikasi dari peminjam akan tampil di sini."
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {curation.reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="flex flex-col justify-between rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[#111827]">
                          {rev.collectionTitle}
                        </p>
                        <p className="text-xs text-[#6B7280]">
                          {rev.memberName} ({rev.memberNikNpm})
                        </p>
                      </div>
                      <Badge
                        variant={
                          rev.status === 'PUBLISHED' ? 'success' : 'danger'
                        }
                      >
                        {rev.status === 'PUBLISHED' ? 'Publik' : 'Disembunyikan'}
                      </Badge>
                    </div>

                    <div className="mt-2 flex items-center gap-1 text-amber-500">
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <Star
                          key={idx}
                          className={cn(
                            'h-3.5 w-3.5',
                            idx < rev.rating ? 'fill-amber-400' : 'text-[#D1D5DB]',
                          )}
                        />
                      ))}
                      <span className="ml-1 font-mono text-xs font-bold text-[#111827]">
                        {rev.rating}/5
                      </span>
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-[#374151]">
                      {rev.reviewText}
                    </p>
                  </div>

                  <div className="mt-4 flex justify-end gap-2 border-t border-[#E5E7EB] pt-3">
                    {rev.status === 'PUBLISHED' ? (
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={busy}
                        onClick={() => {
                          void handleModerateReview(rev.id, 'MODERATED')
                        }}
                      >
                        <EyeOff className="h-3.5 w-3.5" />
                        <span>Sembunyikan</span>
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busy}
                        onClick={() => {
                          void handleModerateReview(rev.id, 'PUBLISHED')
                        }}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Pertahankan / Tampilkan</span>
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Curate Modal */}
      <Modal
        open={Boolean(curateTarget)}
        onClose={() => setCurateTarget(null)}
        title="Keputusan Kurasi Usulan"
        description={
          curateTarget ? `Judul usulan: ${curateTarget.title}` : ''
        }
      >
        {curateTarget && (
          <form onSubmit={submitCuration} className="space-y-3">
            {curateError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {curateError}
              </div>
            )}
            <div>
              <label
                htmlFor="curate-status"
                className="mb-1 block text-xs font-semibold text-[#374151]"
              >
                Status Keputusan
              </label>
              <select
                id="curate-status"
                value={curateTarget.status}
                onChange={(e) =>
                  setCurateTarget({
                    ...curateTarget,
                    status: e.target.value as typeof curateTarget.status,
                  })
                }
                className="h-10 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 text-xs font-semibold text-[#111827]"
              >
                <option value="REVIEWED">Ditinjau (REVIEWED)</option>
                <option value="APPROVED">Disetujui Pengadaan (APPROVED)</option>
                <option value="COMPLETED">Tersedia di Katalog (COMPLETED)</option>
                <option value="REJECTED">Ditolak (REJECTED)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="curate-note"
                className="mb-1 block text-xs font-semibold text-[#374151]"
              >
                Catatan Pustakawan (tampil ke pengusul)
              </label>
              <Input
                id="curate-note"
                value={curateTarget.note}
                onChange={(e) =>
                  setCurateTarget({ ...curateTarget, note: e.target.value })
                }
                placeholder="Alasan persetujuan atau penolakan..."
                required={curateTarget.status === 'REJECTED'}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setCurateTarget(null)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? 'Menyimpan...' : 'Simpan Keputusan'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
