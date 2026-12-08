import * as React from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { BookMarked, MapPin, Search, Star } from 'lucide-react'
import { z } from 'zod'
import { FreedomBrand } from '#/components/brand/FreedomLogo'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Modal } from '#/components/ui/modal'
import { SegmentedTabs } from '#/components/ui/segmented-tabs'
import { EmptyState, LoadingState } from '#/components/ui/state-feedback'
import type { CollectionType } from '#/db/index'
import { cn } from '#/lib/utils'
import { getCurrentUserFn } from '#/server/auth-fns'
import {
  getCollectionDetailFn,
  listCatalogFn,
} from '#/server/catalog-fns'

const opacSearchSchema = z.object({
  q: z.string().optional().catch(undefined),
  type: z.enum(['ALL', 'BOOK', 'JOURNAL', 'MAGAZINE']).optional().catch(undefined),
  avail: z.enum(['ALL', 'AVAILABLE']).optional().catch(undefined),
  selected: z.string().optional().catch(undefined),
})

export const Route = createFileRoute('/opac')({
  validateSearch: (search) => opacSearchSchema.parse(search),
  loaderDeps: ({ search }) => ({
    q: search.q ?? '',
    type: search.type ?? 'ALL',
    onlyAvailable: search.avail === 'AVAILABLE',
    selected: search.selected,
  }),
  loader: async ({ deps }) => {
    const [catalog, user] = await Promise.all([
      listCatalogFn({
        data: {
          query: deps.q,
          type: deps.type,
          onlyAvailable: deps.onlyAvailable,
        },
      }),
      getCurrentUserFn(),
    ])
    const activeId =
      deps.selected && catalog.items.some((i) => i.id === deps.selected)
        ? deps.selected
        : catalog.items[0]?.id ?? null

    const detail = activeId
      ? await getCollectionDetailFn({ data: { collectionId: activeId } })
      : null

    return { catalog, detail, user, activeId }
  },
  component: OpacPage,
})

function toneToVariant(tone: 'success' | 'warning' | 'info' | 'danger') {
  if (tone === 'success') return 'success'
  if (tone === 'warning') return 'warning'
  if (tone === 'info') return 'info'
  return 'danger'
}

function OpacPage() {
  const { catalog, detail, user, activeId } = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })

  const [queryText, setQueryText] = React.useState(search.q ?? '')
  const [approvedOpen, setApprovedOpen] = React.useState(false)
  const [loadingDetail, setLoadingDetail] = React.useState(false)

  React.useEffect(() => {
    setQueryText(search.q ?? '')
  }, [search.q])

  React.useEffect(() => {
    setLoadingDetail(false)
  }, [detail?.collection.id])

  const activeType = search.type ?? 'ALL'
  const activeAvail = search.avail ?? 'ALL'

  function updateSearch(patch: Partial<z.infer<typeof opacSearchSchema>>) {
    navigate({
      search: (prev) => ({
        ...prev,
        ...patch,
      }),
    })
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault()
    updateSearch({ q: queryText.trim() || undefined })
  }

  return (
    <div className="min-h-screen bg-[#F9FAFB] text-[#111827]">
      {/* Header */}
      <header className="border-b border-[#E5E7EB] bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <FreedomBrand subtitle="Katalog OPAC Publik · Freedom Institute" />

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setApprovedOpen(true)}
              className="rounded-lg px-3 py-2 text-xs font-semibold text-[#374151] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827] cursor-pointer"
            >
              Usulan Disetujui ({catalog.approvedRequestsCount})
            </button>

            {user ? (
              <Link
                to={user.role === 'LIBRARIAN' ? '/admin' : '/member'}
                className="inline-flex h-10 items-center rounded-lg bg-[#87000E] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#6B1822]"
              >
                {user.role === 'LIBRARIAN' ? 'Dasbor Admin' : 'Portal Anggota'}
              </Link>
            ) : (
              <Link
                to="/login"
                className="inline-flex h-10 items-center rounded-lg bg-[#87000E] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#6B1822]"
              >
                Masuk / Daftar
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-5 py-6 sm:px-8">
        {/* Search & Filter Container */}
        <section className="rounded-xl border border-[#E5E7EB] bg-white p-4 sm:p-5">
          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
              <Input
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Cari judul buku, nama penulis, subjek DDC, atau ISBN..."
                className="border-[1.5px] border-[#87000E] pl-10"
                aria-label="Cari katalog OPAC"
              />
            </div>
            <Button type="submit" className="sm:w-36">
              Cari Katalog
            </Button>
          </form>

          <div className="mt-4 flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <SegmentedTabs<'ALL' | CollectionType>
              ariaLabel="Filter jenis koleksi"
              value={activeType}
              onChange={(val) =>
                updateSearch({ type: val === 'ALL' ? undefined : val })
              }
              options={[
                { value: 'ALL', label: 'Semua', count: catalog.counts.all },
                { value: 'BOOK', label: 'Buku', count: catalog.counts.BOOK },
                {
                  value: 'JOURNAL',
                  label: 'Jurnal Internasional',
                  count: catalog.counts.JOURNAL,
                },
                {
                  value: 'MAGAZINE',
                  label: 'Majalah',
                  count: catalog.counts.MAGAZINE,
                },
              ]}
            />

            <SegmentedTabs<'ALL' | 'AVAILABLE'>
              ariaLabel="Filter ketersediaan stok"
              value={activeAvail}
              onChange={(val) =>
                updateSearch({ avail: val === 'ALL' ? undefined : val })
              }
              options={[
                { value: 'ALL', label: 'Semua Status' },
                {
                  value: 'AVAILABLE',
                  label: 'Tersedia di Rak',
                  count: catalog.counts.available,
                },
              ]}
            />
          </div>
        </section>

        {/* Split-Pane Catalog & Details */}
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          {/* Catalog List */}
          <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 lg:col-span-7">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h1 className="text-sm font-bold text-[#111827]">
                Hasil Katalog Real-Time ({catalog.items.length} Koleksi)
              </h1>
              {search.q || search.type || search.avail ? (
                <button
                  type="button"
                  onClick={() => {
                    setQueryText('')
                    navigate({ search: {} })
                  }}
                  className="text-xs font-semibold text-[#87000E] hover:underline cursor-pointer"
                >
                  Reset Filter
                </button>
              ) : null}
            </div>

            {catalog.items.length === 0 ? (
              <EmptyState
                title="Koleksi tidak ditemukan"
                description="Tidak ada judul, pengarang, kode DDC, atau ISBN yang sesuai dengan filter pencarian saat ini."
                actionLabel="Tampilkan Semua Koleksi"
                onAction={() => {
                  setQueryText('')
                  navigate({ search: {} })
                }}
                icon={<BookMarked className="h-5 w-5" />}
              />
            ) : (
              <div className="space-y-3">
                {catalog.items.map((item) => {
                  const isSelected = item.id === activeId
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        if (item.id !== activeId) {
                          setLoadingDetail(true)
                          updateSearch({ selected: item.id })
                        }
                      }}
                      className={cn(
                        'flex w-full flex-col justify-between gap-3 rounded-xl border p-4 text-left transition-colors sm:flex-row sm:items-center cursor-pointer',
                        isSelected
                          ? 'border-[#87000E] bg-[#FDF2F3]'
                          : 'border-[#E5E7EB] bg-white hover:bg-[#F9FAFB]',
                      )}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#111827]">
                          {item.title}
                        </p>
                        <p className="mt-1 text-xs text-[#6B7280]">
                          {item.author} · DDC {item.ddcCode} · {item.primaryRack} · Tahun{' '}
                          {item.publishYear}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        {item.avgRating !== null ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#111827]">
                            <Star className="h-3.5 w-3.5 fill-[#111827] text-[#111827]" />
                            {item.avgRating.toFixed(1)} ({item.reviewCount})
                          </span>
                        ) : (
                          <span className="text-xs text-[#6B7280]">
                            Belum ada ulasan
                          </span>
                        )}
                        <Badge variant={toneToVariant(item.availabilityTone)}>
                          {item.availabilityLabel}
                        </Badge>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Bibliographic Detail Panel */}
          <aside className="rounded-xl border border-[#E5E7EB] bg-white p-5 lg:col-span-5">
            {loadingDetail ? (
              <LoadingState label="Memuat rincian bibliografi..." />
            ) : !detail ? (
              <EmptyState
                title="Pilih koleksi di sebelah kiri"
                description="Klik salah satu buku, jurnal, atau majalah untuk melihat rincian DDC, barcode eksemplar, dan ulasan pembaca."
              />
            ) : (
              <div className="space-y-5">
                <div>
                  <h2 className="text-sm font-bold text-[#111827]">
                    Rincian Bibliografi & Lokasi Rak
                  </h2>

                  <div className="mt-3 rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="text-base font-bold text-[#111827]">
                        {detail.collection.title}
                      </h3>
                      <Badge
                        variant={toneToVariant(
                          detail.collection.availabilityTone,
                        )}
                      >
                        {detail.collection.availabilityLabel}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-[#6B7280]">
                      {detail.collection.author} · {detail.collection.publisher}{' '}
                      ({detail.collection.publishYear}) · ISBN{' '}
                      {detail.collection.isbn}
                    </p>
                    <p className="mt-2.5 text-xs font-semibold text-[#87000E]">
                      No. Panggil DDC: {detail.collection.ddcCode} · Lokasi:{' '}
                      {detail.collection.primaryRack} ·{' '}
                      {detail.collection.availableCopies} Eksemplar Tersedia
                    </p>
                    <p className="mt-3 text-xs leading-relaxed text-[#374151]">
                      {detail.collection.synopsis}
                    </p>
                  </div>
                </div>

                {/* Physical Copies */}
                <div>
                  <h3 className="text-xs font-bold text-[#111827]">
                    Status Eksemplar Fisik ({detail.copies.length})
                  </h3>
                  <div className="mt-2 space-y-1.5">
                    {detail.copies.map((copy) => (
                      <div
                        key={copy.id}
                        className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2 text-xs"
                      >
                        <span className="inline-flex items-center gap-2 font-mono font-medium text-[#111827]">
                          <MapPin className="h-3.5 w-3.5 text-[#6B7280]" />
                          {copy.barcode} · {copy.rackLocation}
                        </span>
                        <span className="font-semibold text-[#374151]">
                          {copy.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Reviews */}
                <div>
                  <h3 className="text-sm font-bold text-[#111827]">
                    Ulasan Terverifikasi (
                    {detail.collection.avgRating !== null
                      ? `★ ${detail.collection.avgRating.toFixed(1)}`
                      : 'Belum ada'}
                    )
                  </h3>
                  {detail.reviews.length === 0 ? (
                    <p className="mt-2 text-xs text-[#6B7280]">
                      Belum ada ulasan pembaca untuk koleksi ini.
                    </p>
                  ) : (
                    <div className="mt-2.5 space-y-2.5">
                      {detail.reviews.map((rev) => (
                        <div
                          key={rev.id}
                          className="rounded-lg border border-[#E5E7EB] bg-white p-3"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-[#111827]">
                              {'★'.repeat(rev.rating)} · {rev.memberName}
                            </span>
                            <span className="text-[#6B7280]">
                              {rev.institution}
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs leading-relaxed text-[#374151]">
                            {rev.reviewText}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Related DDC Collections */}
                <div>
                  <h3 className="text-sm font-bold text-[#111827]">
                    Koleksi Terkait (DDC{' '}
                    {detail.collection.ddcCode.slice(0, 3)})
                  </h3>
                  {detail.related.length === 0 ? (
                    <p className="mt-1.5 text-xs text-[#6B7280]">
                      Tidak ada koleksi serumpun lainnya saat ini.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-1.5">
                      {detail.related.map((rel) => (
                        <li key={rel.id}>
                          <button
                            type="button"
                            onClick={() => {
                              if (catalog.items.some((i) => i.id === rel.id)) {
                                updateSearch({ selected: rel.id })
                              } else {
                                setQueryText('')
                                navigate({ search: { selected: rel.id } })
                              }
                            }}
                            className="text-left text-xs font-medium text-[#374151] hover:text-[#87000E] hover:underline cursor-pointer"
                          >
                            • {rel.title} ({rel.author} · {rel.primaryRack})
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Public Approved Book Requests (FR-25) */}
                <div className="border-t border-[#E5E7EB] pt-4">
                  <h3 className="text-sm font-bold text-[#111827]">
                    Usulan Buku Disetujui (Transparansi FR-25)
                  </h3>
                  <ul className="mt-2 space-y-1">
                    {detail.approvedRequests.map((req) => (
                      <li key={req.id} className="text-xs text-[#6B7280]">
                        • <strong className="text-[#111827]">{req.title}</strong>{' '}
                        ({req.author}) · Status:{' '}
                        {req.status === 'COMPLETED'
                          ? 'Selesai / Katalogisasi'
                          : 'Pengadaan'}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </aside>
        </section>
      </main>

      {/* Approved Requests Modal (FR-25) */}
      <Modal
        open={approvedOpen}
        onClose={() => setApprovedOpen(false)}
        title="Daftar Usulan Pengadaan Disetujui"
        description="Transparansi usulan koleksi baru dari anggota Perpustakaan Freedom Institute."
      >
        {catalog.approvedRequests.length > 0 ? (
          <div className="space-y-2.5">
            {catalog.approvedRequests.map((req) => (
              <div
                key={req.id}
                className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-4 py-3 text-xs"
              >
                <div>
                  <p className="font-bold text-[#111827]">{req.title}</p>
                  <p className="mt-0.5 text-[#6B7280]">{req.author}</p>
                </div>
                <Badge
                  variant={req.status === 'COMPLETED' ? 'success' : 'brand'}
                >
                  {req.status === 'COMPLETED' ? 'Tersedia Segera' : 'Pengadaan'}
                </Badge>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="Belum ada usulan yang disetujui"
            description="Usulan buku yang disetujui pustakawan akan tampil di sini."
          />
        )}
      </Modal>
    </div>
  )
}
