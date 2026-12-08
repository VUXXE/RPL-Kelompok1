import * as React from 'react'
import { Button } from '#/components/ui/button'
import { Input, Textarea } from '#/components/ui/input'
import { Modal } from '#/components/ui/modal'
import { createBookRequestFn } from '#/server/member-fns'

interface BookRequestModalProps {
  open: boolean
  onClose: () => void
  onCreated: () => void
}

export function BookRequestModal({
  open,
  onClose,
  onCreated,
}: BookRequestModalProps) {
  const [title, setTitle] = React.useState('')
  const [author, setAuthor] = React.useState('')
  const [publisher, setPublisher] = React.useState('')
  const [publishYear, setPublishYear] = React.useState('2024')
  const [isbnEstimate, setIsbnEstimate] = React.useState('')
  const [academicReason, setAcademicReason] = React.useState('')
  const [submitting, setSubmitting] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const res = await createBookRequestFn({
        data: {
          title,
          author,
          publisher,
          publishYear: Number(publishYear) || new Date().getFullYear(),
          isbnEstimate: isbnEstimate.trim() || undefined,
          academicReason,
        },
      })
      if (!res.ok) {
        setError(res.error)
        return
      }
      setTitle('')
      setAuthor('')
      setPublisher('')
      setIsbnEstimate('')
      setAcademicReason('')
      onCreated()
      onClose()
    } catch {
      setError('Gagal mengirim usulan buku. Silakan coba lagi.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Ajukan Usulan Pengadaan Buku"
      description="Usulan literatur akademik untuk ditinjau pustakawan (FR-22)."
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#111827]">
              Judul Buku
            </label>
            <Input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Thinking, Fast and Slow"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#111827]">
              Pengarang
            </label>
            <Input
              required
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Nama penulis"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#111827]">
              Penerbit
            </label>
            <Input
              required
              value={publisher}
              onChange={(e) => setPublisher(e.target.value)}
              placeholder="Nama penerbit"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#111827]">
              Tahun Terbit
            </label>
            <Input
              required
              type="number"
              min={1800}
              max={2035}
              value={publishYear}
              onChange={(e) => setPublishYear(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#111827]">
              Estimasi ISBN (Opsional)
            </label>
            <Input
              value={isbnEstimate}
              onChange={(e) => setIsbnEstimate(e.target.value)}
              placeholder="978-..."
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#111827]">
            Alasan Kebutuhan Akademis
          </label>
          <Textarea
            required
            value={academicReason}
            onChange={(e) => setAcademicReason(e.target.value)}
            placeholder="Jelaskan relevansi buku ini untuk riset atau perkuliahan..."
          />
        </div>

        {error ? (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-[#DC2626]">
            {error}
          </p>
        ) : null}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Tutup
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Mengirim...' : 'Kirim Usulan'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
