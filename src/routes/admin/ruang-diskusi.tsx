import * as React from 'react'
import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import {
  CalendarClock,
  CheckCircle2,
  DoorOpen,
  Plus,
  Users,
  X,
  XCircle,
} from 'lucide-react'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Modal } from '#/components/ui/modal'
import { EmptyState } from '#/components/ui/state-feedback'
import { cn } from '#/lib/utils'
import {
  createAdminBookingFn,
  listAdminRoomDataFn,
  updateBookingStatusFn,
} from '#/server/admin-fns'

export const Route = createFileRoute('/admin/ruang-diskusi')({
  validateSearch: (search: Record<string, unknown>): { date?: string } => ({
    date: typeof search.date === 'string' ? search.date : undefined,
  }),
  loaderDeps: ({ search }) => ({ date: search.date }),
  loader: async ({ deps }) => {
    const roomData = await listAdminRoomDataFn({
      data: { date: deps.date || undefined },
    })
    return { roomData }
  },
  component: AdminRoomsPage,
})

const SLOTS = [
  { start: '08:00', end: '10:00', label: '08:00 - 10:00' },
  { start: '10:00', end: '12:00', label: '10:00 - 12:00' },
  { start: '12:00', end: '14:00', label: '12:00 - 14:00' },
  { start: '14:00', end: '16:00', label: '14:00 - 16:00' },
  { start: '16:00', end: '18:00', label: '16:00 - 18:00' },
]

function AdminRoomsPage() {
  const { roomData } = Route.useLoaderData()
  const navigate = useNavigate({ from: '/admin/ruang-diskusi' })
  const router = useRouter()

  const activeRooms = React.useMemo(
    () => roomData.rooms.filter((r) => r.isActive),
    [roomData.rooms],
  )
  const [bookingOpen, setBookingOpen] = React.useState(false)
  const [memberIdentifier, setMemberIdentifier] = React.useState('')
  const [roomId, setRoomId] = React.useState(activeRooms.at(0)?.id ?? '')
  const [bookingDate, setBookingDate] = React.useState(roomData.date)
  const [startTime, setStartTime] = React.useState('14:00')
  const [endTime, setEndTime] = React.useState('16:00')
  const [participantsCount, setParticipantsCount] = React.useState('4')
  const [purpose, setPurpose] = React.useState('')
  const [error, setError] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [feedback, setFeedback] = React.useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  React.useEffect(() => {
    setBookingDate(roomData.date)
  }, [roomData.date])

  async function handleStatusChange(
    bookingId: string,
    status: 'SCHEDULED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED',
  ) {
    setBusy(true)
    setFeedback(null)
    try {
      const res = await updateBookingStatusFn({ data: { bookingId, status } })
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.error })
        return
      }
      setFeedback({
        type: 'success',
        text: `Status booking ruang diperbarui menjadi ${status}.`,
      })
      await router.invalidate()
    } finally {
      setBusy(false)
    }
  }

  async function submitBooking(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const res = await createAdminBookingFn({
        data: {
          memberIdentifier,
          roomId,
          bookingDate,
          startTime,
          endTime,
          participantsCount: Number(participantsCount),
          purpose: purpose.trim() || 'Diskusi Akademik',
        },
      })
      if (!res.ok) {
        setError(res.error)
        return
      }
      setBookingOpen(false)
      setPurpose('')
      setFeedback({
        type: 'success',
        text: `Booking ruang berhasil dijadwalkan untuk tanggal ${bookingDate}.`,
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
            Jadwal Ruang Diskusi
          </h1>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Monitor ketersediaan ruang, kontrol status check-in ruangan, dan aturan kapasitas maks. 8 orang (BR-6)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="date"
            aria-label="Filter tanggal jadwal"
            value={roomData.date}
            onChange={(e) => {
              void navigate({ search: { date: e.target.value } })
            }}
            className="h-9 rounded-lg border border-[#D1D5DB] bg-white px-3 text-xs font-semibold text-[#111827]"
          />

          <Button
            size="sm"
            onClick={() => {
              setError(null)
              setBookingOpen(true)
            }}
          >
            <Plus className="h-4 w-4" />
            <span>Buat Booking</span>
          </Button>
        </div>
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

      {/* Visual Slot Grid */}
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <DoorOpen className="h-4 w-4 text-[#87000E]" />
            <h2 className="text-sm font-bold text-[#111827]">
              Matriks Slot Harian ({roomData.date})
            </h2>
          </div>
          <span className="text-xs text-[#6B7280]">
            Klik slot kosong untuk menjadwalkan cepat
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#E5E7EB] text-[#6B7280]">
                <th className="py-2.5 pr-3 font-semibold">Ruangan</th>
                {SLOTS.map((s) => (
                  <th key={s.start} className="px-2 py-2.5 font-mono font-semibold">
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F4F6]">
              {activeRooms.map((room) => (
                <tr key={room.id}>
                  <td className="py-3 pr-3 align-top">
                    <p className="font-bold text-[#111827]">{room.roomName}</p>
                    <p className="text-[11px] text-[#6B7280]">
                      Kapasitas {room.maxCapacity} orang · {room.roomCode}
                    </p>
                  </td>
                  {SLOTS.map((slot) => {
                    const matches = roomData.dayBookings.filter(
                      (b) =>
                        b.roomId === room.id &&
                        b.startTime < slot.end &&
                        b.endTime > slot.start,
                    )
                    return (
                      <td key={slot.start} className="px-2 py-2 align-top">
                        {matches.length > 0 ? (
                          <div className="space-y-1">
                            {matches.map((b) => (
                              <div
                                key={b.id}
                                className="rounded-lg border border-[#F2C6C6] bg-[#FFF5F5] p-2"
                              >
                                <p className="truncate font-bold text-[#87000E]">
                                  {b.userName}
                                </p>
                                <p className="font-mono text-[10px] text-[#6B7280]">
                                  {b.startTime}-{b.endTime} · {b.participantsCount} org
                                </p>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setRoomId(room.id)
                              setBookingDate(roomData.date)
                              setStartTime(slot.start)
                              setEndTime(slot.end)
                              setBookingOpen(true)
                            }}
                            className="w-full rounded-lg border border-dashed border-[#D1D5DB] bg-[#FAFAFB] px-2 py-3 text-center text-[11px] font-medium text-[#6B7280] transition hover:border-[#87000E] hover:text-[#87000E]"
                          >
                            Tersedia
                          </button>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* All Scheduled Bookings Table */}
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
        <div className="mb-3 flex items-center gap-2">
          <CalendarClock className="h-4 w-4 text-[#87000E]" />
          <h2 className="text-sm font-bold text-[#111827]">
            Daftar Booking Terjadwal ({roomData.allBookings.length})
          </h2>
        </div>

        {roomData.allBookings.length === 0 ? (
          <EmptyState
            title="Belum ada booking tercatat"
            description="Semua jadwal pemakaian ruang diskusi akan tercantum di sini."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-[#6B7280]">
                  <th className="py-2.5 pr-3 font-semibold">Tanggal & Jam</th>
                  <th className="py-2.5 pr-3 font-semibold">Ruang</th>
                  <th className="py-2.5 pr-3 font-semibold">Pemohon</th>
                  <th className="py-2.5 pr-3 font-semibold">Peserta & Tujuan</th>
                  <th className="py-2.5 pr-3 font-semibold">Status</th>
                  <th className="py-2.5 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F4F6]">
                {roomData.allBookings.map((b) => (
                  <tr key={b.id} className="hover:bg-[#FAFAFB]">
                    <td className="py-3 pr-3 font-mono text-[#111827]">
                      <div className="font-bold">{b.bookingDate}</div>
                      <div className="text-[11px] text-[#6B7280]">
                        {b.startTime} - {b.endTime}
                      </div>
                    </td>
                    <td className="py-3 pr-3 font-semibold text-[#111827]">
                      {b.roomName}
                    </td>
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-[#111827]">
                        {b.userName}
                      </p>
                      <p className="font-mono text-[11px] text-[#6B7280]">
                        {b.userNikNpm}
                      </p>
                    </td>
                    <td className="py-3 pr-3">
                      <p className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[#374151]">
                        <Users className="h-3.5 w-3.5 text-[#6B7280]" />
                        <span>{b.participantsCount} orang</span>
                      </p>
                      <p className="text-[11px] text-[#6B7280]">{b.purpose}</p>
                    </td>
                    <td className="py-3 pr-3">
                      <Badge
                        variant={
                          b.status === 'ACTIVE'
                            ? 'success'
                            : b.status === 'CANCELLED'
                              ? 'danger'
                              : b.status === 'COMPLETED'
                                ? 'neutral'
                                : 'info'
                        }
                      >
                        {b.status === 'ACTIVE'
                          ? 'Berlangsung'
                          : b.status === 'CANCELLED'
                            ? 'Dibatalkan'
                            : b.status === 'COMPLETED'
                              ? 'Selesai'
                              : 'Terjadwal'}
                      </Badge>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        {b.status === 'SCHEDULED' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={busy}
                            onClick={() => {
                              void handleStatusChange(b.id, 'ACTIVE')
                            }}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Check-in</span>
                          </Button>
                        )}
                        {(b.status === 'SCHEDULED' || b.status === 'ACTIVE') && (
                          <>
                            <Button
                              size="sm"
                              disabled={busy}
                              onClick={() => {
                                void handleStatusChange(b.id, 'COMPLETED')
                              }}
                            >
                              Selesai
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              disabled={busy}
                              onClick={() => {
                                void handleStatusChange(b.id, 'CANCELLED')
                              }}
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>Batalkan</span>
                            </Button>
                          </>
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

      {/* Create Booking Modal */}
      <Modal
        open={bookingOpen}
        onClose={() => setBookingOpen(false)}
        title="Buat Booking Ruang Diskusi"
        description="Penjadwalan ruang oleh Pustakawan (maks. 8 orang, anti-bentrok)."
      >
        <form onSubmit={submitBooking} className="space-y-3">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="admin-book-member"
              className="mb-1 block text-xs font-semibold text-[#374151]"
            >
              NIK / NPM / Email Anggota
            </label>
            <Input
              id="admin-book-member"
              value={memberIdentifier}
              onChange={(e) => setMemberIdentifier(e.target.value)}
              placeholder="Contoh: MEM-0019 atau email anggota"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="admin-book-room"
                className="mb-1 block text-xs font-semibold text-[#374151]"
              >
                Ruang
              </label>
              <select
                id="admin-book-room"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 text-xs font-semibold text-[#111827]"
              >
                {activeRooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.roomName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="admin-book-date"
                className="mb-1 block text-xs font-semibold text-[#374151]"
              >
                Tanggal
              </label>
              <Input
                id="admin-book-date"
                type="date"
                value={bookingDate}
                onChange={(e) => setBookingDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label
                htmlFor="admin-book-start"
                className="mb-1 block text-xs font-semibold text-[#374151]"
              >
                Mulai
              </label>
              <Input
                id="admin-book-start"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
              />
            </div>
            <div>
              <label
                htmlFor="admin-book-end"
                className="mb-1 block text-xs font-semibold text-[#374151]"
              >
                Selesai
              </label>
              <Input
                id="admin-book-end"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                required
              />
            </div>
            <div>
              <label
                htmlFor="admin-book-participants"
                className="mb-1 block text-xs font-semibold text-[#374151]"
              >
                Peserta (1-8)
              </label>
              <Input
                id="admin-book-participants"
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
              htmlFor="admin-book-purpose"
              className="mb-1 block text-xs font-semibold text-[#374151]"
            >
              Tujuan Penggunaan
            </label>
            <Input
              id="admin-book-purpose"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="Contoh: Diskusi riset kebijakan fiskal"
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
            <Button type="submit" disabled={busy}>
              {busy ? 'Menyimpan...' : 'Simpan Booking'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
