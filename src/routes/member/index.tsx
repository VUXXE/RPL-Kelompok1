import * as React from 'react'
import {
  createFileRoute,
  Link,
  useLoaderData,
  useRouter,
} from '@tanstack/react-router'
import {
  ArrowRight,
  BookmarkCheck,
  BookOpen,
  ClipboardList,
  Clock,
  FileText,
  Library,
  Plus,
  Wallet,
} from 'lucide-react'
import { BookRequestModal } from '#/components/member/BookRequestModal'
import { DigitalMemberCard } from '#/components/member/DigitalMemberCard'
import { ExtendLoanModal } from '#/components/member/ExtendLoanModal'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { SegmentedTabs } from '#/components/ui/segmented-tabs'
import { EmptyState } from '#/components/ui/state-feedback'
import { cn } from '#/lib/utils'
import type { MemberLoanItem } from '#/server/member'

export const Route = createFileRoute('/member/')({
  component: MemberDashboardPage,
})

function requestBadge(status: string) {
  if (status === 'APPROVED')
    return <Badge variant="success">Disetujui (Pengadaan)</Badge>
  if (status === 'COMPLETED')
    return <Badge variant="success">Tersedia di Katalog</Badge>
  if (status === 'REVIEWED')
    return <Badge variant="warning">Ditinjau Pustakawan</Badge>
  if (status === 'REJECTED') return <Badge variant="danger">Ditolak</Badge>
  return <Badge variant="info">Diajukan</Badge>
}

function MemberDashboardPage() {
  const { user, dashboard } = useLoaderData({ from: '/member' })
  const router = useRouter()
  const [tab, setTab] = React.useState<'active' | 'history'>('active')
  const [requestOpen, setRequestOpen] = React.useState(false)
  const [extendingLoan, setExtendingLoan] =
    React.useState<MemberLoanItem | null>(null)

  const nearestLoan = dashboard.activeLoans.at(0)
  const approvedCount = dashboard.requests.filter(
    (r) => r.status === 'APPROVED' || r.status === 'COMPLETED',
  ).length
  const reviewedCount = dashboard.requests.filter(
    (r) => r.status === 'REVIEWED' || r.status === 'SUBMITTED',
  ).length

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold tracking-tight text-[#111827]">
          Dasbor Anggota
        </h1>

        <div className="flex flex-wrap items-center gap-3">
          <SegmentedTabs<'active' | 'history'>
            ariaLabel="Ringkasan pinjaman"
            value={tab}
            onChange={setTab}
            options={[
              {
                value: 'active',
                label: 'Pinjaman Aktif',
                count: dashboard.activeLoans.length,
              },
              {
                value: 'history',
                label: 'Riwayat',
                count: dashboard.historyLoans.length,
              },
            ]}
          />

          <Button size="sm" onClick={() => setRequestOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>Usulkan Buku Baru</span>
          </Button>
        </div>
      </div>

      {/* 4 KPI Strip with Icons */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[#87000E]/35 bg-[#FDF2F3] px-4 py-3.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#87000E]">
              Pinjaman Aktif
            </p>
            <BookOpen className="h-4 w-4 text-[#87000E]" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-[#111827]">
              {dashboard.activeLoans.length} / {user.maxLoanQuota}
            </span>
            <span className="text-xs text-[#6B7280]">
              kuota maks. {user.maxLoanQuota} buku
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-3.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#6B7280]">
              Jatuh Tempo Terdekat
            </p>
            <Clock className="h-4 w-4 text-[#6B7280]" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            {nearestLoan ? (
              <>
                <span className="text-2xl font-extrabold text-[#111827]">
                  {nearestLoan.daysRemaining < 0
                    ? `Lewat ${Math.abs(nearestLoan.daysRemaining)}h`
                    : `${nearestLoan.daysRemaining} hari`}
                </span>
                <span className="text-xs text-[#6B7280]">
                  {nearestLoan.dueDate}
                </span>
              </>
            ) : (
              <span className="text-sm font-semibold text-[#6B7280]">
                Tidak ada pinjaman aktif
              </span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-3.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#6B7280]">
              Akumulasi Denda
            </p>
            <Wallet className="h-4 w-4 text-[#6B7280]" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-[#111827]">
              Rp {dashboard.unpaidFineTotal.toLocaleString('id-ID')}
            </span>
            <span className="text-xs text-[#6B7280]">tarif Rp 1.000/hari</span>
          </div>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-3.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#6B7280]">
              Usulan Koleksi
            </p>
            <FileText className="h-4 w-4 text-[#6B7280]" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-[#111827]">
              {dashboard.requests.length}
            </span>
            <span className="text-xs text-[#6B7280]">
              {approvedCount} disetujui · {reviewedCount} ditinjau
            </span>
          </div>
        </div>
      </div>

      {/* Main Two-Column Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Left Column */}
        <div className="space-y-5 lg:col-span-7">
          <section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[#111827]">
                <BookmarkCheck className="h-4 w-4 text-[#87000E]" />
                <span>
                  {tab === 'active'
                    ? `Pinjaman Aktif (${dashboard.activeLoans.length} / ${user.maxLoanQuota})`
                    : `Riwayat Peminjaman (${dashboard.historyLoans.length})`}
                </span>
              </h2>
              <span className="text-xs text-[#6B7280]">
                Durasi standar 7 hari · maks. 1x perpanjangan
              </span>
            </div>

            {tab === 'active' ? (
              dashboard.activeLoans.length === 0 ? (
                <EmptyState
                  title="Belum ada pinjaman aktif"
                  description="Telusuri katalog OPAC dan kunjungi meja layanan dengan Kartu Anggota Digital Anda untuk meminjam buku."
                  actionLabel="Jelajahi OPAC"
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
                            {loan.author} · DDC {loan.ddcCode} ·{' '}
                            {loan.rackLocation}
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
                              ? `Terlambat ${Math.abs(loan.daysRemaining)}h`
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
              )
            ) : dashboard.historyLoans.length === 0 ? (
              <EmptyState
                title="Belum ada riwayat pengembalian"
                description="Koleksi yang sudah Anda kembalikan akan tercatat di sini beserta status ulasan Anda."
              />
            ) : (
              <div className="space-y-2.5">
                {dashboard.historyLoans.map((loan) => (
                  <div
                    key={loan.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] px-4 py-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#111827]">{loan.title}</p>
                      <p className="text-[#6B7280]">
                        {loan.borrowDate} s.d. {loan.returnDate ?? loan.dueDate}
                      </p>
                    </div>
                    <Badge variant="neutral">Dikembalikan</Badge>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Recommendations */}
          <section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[#111827]">
                <Library className="h-4 w-4 text-[#87000E]" />
                <span>Rekomendasi Koleksi Terkait (Subjek DDC 320 & 330)</span>
              </h2>
              <Link
                to="/opac"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#87000E] hover:text-[#6B1822]"
              >
                <span>Buka Katalog</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="space-y-2.5">
              {dashboard.recommendations.map((rec) => (
                <Link
                  key={rec.id}
                  to="/opac"
                  search={{ selected: rec.id }}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] px-4 py-3 transition-colors hover:bg-[#F9FAFB]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#111827]">
                      {rec.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#6B7280]">
                      {rec.collectionType} · {rec.author} · {rec.ddcCode} ·{' '}
                      {rec.primaryRack}
                    </p>
                  </div>
                  <Badge variant={rec.availabilityTone}>
                    {rec.availabilityLabel}
                  </Badge>
                </Link>
              ))}
            </div>
          </section>
        </div>

        {/* Right Column */}
        <div className="space-y-5 lg:col-span-5">
          <DigitalMemberCard
            user={user}
            unpaidFineTotal={dashboard.unpaidFineTotal}
          />

          <section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[#111827]">
                <ClipboardList className="h-4 w-4 text-[#87000E]" />
                <span>Status Usulan Buku</span>
              </h2>
              <Link
                to="/member/usulan"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#87000E] hover:text-[#6B1822]"
              >
                <span>Lihat Semua</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {dashboard.requests.length === 0 ? (
              <EmptyState
                title="Belum ada usulan buku"
                description="Ajukan judul buku baru yang Anda butuhkan untuk penelitian."
                actionLabel="+ Usulkan Buku"
                onAction={() => setRequestOpen(true)}
              />
            ) : (
              <div className="space-y-2.5">
                {dashboard.requests.slice(0, 3).map((req) => (
                  <div
                    key={req.id}
                    className="rounded-lg border border-[#E5E7EB] p-3.5"
                  >
                    <p className="text-xs font-bold text-[#111827]">
                      {req.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#6B7280]">
                      {req.author}
                      {req.isbnEstimate
                        ? ` · Est. ISBN ${req.isbnEstimate}`
                        : ''}
                    </p>
                    <div className="mt-2">{requestBadge(req.status)}</div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <BookRequestModal
        open={requestOpen}
        onClose={() => setRequestOpen(false)}
        onCreated={() => void router.invalidate()}
      />

      <ExtendLoanModal
        loan={extendingLoan}
        onClose={() => setExtendingLoan(null)}
        onExtended={() => void router.invalidate()}
      />
    </div>
  )
}
