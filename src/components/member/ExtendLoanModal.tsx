import * as React from 'react'
import { Button } from '#/components/ui/button'
import { Modal } from '#/components/ui/modal'
import { addDaysToIsoDate } from '#/lib/date'
import type { MemberLoanItem } from '#/server/member'
import { extendMemberLoanFn } from '#/server/member-fns'

interface ExtendLoanModalProps {
  loan: MemberLoanItem | null
  onClose: () => void
  onExtended: () => void
}

export function ExtendLoanModal({
  loan,
  onClose,
  onExtended,
}: ExtendLoanModalProps) {
  const [submitting, setSubmitting] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    setError(null)
  }, [loan?.id])

  if (!loan) return null

  const nextDue = addDaysToIsoDate(loan.dueDate, 7)

  async function handleConfirm() {
    if (!loan) return
    setError(null)
    setSubmitting(true)
    try {
      const res = await extendMemberLoanFn({ data: { borrowId: loan.id } })
      if (!res.ok) {
        setError(res.error)
        return
      }
      onExtended()
      onClose()
    } catch {
      setError('Gagal memperpanjang masa pinjam. Silakan coba lagi.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={Boolean(loan)}
      onClose={onClose}
      title="Perpanjang Masa Pinjam (+7 Hari)"
      description="Perpanjangan mandiri maks. 1x jika bebas denda (FR-18, BR-2, BR-4)."
    >
      <div className="space-y-3.5 text-xs">
        <div className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3.5">
          <p className="text-[11px] font-semibold text-[#6B7280]">
            Koleksi yang Diperpanjang
          </p>
          <p className="mt-1 text-sm font-bold text-[#111827]">
            {loan.title} · {loan.author} ({loan.barcode})
          </p>
        </div>

        <div className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3.5">
          <p className="text-[11px] font-semibold text-[#6B7280]">
            Perubahan Tanggal Jatuh Tempo
          </p>
          <p className="mt-1 text-sm font-bold text-[#87000E]">
            {loan.dueDate} {'->'} {nextDue} (+7 hari)
          </p>
        </div>

        <div className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-3.5">
          <p className="text-[11px] font-semibold text-[#6B7280]">
            Status Kelayakan Anggota
          </p>
          <p className="mt-1 font-medium text-[#111827]">
            Bebas denda (Rp 0) · Sisa kuota perpanjangan setelah ini: 0x
          </p>
        </div>

        {error ? (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#DC2626]">
            {error}
          </p>
        ) : null}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button
            type="button"
            disabled={submitting}
            onClick={() => void handleConfirm()}
          >
            {submitting ? 'Memproses...' : 'Perpanjang (+7h)'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
