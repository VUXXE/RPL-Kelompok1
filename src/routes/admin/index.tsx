import * as React from 'react'
import {
  createFileRoute,
  Link,
  useLoaderData,
  useRouter,
} from '@tanstack/react-router'
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  DoorOpen,
  Plus,
  ScanBarcode,
  Users,
  Wrench,
} from 'lucide-react'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Modal } from '#/components/ui/modal'
import { SegmentedTabs } from '#/components/ui/segmented-tabs'
import { EmptyState } from '#/components/ui/state-feedback'
import { cn } from '#/lib/utils'
import {
  createAdminBookingFn,
  getAdminDashboardFn,
  listAdminRoomDataFn,
} from '#/server/admin-fns'

export const Route = createFileRoute('/admin/')({
  component: AdminDashboardPage,
})

function formatTimeHm(ts: number) {
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(new Date(ts))
}

function AdminDashboardPage() {
  const { overview } = useLoaderData({ from: '/admin' })
  const router = useRouter()
  const [range, setRange] = React.useState<'1' | '7' | '30'>('7')
  const [data, setData] = React.useState(overview)
  const [loadingRange, setLoadingRange] = React.useState(false)
  const [hoveredDate, setHoveredDate] = React.useState<string | null>(null)

  const [bookingOpen, setBookingOpen] = React.useState(false)
  const [rooms, setRooms] = React.useState<
    Array<{ id: string; roomName: string; maxCapacity: number }>
  >([])
  const [memberIdentifier, setMemberIdentifier] = React.useState('')
  const [roomId, setRoomId] = React.useState('')
  const [startTime, setStartTime] = React.useState('14:00')
  const [endTime, setEndTime] = React.useState('16:00')
  const [participantsCount, setParticipantsCount] = React.useState('4')
  const [purpose, setPurpose] = React.useState('')
  const [bookingError, setBookingError] = React.useState<string | null>(null)
  const [savingBooking, setSavingBooking] = React.useState(false)

  React.useEffect(() => {
    if (range === '7') {
      setData(overview)
    }
  }, [overview, range])

  async function handleRangeChange(next: '1' | '7' | '30') {
    setRange(next)
    setLoadingRange(true)
    try {
      const fresh = await getAdminDashboardFn({
        data: { rangeDays: Number(next) as 1 | 7 | 30 },
      })
      setData(fresh)
    } finally {
      setLoadingRange(false)
    }
  }

  async function openQuickBookingModal() {
    setBookingError(null)
    setBookingOpen(true)
    try {
      const roomData = await listAdminRoomDataFn({
        data: { date: data.today },
      })
      const activeRooms = roomData.rooms.filter((r) => r.isActive)
      setRooms(activeRooms)
      if (!roomId && activeRooms[0]) {
        setRoomId(activeRooms[0].id)
      }
    } catch {
      setBookingError('Gagal memuat daftar ruang diskusi.')
    }
  }

  async function submitQuickBooking(e: React.FormEvent) {
    e.preventDefault()
    setBookingError(null)
    setSavingBooking(true)
    try {
      const res = await createAdminBookingFn({
        data: {
          memberIdentifier,
          roomId,
          bookingDate: data.today,
          startTime,
          endTime,
          participantsCount: Number(participantsCount),
          purpose: purpose.trim() || 'Diskusi Akademik',
        },
      })
      if (!res.ok) {
        setBookingError(res.error)
        return
      }
      setBookingOpen(false)
      setMemberIdentifier('')
      setPurpose('')
      const fresh = await getAdminDashboardFn({
        data: { rangeDays: Number(range) as 1 | 7 | 30 },
      })
      setData(fresh)
      await router.invalidate()
    } finally {
      setSavingBooking(false)
    }
  }

  const maxChartCount = Math.max(1, ...data.dailyChart.map((d) => d.count))
  const circulationAlertCount =
    data.kpis.overdueLoansCount + data.kpis.unpaidFinesCount
  const actionCount = circulationAlertCount + data.kpis.maintenanceCopies

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-[#111827]">
            Ringkasan Perpustakaan
          </h1>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Dasbor Administrator · Tanggal Operasional {data.today}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SegmentedTabs<'1' | '7' | '30'>
            ariaLabel="Rentang statistik"
            value={range}
            onChange={(val) => {
              void handleRangeChange(val)
            }}
            options={[
              { value: '1', label: 'Hari Ini' },
              { value: '7', label: '7 Hari' },
              { value: '30', label: '30 Hari' },
            ]}
          />

          <Link
            to="/admin/pinjaman"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#87000E] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#6E000B]"
          >
            <ScanBarcode className="h-3.5 w-3.5" />
            <span>Meja Sirkulasi</span>
          </Link>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B7280]">
              Total Buku
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FCE7E9] text-[#87000E]">
              <BookOpen className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#111827]">
            {data.kpis.totalCollections.toLocaleString('id-ID')}
          </p>
          <p className="mt-1 text-xs font-medium text-emerald-700">
            {data.kpis.availableCollections} eksemplar siap dipinjam
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B7280]">
              Total Anggota
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#111827]">
            {data.kpis.totalMembers.toLocaleString('id-ID')}
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">
            {data.kpis.activeMembers} anggota berstatus aktif
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B7280]">
              Kunjungan ({range === '1' ? 'Hari Ini' : `${range}h`})
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <ClipboardCheck className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#111827]">
            {loadingRange ? '...' : data.kpis.visitsInRange.toLocaleString('id-ID')}
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">
            {data.kpis.activeLoansCount} pinjaman aktif saat ini
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B7280]">
              Ruang Diskusi
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <DoorOpen className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#111827]">
            {data.kpis.activeRoomsCount} Ruang
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">
            {data.todayBookings.length} booking terjadwal hari ini
          </p>
        </div>
      </div>

      {/* Kunjungan Harian Chart Panel */}
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FCE7E9] text-[#87000E]">
              <BarChart3 className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-[#111827]">
                Kunjungan Harian (7 Hari Terakhir)
              </h2>
              <p className="text-xs text-[#6B7280]">
                Sorot batang grafik untuk melihat jumlah kunjungan harian
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {actionCount > 0 ? (
              <Link
                to={
                  circulationAlertCount > 0 ? '/admin/pinjaman' : '/admin/buku'
                }
                className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-[#87000E] transition hover:bg-red-100"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>{actionCount} perlu tindakan</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <Badge variant="success">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Semua Sirkulasi Aman</span>
              </Badge>
            )}
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-[#F3F4F6] bg-[#FAFAFB] px-4 pt-6 pb-4">
          <div className="grid h-44 grid-cols-7 items-end gap-3 sm:gap-5">
            {data.dailyChart.map((bar, idx) => {
              const pct = Math.max(10, Math.round((bar.count / maxChartCount) * 100))
              const isToday = idx === data.dailyChart.length - 1
              const isHovered = hoveredDate === bar.date

              return (
                <div
                  key={bar.date}
                  onMouseEnter={() => setHoveredDate(bar.date)}
                  onMouseLeave={() => setHoveredDate(null)}
                  className="relative flex h-full flex-col items-center justify-end"
                >
                  {(isHovered || isToday) && (
                    <div
                      className={cn(
                        'mb-1.5 rounded-md px-2 py-0.5 font-mono text-[11px] font-bold shadow-sm transition',
                        isHovered
                          ? 'bg-[#101018] text-white'
                          : 'bg-white text-[#374151] border border-[#E5E7EB]',
                      )}
                    >
                      {bar.count}
                    </div>
                  )}

                  <div className="flex w-full max-w-[44px] flex-1 items-end justify-center">
                    <div
                      style={{ height: `${pct}%` }}
                      className={cn(
                        'w-full rounded-t-md transition-all',
                        isToday || isHovered
                          ? 'bg-[#D63B2F]'
                          : 'bg-[#101018]/85 hover:bg-[#101018]',
                      )}
                    />
                  </div>
                  <span className="mt-2 text-[11px] font-medium text-[#6B7280]">
                    {bar.label}
                  </span>
                </div>
              )
            })}
          </div>
        </div>

        {/* Status Bar Summary Pills */}
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-[#6B7280]">
          <span className="inline-flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 text-[#D63B2F]" />
            <span>{data.kpis.overdueLoansCount} pinjaman lewat tempo</span>
          </span>
          <span className="text-[#D1D5DB]">|</span>
          <span className="inline-flex items-center gap-1.5">
            <span>
              Denda belum lunas:{' '}
              <strong className="font-mono text-[#111827]">
                Rp {data.kpis.unpaidFinesTotal.toLocaleString('id-ID')}
              </strong>
            </span>
          </span>
          <span className="text-[#D1D5DB]">|</span>
          <span className="inline-flex items-center gap-1.5">
            <Wrench className="h-3.5 w-3.5 text-amber-600" />
            <span>{data.kpis.maintenanceCopies} eksemplar perbaikan/hilang</span>
          </span>
        </div>
      </div>

      {/* Bottom 2-Column Grid: Recent Visitors + Today Room Schedule */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Kunjungan Terbaru */}
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-[#87000E]" />
              <h2 className="text-sm font-bold text-[#111827]">
                Kunjungan Terbaru
              </h2>
            </div>
            <Link
              to="/admin/kunjungan"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#87000E] hover:underline"
            >
              <span>Log lengkap</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {data.recentVisitors.length === 0 ? (
            <EmptyState
              title="Belum ada kunjungan tercatat"
              description="Catat kehadiran anggota atau tamu umum melalui meja presensi."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E5E7EB] text-[#6B7280]">
                    <th className="py-2 pr-3 font-semibold">Jam</th>
                    <th className="py-2 pr-3 font-semibold">Pengunjung</th>
                    <th className="py-2 pr-3 font-semibold">Instansi</th>
                    <th className="py-2 font-semibold">Keperluan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F6]">
                  {data.recentVisitors.map((v) => (
                    <tr key={v.id} className="hover:bg-[#FAFAFB]">
                      <td className="py-2.5 pr-3 font-mono text-[#6B7280]">
                        {formatTimeHm(v.visitTimestamp)}
                      </td>
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-[#111827]">
                          {v.guestName}
                        </p>
                        <p className="font-mono text-[11px] text-[#6B7280]">
                          {v.memberCode}
                        </p>
                      </td>
                      <td className="py-2.5 pr-3 text-[#374151]">
                        {v.institution}
                      </td>
                      <td className="py-2.5">
                        <Badge
                          variant={v.isRegisteredMember ? 'success' : 'neutral'}
                        >
                          {v.purpose}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Jadwal Ruang Diskusi Hari Ini */}
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 lg:col-span-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-[#87000E]" />
              <h2 className="text-sm font-bold text-[#111827]">
                Jadwal Ruang Diskusi Hari Ini
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  void openQuickBookingModal()
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Buat Booking</span>
              </Button>
            </div>
          </div>

          {data.todayBookings.length === 0 ? (
            <EmptyState
              title="Belum ada booking hari ini"
              description="Ruang diskusi tersedia sepanjang jam layanan 08:00-18:00."
            />
          ) : (
            <div className="space-y-2.5">
              {data.todayBookings.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] bg-[#FAFAFB] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#111827]">
                      {b.roomName}
                    </p>
                    <p className="truncate text-[11px] text-[#6B7280]">
                      {b.userName} ({b.userNikNpm}) · {b.participantsCount} orang
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="font-mono text-xs font-bold text-[#111827]">
                      {b.startTime}-{b.endTime}
                    </span>
                    <div className="mt-1">
                      <Badge
                        variant={
                          b.status === 'ACTIVE'
                            ? 'success'
                            : b.status === 'COMPLETED'
                              ? 'neutral'
                              : 'info'
                        }
                      >
                        {b.status === 'ACTIVE'
                          ? 'Berlangsung'
                          : b.status === 'COMPLETED'
                            ? 'Selesai'
                            : 'Terjadwal'}
                      </Badge>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-3 pt-2 text-right">
            <Link
              to="/admin/ruang-diskusi"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#87000E] hover:underline"
            >
              <span>Kelola seluruh jadwal ruang</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Quick Booking Modal */}
      <Modal
        open={bookingOpen}
        onClose={() => setBookingOpen(false)}
        title="Buat Booking Ruang Diskusi"
        description={`Penjadwalan langsung oleh Pustakawan untuk tanggal ${data.today} (maks. 8 peserta).`}
      >
        <form onSubmit={submitQuickBooking} className="space-y-3">
          {bookingError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {bookingError}
            </div>
          )}

          <div>
            <label
              htmlFor="quick-booking-member"
              className="mb-1 block text-xs font-semibold text-[#374151]"
            >
              NIK / NPM / Email Anggota
            </label>
            <Input
              id="quick-booking-member"
              value={memberIdentifier}
              onChange={(e) => setMemberIdentifier(e.target.value)}
              placeholder="Contoh: MEM-0019 atau MEMBER-1001"
              required
            />
          </div>

          <div>
            <label
              htmlFor="quick-booking-room"
              className="mb-1 block text-xs font-semibold text-[#374151]"
            >
              Ruang Diskusi
            </label>
            <select
              id="quick-booking-room"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              className="h-10 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 text-sm text-[#111827] focus:border-[#87000E] focus:outline-none"
              required
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.roomName} (Maks. {r.maxCapacity} org)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label
                htmlFor="quick-booking-start"
                className="mb-1 block text-xs font-semibold text-[#374151]"
              >
                Mulai
              </label>
              <Input
                id="quick-booking-start"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                placeholder="14:00"
                required
              />
            </div>
            <div>
              <label
                htmlFor="quick-booking-end"
                className="mb-1 block text-xs font-semibold text-[#374151]"
              >
                Selesai
              </label>
              <Input
                id="quick-booking-end"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                placeholder="16:00"
                required
              />
            </div>
            <div>
              <label
                htmlFor="quick-booking-participants"
                className="mb-1 block text-xs font-semibold text-[#374151]"
              >
                Peserta (1-8)
              </label>
              <Input
                id="quick-booking-participants"
                type="number"
                min={1}
                max={8}
                value={participantsCount}
                onChange={(e) => setParticipantsCount(e.target.value)}
                required
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="quick-booking-purpose"
              className="mb-1 block text-xs font-semibold text-[#374151]"
            >
              Keperluan Diskusi
            </label>
            <Input
              id="quick-booking-purpose"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="Contoh: Bedah buku kebijakan ekonomi"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setBookingOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={savingBooking || rooms.length === 0}
            >
              {savingBooking ? 'Menyimpan...' : 'Simpan Booking'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
