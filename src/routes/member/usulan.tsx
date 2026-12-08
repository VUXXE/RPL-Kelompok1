import * as React from 'react'
import {
  createFileRoute,
  useLoaderData,
  useRouter,
} from '@tanstack/react-router'
import { FilePlus2, Plus } from 'lucide-react'
import { BookRequestModal } from '#/components/member/BookRequestModal'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { SegmentedTabs } from '#/components/ui/segmented-tabs'
import { EmptyState } from '#/components/ui/state-feedback'
import type { RequestStatus } from '#/db/index'

export const Route = createFileRoute('/member/usulan')({
  component: MemberRequestsPage,
})

function statusBadge(status: RequestStatus) {
  if (status === 'APPROVED')
    return <Badge variant="success">Disetujui (Pengadaan)</Badge>
  if (status === 'COMPLETED')
    return <Badge variant="success">Selesai / Tersedia</Badge>
  if (status === 'REVIEWED')
    return <Badge variant="warning">Ditinjau Pustakawan</Badge>
  if (status === 'REJECTED') return <Badge variant="danger">Ditolak</Badge>
  return <Badge variant="info">Diajukan</Badge>
}

function MemberRequestsPage() {
  const { dashboard } = useLoaderData({ from: '/member' })
  const router = useRouter()
  const [filter, setFilter] = React.useState<
    'all' | 'approved' | 'pending' | 'rejected'
  >('all')
  const [modalOpen, setModalOpen] = React.useState(false)

  const approvedCount = dashboard.requests.filter(
    (r) => r.status === 'APPROVED' || r.status === 'COMPLETED',
  ).length
  const pendingCount = dashboard.requests.filter(
    (r) => r.status === 'SUBMITTED' || r.status === 'REVIEWED',
  ).length
  const rejectedCount = dashboard.requests.filter(
    (r) => r.status === 'REJECTED',
  ).length

  const filtered = dashboard.requests.filter((r) => {
    if (filter === 'approved')
      return r.status === 'APPROVED' || r.status === 'COMPLETED'
    if (filter === 'pending')
      return r.status === 'SUBMITTED' || r.status === 'REVIEWED'
    if (filter === 'rejected') return r.status === 'REJECTED'
    return true
  })

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold tracking-tight text-[#111827]">
          Usulan Pengadaan Buku
        </h1>

        <div className="flex flex-wrap items-center gap-3">
          <SegmentedTabs<'all' | 'approved' | 'pending' | 'rejected'>
            ariaLabel="Filter status usulan"
            value={filter}
            onChange={setFilter}
            options={[
              {
                value: 'all',
                label: 'Semua',
                count: dashboard.requests.length,
              },
              { value: 'approved', label: 'Disetujui', count: approvedCount },
              { value: 'pending', label: 'Ditinjau', count: pendingCount },
              { value: 'rejected', label: 'Ditolak', count: rejectedCount },
            ]}
          />

          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>Usulkan Buku Baru</span>
          </Button>
        </div>
      </div>

      <section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#111827]">
            <FilePlus2 className="h-4 w-4 text-[#87000E]" />
            <span>Riwayat Pengajuan Usulan Literatur (FR-22 & FR-23)</span>
          </h2>
          <span className="text-xs text-[#6B7280]">
            Usulan yang disetujui tampil transparan di OPAC Publik (FR-25)
          </span>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="Belum ada usulan buku pada kategori ini"
            description="Ajukan permohonan pengadaan buku atau jurnal ilmiah yang belum tersedia di katalog Perpustakaan Freedom."
            actionLabel="+ Usulkan Buku Baru"
            onAction={() => setModalOpen(true)}
          />
        ) : (
          <div className="space-y-3">
            {filtered.map((req) => {
              const dateLabel = new Intl.DateTimeFormat('id-ID', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                timeZone: 'Asia/Jakarta',
              }).format(new Date(req.createdAt))

              return (
                <div
                  key={req.id}
                  className="rounded-xl border border-[#E5E7EB] bg-white p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#111827]">
                        {req.title}
                      </h3>
                      <p className="mt-1 text-xs text-[#6B7280]">
                        {req.author} · {req.publisher} ({req.publishYear})
                        {req.isbnEstimate
                          ? ` · Est. ISBN ${req.isbnEstimate}`
                          : ''}{' '}
                        · Diajukan {dateLabel}
                      </p>
                    </div>
                    {statusBadge(req.status)}
                  </div>

                  <p className="mt-2.5 text-xs text-[#374151]">
                    <span className="font-semibold text-[#111827]">
                      Alasan Akademis:
                    </span>{' '}
                    {req.academicReason}
                  </p>

                  <p className="mt-1.5 text-xs text-[#6B7280]">
                    <span className="font-semibold text-[#374151]">
                      {req.adminNote
                        ? 'Catatan Pustakawan:'
                        : 'Catatan Sistem:'}
                    </span>{' '}
                    {req.adminNote ??
                      'Menunggu peninjauan kurasi pengadaan oleh Pustakawan.'}
                  </p>
                </div>
              )
            })}
          </div>
        )}
      </section>

      <BookRequestModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={() => void router.invalidate()}
      />
    </div>
  )
}
