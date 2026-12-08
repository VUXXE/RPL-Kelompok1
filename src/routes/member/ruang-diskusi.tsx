import * as React from 'react'
import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import { CalendarClock, DoorOpen, Plus } from 'lucide-react'
import { z } from 'zod'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Modal } from '#/components/ui/modal'
import { SegmentedTabs } from '#/components/ui/segmented-tabs'
import { EmptyState } from '#/components/ui/state-feedback'
import { addDaysToIsoDate } from '#/lib/date'
import { cn } from '#/lib/utils'
import type { RoomBookingItem } from '#/server/member'
import {
  cancelRoomBookingFn,
  getMemberRoomScheduleFn,
  saveRoomBookingFn,
} from '#/server/member-fns'

const roomSearchSchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .catch(undefined),
})

const TIME_SLOTS = [
  { start: '08:00', end: '10:00' },
  { start: '10:00', end: '12:00' },
  { start: '12:00', end: '14:00' },
  { start: '14:00', end: '16:00' },
  { start: '16:00', end: '18:00' },
] as const

export const Route = createFileRoute('/member/ruang-diskusi')({
  validateSearch: (search) => roomSearchSchema.parse(search),
  loaderDeps: ({ search }) => ({ date: search.date }),
  loader: async ({ deps }) => getMemberRoomScheduleFn({ data: { date: deps.date } }),
  component: MemberDiscussionRoomsPage,
})

function bookingStatusBadge(status: string) {
  if (status === 'ACTIVE') return <Badge variant="warning">Aktif Sekarang</Badge>
  if (status === 'COMPLETED') return <Badge variant="success">Selesai</Badge>
  if (status === 'CANCELLED') return <Badge variant="danger">Dibatalkan</Badge>
  return <Badge variant="info">Terjadwal</Badge>
}

function MemberDiscussionRoomsPage() {
  const schedule = Route.useLoaderData()
  const router = useRouter()
  const navigate = useNavigate({ from: Route.fullPath })

  const tomorrow = addDaysToIsoDate(schedule.today, 1)
  const [mineOnly, setMineOnly] = React.useState(false)

  const activeTab: 'today' | 'tomorrow' | 'mine' = mineOnly
    ? 'mine'
    : schedule.date === tomorrow
      ? 'tomorrow'
      : 'today'

  const [modalOpen, setModalOpen] = React.useState(false)
  const [editingId, setEditingId] = React.useState<string | undefined>(undefined)
  const [roomId, setRoomId] = React.useState(schedule.rooms.at(0)?.id ?? '')
  const [bookingDate, setBookingDate] = React.useState(schedule.date)
  const [startTime, setStartTime] = React.useState('10:00')
  const [endTime, setEndTime] = React.useState('12:00')
  const [participantsCount, setParticipantsCount] = React.useState(4)
  const [purpose, setPurpose] = React.useState('')
  const [submitting, setSubmitting] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [cancellingId, setCancellingId] = React.useState<string | null>(null)
  const [cancelError, setCancelError] = React.useState<string | null>(null)

  function openNewBooking(
    presetRoomId?: string,
    presetStart?: string,
    presetEnd?: string,
  ) {
    setEditingId(undefined)
    setRoomId(presetRoomId ?? schedule.rooms.at(0)?.id ?? '')
    setBookingDate(schedule.date)
    setStartTime(presetStart ?? '10:00')
    setEndTime(presetEnd ?? '12:00')
    setParticipantsCount(4)
    setPurpose('')
    setError(null)
    setModalOpen(true)
  }

  function openEditBooking(b: RoomBookingItem) {
    setEditingId(b.id)
    setRoomId(b.roomId)
    setBookingDate(b.bookingDate)
    setStartTime(b.startTime)
    setEndTime(b.endTime)
    setParticipantsCount(b.participantsCount)
    setPurpose(b.purpose)
    setError(null)
    setModalOpen(true)
  }

  async function handleSaveBooking(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const res = await saveRoomBookingFn({
        data: {
          bookingId: editingId,
          roomId,
          bookingDate,
          startTime,
          endTime,
          participantsCount,
          purpose,
        },
      })
      if (!res.ok) {
        setError(res.error)
        return
      }
      setModalOpen(false)
      setMineOnly(false)
      await navigate({ search: { date: bookingDate } })
      await router.invalidate()
    } catch {
      setError('Gagal menyimpan reservasi ruang diskusi.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleCancel(id: string) {
    setCancelError(null)
    setCancellingId(id)
    try {
      const res = await cancelRoomBookingFn({ data: { bookingId: id } })
      if (!res.ok) {
        setCancelError(res.error)
        return
      }
      await router.invalidate()
    } catch {
      setCancelError('Gagal membatalkan reservasi. Silakan coba lagi.')
    } finally {
      setCancellingId(null)
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-extrabold tracking-tight text-[#111827]">
          Reservasi Ruang Diskusi
        </h1>

        <div className="flex flex-wrap items-center gap-3">
          <SegmentedTabs<'today' | 'tomorrow' | 'mine'>
            ariaLabel="Pilih tampilan jadwal ruang"
            value={activeTab}
            onChange={(val) => {
              if (val === 'mine') {
                setMineOnly(true)
              } else if (val === 'today') {
                setMineOnly(false)
                void navigate({ search: { date: schedule.today } })
              } else {
                setMineOnly(false)
                void navigate({ search: { date: tomorrow } })
              }
            }}
            options={[
              {
                value: 'today',
                label:
                  schedule.date !== tomorrow ? schedule.date : schedule.today,
              },
              { value: 'tomorrow', label: 'Besok' },
              {
                value: 'mine',
                label: 'Booking Saya',
                count: schedule.myBookings.filter(
                  (b) => b.status !== 'CANCELLED',
                ).length,
              },
            ]}
          />

          <Button size="sm" onClick={() => openNewBooking()}>
            <Plus className="h-4 w-4" />
            <span>Booking Ruang</span>
          </Button>
        </div>
      </div>

      {/* Interactive Slot Timeline (hidden when focusing on Booking Saya) */}
      {!mineOnly ? (
        <section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#111827]">
              <DoorOpen className="h-4 w-4 text-[#87000E]" />
              <span>
                Ketersediaan Slot (08:00 - 18:00 · Maks. 8 Orang/Ruang ·{' '}
                {schedule.date})
              </span>
            </h2>
            <div className="flex items-center gap-2 text-xs text-[#6B7280]">
              <span>Klik slot kosong untuk reservasi cepat</span>
              <input
                type="date"
                value={schedule.date}
                min={schedule.today}
                onChange={(e) => {
                  if (e.target.value) {
                    setMineOnly(false)
                    void navigate({ search: { date: e.target.value } })
                  }
                }}
                aria-label="Pilih tanggal ruang diskusi"
                className="rounded-md border border-[#D1D5DB] px-2 py-1 text-xs text-[#111827]"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[680px]">
              <div className="mb-2 grid grid-cols-6 gap-2 text-center text-[11px] font-semibold text-[#6B7280]">
                <div className="text-left">Ruangan</div>
                {TIME_SLOTS.map((slot) => (
                  <div key={slot.start}>
                    {slot.start} - {slot.end}
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                {schedule.rooms.map((room) => (
                  <div
                    key={room.id}
                    className="grid grid-cols-6 items-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3"
                  >
                    <div className="pr-2 text-xs font-bold text-[#111827]">
                      {room.roomName.replace(' (Lantai 2)', '')}
                    </div>

                    {TIME_SLOTS.map((slot) => {
                      const slotBookings = schedule.dayBookings.filter(
                        (b) =>
                          b.roomId === room.id &&
                          b.startTime < slot.end &&
                          b.endTime > slot.start,
                      )

                      if (slotBookings.length === 0) {
                        return (
                          <button
                            key={slot.start}
                            type="button"
                            onClick={() =>
                              openNewBooking(room.id, slot.start, slot.end)
                            }
                            className="flex h-10 items-center justify-center rounded-lg border border-dashed border-[#D1D5DB] bg-white px-2 text-[11px] font-medium text-[#6B7280] transition-colors hover:border-[#87000E] hover:text-[#87000E] cursor-pointer"
                          >
                            + Slot Kosong
                          </button>
                        )
                      }

                      return (
                        <div key={slot.start} className="space-y-1">
                          {slotBookings.map((booking) => {
                            const firstName = booking.userName.split(' ')[0]
                            return (
                              <div
                                key={booking.id}
                                title={`${booking.userName} (${booking.startTime}-${booking.endTime}, ${booking.participantsCount}/8 org): ${booking.purpose}`}
                                className={cn(
                                  'flex items-center justify-center rounded-lg px-2 text-center text-[11px] font-semibold',
                                  slotBookings.length > 1 ? 'h-7' : 'h-10',
                                  booking.isOwn
                                    ? 'bg-[#87000E] text-white'
                                    : 'border border-[#87000E]/30 bg-[#FDF2F3] text-[#87000E]',
                                )}
                              >
                                <span className="truncate">
                                  {firstName} · {booking.startTime}-
                                  {booking.endTime} ({booking.participantsCount}
                                  /8)
                                </span>
                              </div>
                            )
                          })}
                        </div>
                      )
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* My Bookings */}
      <section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#111827]">
            <CalendarClock className="h-4 w-4 text-[#87000E]" />
            <span>Jadwal Booking Saya & Aturan Kapasitas</span>
          </h2>
          <span className="text-xs text-[#6B7280]">
            Maks. 8 peserta/ruang · Anti-overlap slot otomatis (FR-36, BR-6)
          </span>
        </div>

        {cancelError ? (
          <p className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#DC2626]">
            {cancelError}
          </p>
        ) : null}

        {schedule.myBookings.length === 0 ? (
          <EmptyState
            title="Belum ada reservasi ruang diskusi"
            description="Klik salah satu slot kosong atau tombol + Booking Ruang untuk menjadwalkan diskusi kelompok Anda."
            actionLabel="+ Booking Ruang"
            onAction={() => openNewBooking()}
          />
        ) : (
          <div className="space-y-3">
            {schedule.myBookings.map((b) => (
              <div
                key={b.id}
                className={cn(
                  'flex flex-col justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-center',
                  b.status === 'CANCELLED'
                    ? 'border-[#E5E7EB] bg-[#F9FAFB] opacity-75'
                    : 'border-[#87000E]/35 bg-[#FDF2F3]/70',
                )}
              >
                <div>
                  <p className="text-sm font-bold text-[#111827]">
                    {b.roomName.replace(' (Lantai 2)', '')} · {b.bookingDate} ·{' '}
                    {b.startTime} - {b.endTime} WIB
                  </p>
                  <p className="mt-1 text-xs text-[#6B7280]">
                    Pemesan: {b.userName} ({b.userNikNpm}) ·{' '}
                    {b.participantsCount} Peserta (Maks. 8) · {b.purpose}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {bookingStatusBadge(b.status)}
                  {b.status === 'SCHEDULED' || b.status === 'ACTIVE' ? (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={cancellingId === b.id}
                        onClick={() => openEditBooking(b)}
                      >
                        Ubah Jadwal
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={cancellingId === b.id}
                        onClick={() => void handleCancel(b.id)}
                      >
                        {cancellingId === b.id ? 'Membatalkan...' : 'Batalkan'}
                      </Button>
                    </>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Create / Edit Room Booking Modal (Figma 6:1027) */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingId ? 'Ubah Jadwal Ruang Diskusi' : 'Buat Booking Ruang Diskusi'
        }
        description="Kapasitas maksimal 8 peserta per ruang dengan validasi anti-bentrok (BR-6)."
      >
        <form onSubmit={handleSaveBooking} className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#111827]">
                Ruang Diskusi
              </label>
              <select
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                className="flex h-11 w-full rounded-lg border border-[#D1D5DB] bg-white px-3 text-sm text-[#111827] focus:border-[#6B1822] focus:outline-none"
              >
                {schedule.rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.roomName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#111827]">
                Tanggal
              </label>
              <Input
                type="date"
                required
                min={schedule.today}
                value={bookingDate}
                onChange={(e) => setBookingDate(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#111827]">
                Jam Mulai
              </label>
              <Input
                type="time"
                required
                min="08:00"
                max="17:30"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#111827]">
                Jam Selesai
              </label>
              <Input
                type="time"
                required
                min="08:30"
                max="18:00"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#111827]">
                Jumlah Peserta (1-8)
              </label>
              <Input
                type="number"
                required
                min={1}
                max={8}
                value={participantsCount}
                onChange={(e) => setParticipantsCount(Number(e.target.value))}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#111827]">
              Keperluan Diskusi
            </label>
            <Input
              required
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="Contoh: Diskusi Riset Kebijakan Fiskal"
            />
          </div>

          {error ? (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#DC2626]">
              {error}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Tutup
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Menyimpan...' : 'Simpan Booking'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
