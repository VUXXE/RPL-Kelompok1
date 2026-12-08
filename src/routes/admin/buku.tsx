import * as React from 'react'
import { createFileRoute, Link, useRouter } from '@tanstack/react-router'
import {
  Barcode,
  BookCheck,
  BookOpen,
  Library,
  Plus,
  ScanBarcode,
  Search,
  Wrench,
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
  addBookCopyFn,
  createCollectionFn,
  listAdminBooksFn,
  updateCopyStatusFn,
} from '#/server/admin-fns'

export const Route = createFileRoute('/admin/buku')({
  loader: async () => {
    const books = await listAdminBooksFn()
    return { books }
  },
  component: AdminBooksPage,
})

function AdminBooksPage() {
  const { books } = Route.useLoaderData()
  const router = useRouter()

  const [typeTab, setTypeTab] = React.useState<
    'ALL' | 'BOOK' | 'JOURNAL' | 'MAGAZINE'
  >('ALL')
  const [searchText, setSearchText] = React.useState('')
  const [expandedColId, setExpandedColId] = React.useState<string | null>(
    books[0]?.id ?? null,
  )
  const [feedback, setFeedback] = React.useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  const [createColOpen, setCreateColOpen] = React.useState(false)
  const [colTitle, setColTitle] = React.useState('')
  const [colAuthor, setColAuthor] = React.useState('')
  const [colPublisher, setColPublisher] = React.useState('')
  const [colYear, setColYear] = React.useState('2025')
  const [colIsbn, setColIsbn] = React.useState('')
  const [colDdc, setColDdc] = React.useState('330.01')
  const [colType, setColType] = React.useState<'BOOK' | 'JOURNAL' | 'MAGAZINE'>(
    'BOOK',
  )
  const [colSynopsis, setColSynopsis] = React.useState('')
  const [colBarcode, setColBarcode] = React.useState('')
  const [colRack, setColRack] = React.useState('Rak A1')
  const [colIsRef, setColIsRef] = React.useState(false)
  const [colError, setColError] = React.useState<string | null>(null)
  const [savingCol, setSavingCol] = React.useState(false)

  const [addCopyFor, setAddCopyFor] = React.useState<{
    id: string
    title: string
  } | null>(null)
  const [copyBarcode, setCopyBarcode] = React.useState('')
  const [copyRack, setCopyRack] = React.useState('Rak A1')
  const [copyError, setCopyError] = React.useState<string | null>(null)
  const [savingCopy, setSavingCopy] = React.useState(false)

  const filtered = React.useMemo(() => {
    const q = searchText.trim().toLowerCase()
    return books.filter((b) => {
      if (typeTab !== 'ALL' && b.collectionType !== typeTab) return false
      if (!q) return true
      return (
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        b.isbn.toLowerCase().includes(q) ||
        b.ddcCode.toLowerCase().includes(q) ||
        b.copies.some((c) => c.barcode.toLowerCase().includes(q))
      )
    })
  }, [books, typeTab, searchText])

  const totalCopies = books.reduce((sum, b) => sum + b.copies.length, 0)
  const availableCopies = books.reduce((sum, b) => sum + b.availableCount, 0)
  const borrowedCopies = books.reduce((sum, b) => sum + b.borrowedCount, 0)
  const maintenanceCopies = books.reduce(
    (sum, b) => sum + b.maintenanceCount,
    0,
  )

  async function handleCreateCollection(e: React.FormEvent) {
    e.preventDefault()
    setColError(null)
    setSavingCol(true)
    try {
      const res = await createCollectionFn({
        data: {
          title: colTitle,
          author: colAuthor,
          publisher: colPublisher,
          publishYear: Number(colYear),
          isbn: colIsbn,
          ddcCode: colDdc,
          collectionType: colType,
          synopsis: colSynopsis,
          isReferenceOnly: colIsRef,
          initialBarcode: colBarcode,
          rackLocation: colRack,
        },
      })
      if (!res.ok) {
        setColError(res.error)
        return
      }
      setCreateColOpen(false)
      setColTitle('')
      setColAuthor('')
      setColPublisher('')
      setColIsbn('')
      setColSynopsis('')
      setColBarcode('')
      setColIsRef(false)
      setFeedback({
        type: 'success',
        text: `Koleksi baru berhasil dikatalogkan dengan eksemplar ${colBarcode}.`,
      })
      setExpandedColId(res.id)
      await router.invalidate()
    } finally {
      setSavingCol(false)
    }
  }

  async function handleAddCopy(e: React.FormEvent) {
    e.preventDefault()
    if (!addCopyFor) return
    setCopyError(null)
    setSavingCopy(true)
    try {
      const res = await addBookCopyFn({
        data: {
          collectionId: addCopyFor.id,
          barcode: copyBarcode,
          rackLocation: copyRack,
        },
      })
      if (!res.ok) {
        setCopyError(res.error)
        return
      }
      setFeedback({
        type: 'success',
        text: `Eksemplar ${copyBarcode} ditambahkan ke "${addCopyFor.title}".`,
      })
      setAddCopyFor(null)
      setCopyBarcode('')
      await router.invalidate()
    } finally {
      setSavingCopy(false)
    }
  }

  async function handleCopyStatus(
    copyId: string,
    status: 'AVAILABLE' | 'MAINTENANCE' | 'LOST',
  ) {
    const res = await updateCopyStatusFn({ data: { copyId, status } })
    if (!res.ok) {
      setFeedback({ type: 'error', text: res.error })
      return
    }
    setFeedback({
      type: 'success',
      text: `Status eksemplar diperbarui menjadi ${status}.`,
    })
    await router.invalidate()
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-[#111827]">
            Koleksi Buku
          </h1>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Katalog bibliografis DDC, pendaftaran barcode eksemplar fisik, dan status kondisi rak
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SegmentedTabs<'ALL' | 'BOOK' | 'JOURNAL' | 'MAGAZINE'>
            ariaLabel="Filter jenis koleksi"
            value={typeTab}
            onChange={setTypeTab}
            options={[
              { value: 'ALL', label: 'Semua', count: books.length },
              {
                value: 'BOOK',
                label: 'Buku',
                count: books.filter((b) => b.collectionType === 'BOOK').length,
              },
              {
                value: 'JOURNAL',
                label: 'Jurnal',
                count: books.filter((b) => b.collectionType === 'JOURNAL')
                  .length,
              },
              {
                value: 'MAGAZINE',
                label: 'Majalah',
                count: books.filter((b) => b.collectionType === 'MAGAZINE')
                  .length,
              },
            ]}
          />

          <Link
            to="/admin/stock-opname"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D1D5DB] bg-white px-3 text-xs font-semibold text-[#111827] transition hover:bg-[#F9FAFB]"
          >
            <ScanBarcode className="h-3.5 w-3.5 text-[#87000E]" />
            <span>Sesi Stock Opname</span>
          </Link>

          <Button
            size="sm"
            onClick={() => {
              setColError(null)
              setCreateColOpen(true)
            }}
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Koleksi</span>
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

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B7280]">
              Judul Katalog
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FCE7E9] text-[#87000E]">
              <Library className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#111827]">
            {books.length}
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">
            {totalCopies} eksemplar fisik tercatat
          </p>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B7280]">
              Tersedia di Rak
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <BookCheck className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#111827]">
            {availableCopies}
          </p>
          <p className="mt-1 text-xs text-emerald-700">Siap dipinjamkan</p>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B7280]">
              Sedang Dipinjam
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
              <BookOpen className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#111827]">
            {borrowedCopies}
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">Eksemplar di pemustaka</p>
        </div>

        <div className="rounded-xl border border-[#E5E7EB] bg-white p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#6B7280]">
              Perbaikan / Hilang
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <Wrench className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#111827]">
            {maintenanceCopies}
          </p>
          <p className="mt-1 text-xs text-[#6B7280]">Butuh verifikasi kondisi</p>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
        <Input
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="Cari judul koleksi, pengarang, ISBN/ISSN, DDC, atau barcode eksemplar..."
          className="pl-10"
        />
      </div>

      {/* Catalog & Copy List */}
      <div className="rounded-xl border border-[#E5E7EB] bg-white p-5">
        <h2 className="mb-3 text-sm font-bold text-[#111827]">
          Daftar Koleksi & Status Eksemplar Fisik ({filtered.length})
        </h2>

        {filtered.length === 0 ? (
          <EmptyState
            title="Koleksi tidak ditemukan"
            description="Sesuaikan filter jenis koleksi atau kata kunci pencarian."
          />
        ) : (
          <div className="divide-y divide-[#E5E7EB]">
            {filtered.map((col) => {
              const isOpen = expandedColId === col.id
              return (
                <div key={col.id} className="py-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedColId(isOpen ? null : col.id)
                      }
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-[#F3F4F6] px-2 py-0.5 font-mono text-[11px] font-bold text-[#374151]">
                          DDC {col.ddcCode}
                        </span>
                        <Badge
                          variant={
                            col.collectionType === 'BOOK'
                              ? 'neutral'
                              : col.collectionType === 'JOURNAL'
                                ? 'info'
                                : 'warning'
                          }
                        >
                          {col.collectionType}
                        </Badge>
                        {col.isReferenceOnly && (
                          <Badge variant="brand">Referensi Saja</Badge>
                        )}
                      </div>
                      <p className="mt-1 text-sm font-bold text-[#111827]">
                        {col.title}
                      </p>
                      <p className="text-xs text-[#6B7280]">
                        {col.author} · {col.publisher} ({col.publishYear}) · ISBN{' '}
                        <span className="font-mono">{col.isbn}</span>
                      </p>
                    </button>

                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="success">
                        {col.availableCount} Tersedia
                      </Badge>
                      <Badge variant="neutral">
                        {col.borrowedCount} Dipinjam
                      </Badge>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setCopyError(null)
                          setAddCopyFor({ id: col.id, title: col.title })
                        }}
                      >
                        <Barcode className="h-3.5 w-3.5" />
                        <span>+ Eksemplar</span>
                      </Button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="mt-3 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-3">
                      <p className="mb-2 text-[11px] font-bold tracking-wide text-[#6B7280] uppercase">
                        Eksemplar Fisik ({col.copies.length})
                      </p>
                      {col.copies.length === 0 ? (
                        <p className="text-xs text-[#6B7280]">
                          Belum ada eksemplar terdaftar. Klik &ldquo;+ Eksemplar&rdquo; untuk mendaftarkan barcode fisik.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {col.copies.map((cp) => (
                            <div
                              key={cp.id}
                              className="flex items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-white px-3 py-2 text-xs"
                            >
                              <div>
                                <p className="font-mono font-bold text-[#111827]">
                                  {cp.barcode}
                                </p>
                                <p className="text-[11px] text-[#6B7280]">
                                  {cp.rackLocation}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5">
                                {cp.status === 'BORROWED' ? (
                                  <Badge variant="info">Dipinjam</Badge>
                                ) : (
                                  <select
                                    aria-label={`Status ${cp.barcode}`}
                                    value={cp.status}
                                    onChange={(e) => {
                                      void handleCopyStatus(
                                        cp.id,
                                        e.target.value as
                                          | 'AVAILABLE'
                                          | 'MAINTENANCE'
                                          | 'LOST',
                                      )
                                    }}
                                    className="rounded-md border border-[#D1D5DB] bg-white px-2 py-1 text-[11px] font-semibold text-[#111827]"
                                  >
                                    <option value="AVAILABLE">Tersedia</option>
                                    <option value="MAINTENANCE">Perbaikan</option>
                                    <option value="LOST">Hilang</option>
                                  </select>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Add Collection Modal */}
      <Modal
        open={createColOpen}
        onClose={() => setCreateColOpen(false)}
        title="Tambah Koleksi Baru"
        description="Input metadata bibliografis lengkap beserta barcode eksemplar pertama."
      >
        <form onSubmit={handleCreateCollection} className="space-y-3">
          {colError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {colError}
            </div>
          )}

          <div>
            <label
              htmlFor="col-title"
              className="mb-1 block text-xs font-semibold text-[#374151]"
            >
              Judul Koleksi
            </label>
            <Input
              id="col-title"
              value={colTitle}
              onChange={(e) => setColTitle(e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="col-author"
                className="mb-1 block text-xs font-semibold text-[#374151]"
              >
                Pengarang
              </label>
              <Input
                id="col-author"
                value={colAuthor}
                onChange={(e) => setColAuthor(e.target.value)}
                required
              />
            </div>
            <div>
              <label
                htmlFor="col-publisher"
                className="mb-1 block text-xs font-semibold text-[#374151]"
              >
                Penerbit
              </label>
              <Input
                id="col-publisher"
                value={colPublisher}
                onChange={(e) => setColPublisher(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label
                htmlFor="col-year"
                className="mb-1 block text-xs font-semibold text-[#374151]"
              >
                Tahun
              </label>
              <Input
                id="col-year"
                type="number"
                value={colYear}
                onChange={(e) => setColYear(e.target.value)}
                required
              />
            </div>
            <div>
              <label
                htmlFor="col-ddc"
                className="mb-1 block text-xs font-semibold text-[#374151]"
              >
                Kode DDC
              </label>
              <Input
                id="col-ddc"
                value={colDdc}
                onChange={(e) => setColDdc(e.target.value)}
                required
              />
            </div>
            <div>
              <label
                htmlFor="col-type"
                className="mb-1 block text-xs font-semibold text-[#374151]"
              >
                Tipe
              </label>
              <select
                id="col-type"
                value={colType}
                onChange={(e) =>
                  setColType(e.target.value as 'BOOK' | 'JOURNAL' | 'MAGAZINE')
                }
                className="h-10 w-full rounded-lg border border-[#D1D5DB] bg-white px-2.5 text-xs font-semibold text-[#111827]"
              >
                <option value="BOOK">Buku</option>
                <option value="JOURNAL">Jurnal</option>
                <option value="MAGAZINE">Majalah</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div>
              <label
                htmlFor="col-isbn"
                className="mb-1 block text-xs font-semibold text-[#374151]"
              >
                ISBN / ISSN
              </label>
              <Input
                id="col-isbn"
                value={colIsbn}
                onChange={(e) => setColIsbn(e.target.value)}
                required
              />
            </div>
            <div>
              <label
                htmlFor="col-barcode"
                className="mb-1 block text-xs font-semibold text-[#374151]"
              >
                Barcode Awal
              </label>
              <Input
                id="col-barcode"
                value={colBarcode}
                onChange={(e) => setColBarcode(e.target.value)}
                placeholder="FI-2026-001"
                required
              />
            </div>
            <div>
              <label
                htmlFor="col-rack"
                className="mb-1 block text-xs font-semibold text-[#374151]"
              >
                Lokasi Rak
              </label>
              <Input
                id="col-rack"
                value={colRack}
                onChange={(e) => setColRack(e.target.value)}
                required
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="col-synopsis"
              className="mb-1 block text-xs font-semibold text-[#374151]"
            >
              Sinopsis
            </label>
            <textarea
              id="col-synopsis"
              rows={2}
              value={colSynopsis}
              onChange={(e) => setColSynopsis(e.target.value)}
              className="w-full rounded-lg border border-[#D1D5DB] px-3 py-2 text-xs text-[#111827] focus:border-[#87000E] focus:outline-none"
              required
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-[#374151]">
            <input
              type="checkbox"
              checked={colIsRef}
              onChange={(e) => setColIsRef(e.target.checked)}
              className="h-4 w-4 rounded border-[#D1D5DB] text-[#87000E]"
            />
            <span>Koleksi Referensi (hanya baca di tempat, tidak dipinjamkan)</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCreateColOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={savingCol}>
              {savingCol ? 'Menyimpan...' : 'Simpan Koleksi'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Copy Modal */}
      <Modal
        open={Boolean(addCopyFor)}
        onClose={() => setAddCopyFor(null)}
        title="Tambah Eksemplar Fisik"
        description={
          addCopyFor
            ? `Daftarkan barcode eksemplar baru untuk "${addCopyFor.title}".`
            : ''
        }
      >
        <form onSubmit={handleAddCopy} className="space-y-3">
          {copyError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {copyError}
            </div>
          )}
          <div>
            <label
              htmlFor="copy-barcode"
              className="mb-1 block text-xs font-semibold text-[#374151]"
            >
              Barcode Eksemplar
            </label>
            <Input
              id="copy-barcode"
              value={copyBarcode}
              onChange={(e) => setCopyBarcode(e.target.value)}
              placeholder="Contoh: FI-330-001-C"
              required
            />
          </div>
          <div>
            <label
              htmlFor="copy-rack"
              className="mb-1 block text-xs font-semibold text-[#374151]"
            >
              Lokasi Rak
            </label>
            <Input
              id="copy-rack"
              value={copyRack}
              onChange={(e) => setCopyRack(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setAddCopyFor(null)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={savingCopy}>
              {savingCopy ? 'Menyimpan...' : 'Tambahkan Barcode'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
