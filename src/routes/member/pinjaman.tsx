import * as React from 'react'
import {
  createFileRoute,
  Link,
  useLoaderData,
  useRouter,
} from '@tanstack/react-router'
import { ArrowRight, BookOpen, History, Plus, Star } from 'lucide-react'
import { ExtendLoanModal } from '#/components/member/ExtendLoanModal'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Textarea } from '#/components/ui/input'
import { Modal } from '#/components/ui/modal'
import { SegmentedTabs } from '#/components/ui/segmented-tabs'
import { EmptyState } from '#/components/ui/state-feedback'
import { cn } from '#/lib/utils'
import type { MemberLoanItem } from '#/server/member'
import { submitMemberReviewFn } from '#/server/member-fns'

export const Route = createFileRoute('/member/pinjaman')({
  component: MemberLoansPage,
})

function MemberLoansPage() {
  const { dashboard } = useLoaderData({ from: '/member' })
  const router = useRouter()
  const [filter, setFilter] = React.useState<'all' | 'active' | 'history'>('all')
  const [extendingLoan, setExtendingLoan] =
    React.useState<MemberLoanItem | null>(null)
  const [reviewLoan, setReviewLoan] = React.useState<MemberLoanItem | null>(null)
  const [rating, setRating] = React.useState(5)
  const [reviewText, setReviewText] = React.useState('')
  const [reviewSaving, setReviewSaving] = React.useState(false)
  const [reviewError, setReviewError] = React.useState<string | null>(null)

  const totalCount =
    dashboard.activeLoans.length + dashboard.historyLoans.length

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!reviewLoan) return
    setReviewError(null)
    setReviewSaving(true)
    try {
      const res = await submitMemberReviewFn({
        data: {
          collectionId: reviewLoan.collectionId,
          rating,
          reviewText,
        },
      })
      if (!res.ok) {
        setReviewError(res.error)
        return
      }
      setReviewLoan(null)
      setReviewText('')
      await router.invalidate()
    } catch {
      setReviewError('Gagal menyimpan ulasan. Silakan coba lagi.')
    } finally {
      setReviewSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold tracking-tight text-[#111827]">
          Pinjaman Saya & Riwayat
        </h1>

        <div className="flex flex-wrap items-center gap-3">
          <SegmentedTabs<'all' | 'active' | 'history'>
            ariaLabel="Filter status pinjaman"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'Semua', count: totalCount },
              {
                value: 'active',
                label: 'Aktif',
                count: dashboard.activeLoans.length,
              },
              {
                value: 'history',
                label: 'Riwayat',
                count: dashboard.historyLoans.length,
              },
            ]}
          />

          <Link
            to="/opac"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#87000E] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#6B1822]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Cari Koleksi OPAC</span>
          </Link>
        </div>
      </div>

      {/* Active Loans Section */}
      {filter === 'all' || filter === 'active' ? (
        <section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#111827]">
              <BookOpen className="h-4 w-4 text-[#87000E]" />
              <span>
                Pinjaman Sedang Berjalan ({dashboard.activeLoans.length} / 3
                Kuota Maksimal)
              </span>
            </h2>
            <span className="text-xs text-[#6B7280]">
              Durasi standar 7 hari · maks. 1x perpanjangan · denda Rp
              1.000/hari (BR-1..BR-5)
            </span>
          </div>

          {dashboard.activeLoans.length === 0 ? (
            <EmptyState
              title="Tidak ada pinjaman sedang berjalan"
              description="Anda memiliki kuota 3 buku untuk dipinjam di Perpustakaan Freedom Institute."
              actionLabel="Cari Koleksi OPAC"
              onAction={() => void router.navigate({ to: '/opac' })}
            />
          ) : (
            <div className="space-y-3">
              {dashboard.activeLoans.map((loan) => {
                const isUrgent = loan.daysRemaining <= 3
                return (
                  <div
                    key={loan.id}
                    className={cn(
                      'flex flex-col justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-center',
                      loan.daysRemaining < 0
                        ? 'border-red-300 bg-red-50/70'
                        : isUrgent
                          ? 'border-amber-300 bg-amber-50/60'
                          : 'border-[#E5E7EB] bg-white',
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#111827]">
                        {loan.title}
                      </p>
                      <p className="mt-1 text-xs text-[#6B7280]">
                        {loan.author} · Barcode {loan.barcode} · Pinjam{' '}
                        {loan.borrowDate} · Jatuh Tempo {loan.dueDate}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                      <Badge
                        variant={
                          loan.daysRemaining < 0
                            ? 'danger'
                            : isUrgent
                              ? 'warning'
                              : 'success'
                        }
                      >
                        {loan.daysRemaining < 0
                          ? `Terlambat ${Math.abs(loan.daysRemaining)} hari`
                          : `Sisa ${loan.daysRemaining} hari (${loan.dueDate})`}
                      </Badge>

                      {loan.canExtend ? (
                        <Button
                          size="sm"
                          onClick={() => setExtendingLoan(loan)}
                        >
                          Perpanjang (+7h)
                        </Button>
                      ) : loan.extensionCount >= 1 ? (
                        <span className="text-xs font-medium text-[#6B7280]">
                          Sudah diperpanjang 1x
                        </span>
                      ) : null}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      ) : null}

      {/* History & Fines Section */}
      {filter === 'all' || filter === 'history' ? (
        <section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
          <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#111827]">
              <History className="h-4 w-4 text-[#87000E]" />
              <span>
                Riwayat Peminjaman & Status Denda (
                {dashboard.historyLoans.length} Selesai)
              </span>
            </h2>
            <Badge
              variant={
                dashboard.hasBlockingOverdueOrFine ? 'danger' : 'success'
              }
            >
              {dashboard.hasBlockingOverdueOrFine
                ? `Akumulasi Denda: Rp ${dashboard.unpaidFineTotal.toLocaleString('id-ID')} · Hak Pinjam Tertahan`
                : 'Akumulasi Denda: Rp 0 · Bebas Blokir'}
            </Badge>
          </div>

          {dashboard.historyLoans.length === 0 ? (
            <EmptyState
              title="Belum ada riwayat pengembalian"
              description="Riwayat buku yang pernah Anda pinjam dan kembalikan akan muncul di sini."
            />
          ) : (
            <div className="space-y-2.5">
              {dashboard.historyLoans.map((loan) => (
                <div
                  key={loan.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-[#E5E7EB] px-4 py-3.5 text-xs sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-[#111827]">
                      <span className="font-mono text-[#374151]">
                        {loan.id.toUpperCase()}
                      </span>{' '}
                      · {loan.title} - {loan.author}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-3">
                    <span className="text-[#6B7280]">
                      {loan.borrowDate} s.d. {loan.returnDate ?? loan.dueDate}
                    </span>
                    <Badge
                      variant={
                        loan.fineAmount > 0 && loan.fineStatus === 'UNPAID'
                          ? 'danger'
                          : 'neutral'
                      }
                    >
                      Rp {loan.fineAmount.toLocaleString('id-ID')}
                    </Badge>

                    {loan.myReviewRating !== null ? (
                      <span className="inline-flex items-center gap-1 font-medium text-[#6B7280]">
                        <span>Ulasan Terkirim</span>
                        <Star className="h-3 w-3 fill-[#111827] text-[#111827]" />
                        <span>{loan.myReviewRating}</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setReviewLoan(loan)
                          setRating(5)
                          setReviewText('')
                          setReviewError(null)
                        }}
                        className="inline-flex items-center gap-1 font-semibold text-[#87000E] hover:text-[#6B1822] cursor-pointer"
                      >
                        <span>Beri Ulasan & Rating</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      <ExtendLoanModal
        loan={extendingLoan}
        onClose={() => setExtendingLoan(null)}
        onExtended={() => void router.invalidate()}
      />

      {/* Submit Review Modal (FR-26) */}
      <Modal
        open={Boolean(reviewLoan)}
        onClose={() => setReviewLoan(null)}
        title="Beri Ulasan & Rating Koleksi"
        description={
          reviewLoan
            ? `${reviewLoan.title} (${reviewLoan.author}) · Ulasan terverifikasi anggota (FR-26)`
            : undefined
        }
      >
        <form onSubmit={handleReviewSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#111827]">
              Skor Rating (1 - 5 Bintang)
            </label>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-lg border text-sm font-bold transition-colors cursor-pointer',
                    star <= rating
                      ? 'border-[#87000E] bg-[#FDF2F3] text-[#87000E]'
                      : 'border-[#E5E7EB] bg-white text-[#6B7280]',
                  )}
                >
                  ★
                </button>
              ))}
              <span className="ml-2 text-xs font-semibold text-[#374151]">
                {rating} / 5
              </span>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-[#111827]">
              Ulasan Pembaca
            </label>
            <Textarea
              required
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder="Bagikan penilaian Anda terhadap isi buku atau relevansi riset..."
            />
          </div>

          {reviewError ? (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#DC2626]">
              {reviewError}
            </p>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setReviewLoan(null)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={reviewSaving}>
              {reviewSaving ? 'Mengirim...' : 'Kirim Ulasan'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
