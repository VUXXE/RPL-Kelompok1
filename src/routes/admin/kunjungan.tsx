import * as React from 'react'
import { createFileRoute, useRouter } from '@tanstack/react-router'
import {
  Building2,
  CheckCircle2,
  ClipboardCheck,
  QrCode,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { SegmentedTabs } from '#/components/ui/segmented-tabs'
import { EmptyState } from '#/components/ui/state-feedback'
import { cn } from '#/lib/utils'
import {
  listAdminVisitorsFn,
  recordAdminDeskCheckinFn,
} from '#/server/admin-fns'

export const Route = createFileRoute('/admin/kunjungan')({
  loader: async () => {
    const visitors = await listAdminVisitorsFn()
    return { visitors }
  },
  component: AdminVisitorsPage,
})

function formatDateTimeId(ts: number) {
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(ts))
}

function AdminVisitorsPage() {
  const { visitors } = Route.useLoaderData()
  const router = useRouter()

  const [filterTab, setFilterTab] = React.useState<
    'ALL' | 'MEMBER' | 'RESEARCHER' | 'PUBLIC'
  >('ALL')
  const [codeOrName, setCodeOrName] = React.useState('')
  const [institution, setInstitution] = React.useState('')
  const [purpose, setPurpose] = React.useState('Membaca & Riset')
  const [busy, setBusy] = React.useState(false)
  const [feedback, setFeedback] = React.useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  const filtered = React.useMemo(() => {
    return visitors.filter((v) => {
      if (filterTab === 'ALL') return true
      if (filterTab === 'MEMBER') return v.isRegisteredMember
      if (filterTab === 'RESEARCHER') {
        const inst = v.guestInstitution.toLowerCase()
        const purp = v.purpose.toLowerCase()
        return (
          inst.includes('riset') ||
          inst.includes('institute') ||
          inst.includes('peneliti') ||
          purp.includes('riset') ||
          purp.includes('penelitian')
        )
      }
      return !v.isRegisteredMember
    })
  }, [visitors, filterTab])

  const memberCount = visitors.filter((v) => v.isRegisteredMember).length
  const guestCount = visitors.length - memberCount

  async function handleCheckin(e: React.FormEvent) {
    e.preventDefault()
    setFeedback(null)
    setBusy(true)
    try {
      const res = await recordAdminDeskCheckinFn({
        data: { codeOrName, institution, purpose },
      })
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.error })
        return
      }
      setFeedback({
        type: 'success',
        text: res.matchedMember
          ? `Presensi anggota tercatat: ${res.matchedMember}.`
          : `Presensi tamu non-anggota tercatat atas nama ${codeOrName}.`,
      })
      setCodeOrName('')
      setInstitution('')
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
            Catatan Kunjungan Pemustaka
          </h1>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Pencatatan kehadiran via QR Anggota atau registrasi tamu di meja resepsionis (FR-30)
          </p>
        </div>

        <SegmentedTabs<'ALL' | 'MEMBER' | 'RESEARCHER' | 'PUBLIC'>
          ariaLabel="Filter jenis pengunjung"
          value={filterTab}
          onChange={setFilterTab}
          options={[
            { value: 'ALL', label: 'Semua', count: visitors.length },
            { value: 'MEMBER', label: 'Anggota', count: memberCount },
            { value: 'RESEARCHER', label: 'Peneliti' },
            { value: 'PUBLIC', label: 'Umum / Tamu', count: guestCount },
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

      {/* Desk Check-in Bar */}
      <form
        onSubmit={handleCheckin}
        className="rounded-xl border border-[#E5E7EB] bg-white p-5"
      >
        <div className="mb-3 flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FCE7E9] text-[#87000E]">
            <QrCode className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-[#111827]">
              Catat Kunjungan Cepat (Pindai QR Anggota / Input Tamu)
            </h2>
            <p className="text-xs text-[#6B7280]">
              Masukkan NIK/NPM/Email anggota terdaftar, atau nama lengkap untuk pengunjung umum
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <Input
              value={codeOrName}
              onChange={(e) => setCodeOrName(e.target.value)}
              placeholder="QR/ID Anggota atau Nama Tamu..."
              required
            />
          </div>
          <div className="md:col-span-3">
            <Input
              value={institution}
              onChange={(e) => setInstitution(e.target.value)}
              placeholder="Instansi (opsional untuk anggota)"
            />
          </div>
          <div className="md:col-span-3">
            <Input
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="Keperluan kunjungan"
              required
            />
          </div>
          <div className="md:col-span-2">
            <Button type="submit" disabled={busy} className="w-full">
              <CheckCircle2 className="h-4 w-4" />
              <span>{busy ? 'Mencatat...' : 'Catat Hadir'}</span>
            </Button>
          </div>
        </div>
      </form>

      {/* 3 KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B7280]">
              Total Log Kunjungan
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FCE7E9] text-[#87000E]">
              <ClipboardCheck className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#111827]">
            {visitors.length}
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">Semua presensi tercatat</p>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B7280]">
              Pemustaka Terdaftar
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <UserCheck className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#111827]">
            {memberCount}
          </p>
          <p className="mt-1 text-xs text-emerald-700">Terverifikasi ID anggota</p>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B7280]">
              Tamu / Umum
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#111827]">
            {guestCount}
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">Pengunjung non-anggota</p>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
        <h2 className="mb-3 text-sm font-bold text-[#111827]">
          Log Presensi Perpustakaan ({filtered.length})
        </h2>

        {filtered.length === 0 ? (
          <EmptyState
            title="Belum ada catatan presensi"
            description="Catat kehadiran pengunjung menggunakan form di atas."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-[#6B7280]">
                  <th className="py-2.5 pr-3 font-semibold">Waktu</th>
                  <th className="py-2.5 pr-3 font-semibold">Kode</th>
                  <th className="py-2.5 pr-3 font-semibold">Nama Pengunjung</th>
                  <th className="py-2.5 pr-3 font-semibold">Instansi</th>
                  <th className="py-2.5 pr-3 font-semibold">Keperluan</th>
                  <th className="py-2.5 font-semibold">Kategori</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6]">
                {filtered.map((v) => (
                  <tr key={v.id} className="hover:bg-[#FAFAFB]">
                    <td className="py-3 pr-3 font-mono text-[#6B7280]">
                      {formatDateTimeId(v.visitTimestamp)}
                    </td>
                    <td className="py-3 pr-3 font-mono font-bold text-[#111827]">
                      {v.memberCode}
                    </td>
                    <td className="py-3 pr-3 font-semibold text-[#111827]">
                      {v.guestName}
                    </td>
                    <td className="py-3 pr-3 text-[#374151]">
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="h-3.5 w-3.5 text-[#6B7280]" />
                        <span>{v.guestInstitution}</span>
                      </span>
                    </td>
                    <td className="py-3 pr-3 text-[#374151]">{v.purpose}</td>
                    <td className="py-3">
                      <Badge
                        variant={v.isRegisteredMember ? 'success' : 'neutral'}
                      >
                        {v.isRegisteredMember ? 'Anggota' : 'Tamu Umum'}
                      </Badge>
                    </td>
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
