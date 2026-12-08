import * as React from 'react'
import { createFileRoute, Link, useRouter } from '@tanstack/react-router'
import {
  CheckCircle2,
  CreditCard,
  Download,
  Mail,
  Phone,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { Modal } from '#/components/ui/modal'
import { SegmentedTabs } from '#/components/ui/segmented-tabs'
import { EmptyState } from '#/components/ui/state-feedback'
import { escapeCsvCell, triggerCsvDownload } from '#/lib/csv'
import { cn } from '#/lib/utils'
import {
  createAdminMemberFn,
  listAdminMembersFn,
  setMemberStatusFn,
} from '#/server/admin-fns'

export const Route = createFileRoute('/admin/members')({
  loader: async () => {
    const members = await listAdminMembersFn()
    return { members }
  },
  component: AdminMembersPage,
})

function AdminMembersPage() {
  const { members } = Route.useLoaderData()
  const router = useRouter()

  const [filterTab, setFilterTab] = React.useState<
    'ALL' | 'ACTIVE' | 'SUSPENDED'
  >('ALL')
  const [searchText, setSearchText] = React.useState('')
  const [selectedIds, setSelectedIds] = React.useState<string[]>([])
  const [activeMemberId, setActiveMemberId] = React.useState<string | null>(
    members[0]?.id ?? null,
  )

  const [createOpen, setCreateOpen] = React.useState(false)
  const [formNikNpm, setFormNikNpm] = React.useState('')
  const [formName, setFormName] = React.useState('')
  const [formEmail, setFormEmail] = React.useState('')
  const [formPhone, setFormPhone] = React.useState('')
  const [formInstitution, setFormInstitution] = React.useState('')
  const [formPassword, setFormPassword] = React.useState('')
  const [formError, setFormError] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)
  const [bulkBusy, setBulkBusy] = React.useState(false)
  const [feedback, setFeedback] = React.useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  const filtered = React.useMemo(() => {
    const q = searchText.trim().toLowerCase()
    return members.filter((m) => {
      if (filterTab !== 'ALL' && m.status !== filterTab) return false
      if (!q) return true
      return (
        m.fullName.toLowerCase().includes(q) ||
        m.nikNpm.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.institution.toLowerCase().includes(q)
      )
    })
  }, [members, filterTab, searchText])

  const visibleSelectedIds = React.useMemo(() => {
    const visibleSet = new Set(filtered.map((m) => m.id))
    return selectedIds.filter((id) => visibleSet.has(id))
  }, [filtered, selectedIds])

  const activeMember =
    members.find((m) => m.id === activeMemberId) ?? filtered.at(0) ?? null

  const activeCount = members.filter((m) => m.status === 'ACTIVE').length
  const suspendedCount = members.filter((m) => m.status === 'SUSPENDED').length

  function toggleRow(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  function toggleAllVisible() {
    const visibleIds = filtered.map((m) => m.id)
    const allSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id))
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)))
    } else {
      setSelectedIds(Array.from(new Set([...selectedIds, ...visibleIds])))
    }
  }

  async function handleBulkStatus(
    ids: string[],
    status: 'ACTIVE' | 'SUSPENDED',
  ) {
    if (ids.length === 0 || bulkBusy) return
    setBulkBusy(true)
    setFeedback(null)
    try {
      const res = await setMemberStatusFn({ data: { memberIds: ids, status } })
      if (!res.ok) {
        setFeedback({ type: 'error', text: res.error })
        return
      }
      setFeedback({
        type: 'success',
        text: `${res.updatedCount} anggota berhasil diubah statusnya menjadi ${status === 'ACTIVE' ? 'Aktif' : 'Ditangguhkan'}.`,
      })
      setSelectedIds([])
      await router.invalidate()
    } finally {
      setBulkBusy(false)
    }
  }

  function exportMembersCsv(targetIds: string[]) {
    const rows =
      targetIds.length > 0
        ? filtered.filter((m) => targetIds.includes(m.id))
        : filtered
    const header = [
      'NIK/NPM',
      'Nama Lengkap',
      'Email',
      'No HP',
      'Instansi',
      'Status',
      'Pinjaman Aktif',
      'Denda Belum Lunas (IDR)',
    ]
    const csv = [
      header.map(escapeCsvCell).join(','),
      ...rows.map((r) =>
        [
          r.nikNpm,
          r.fullName,
          r.email,
          r.phoneNumber,
          r.institution,
          r.status,
          r.activeLoansCount,
          r.unpaidFineTotal,
        ]
          .map(escapeCsvCell)
          .join(','),
      ),
    ].join('\n')

    triggerCsvDownload('direktori-anggota-freedom.csv', csv)
  }

  async function handleCreateMember(e: React.FormEvent) {
    e.preventDefault()
    setFormError(null)
    setSaving(true)
    try {
      const res = await createAdminMemberFn({
        data: {
          nikNpm: formNikNpm,
          fullName: formName,
          email: formEmail,
          phoneNumber: formPhone,
          institution: formInstitution,
          password: formPassword,
        },
      })
      if (!res.ok) {
        setFormError(res.error)
        return
      }
      setCreateOpen(false)
      setFormNikNpm('')
      setFormName('')
      setFormEmail('')
      setFormPhone('')
      setFormInstitution('')
      setFormPassword('')
      setFeedback({
        type: 'success',
        text: `Anggota ${formName} (${formNikNpm}) berhasil didaftarkan.`,
      })
      setActiveMemberId(res.id)
      await router.invalidate()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-[#111827]">
            Manajemen Anggota
          </h1>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Direktori pemustaka terdaftar, verifikasi status keanggotaan, dan kuota pinjaman
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <SegmentedTabs<'ALL' | 'ACTIVE' | 'SUSPENDED'>
            ariaLabel="Filter status anggota"
            value={filterTab}
            onChange={setFilterTab}
            options={[
              { value: 'ALL', label: 'Semua', count: members.length },
              { value: 'ACTIVE', label: 'Aktif', count: activeCount },
              {
                value: 'SUSPENDED',
                label: 'Ditangguhkan',
                count: suspendedCount,
              },
            ]}
          />

          <Button
            size="sm"
            onClick={() => {
              setFormError(null)
              setCreateOpen(true)
            }}
          >
            <UserPlus className="h-4 w-4" />
            <span>Tambah Anggota</span>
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
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Tutup notifikasi"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Search & Stats Strip */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <div className="relative md:col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
          <Input
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Cari nama anggota, NIK/NPM, email, atau instansi..."
            className="pl-10"
          />
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
            <UserCheck className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[11px] text-[#6B7280]">Anggota Aktif</p>
            <p className="font-mono text-sm font-extrabold text-[#111827]">
              {activeCount} Pemustaka
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
            <Users className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[11px] text-[#6B7280]">Peminjam Aktif</p>
            <p className="font-mono text-sm font-extrabold text-[#111827]">
              {members.filter((m) => m.activeLoansCount > 0).length} Orang
            </p>
          </div>
        </div>
      </div>

      {/* Main Split View: Table + Drawer */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 lg:col-span-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#111827]">
              Direktori Anggota ({filtered.length})
            </h2>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => exportMembersCsv(visibleSelectedIds)}
            >
              <Download className="h-3.5 w-3.5" />
              <span>Ekspor CSV</span>
            </Button>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title="Tidak ada anggota ditemukan"
              description="Ubah kata kunci pencarian atau filter status di atas."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E5E7EB] text-[#6B7280]">
                    <th className="py-2.5 pr-3">
                      <input
                        type="checkbox"
                        aria-label="Pilih semua anggota"
                        checked={
                          filtered.length > 0 &&
                          filtered.every((m) => selectedIds.includes(m.id))
                        }
                        onChange={toggleAllVisible}
                        className="h-4 w-4 rounded border-[#D1D5DB] text-[#87000E]"
                      />
                    </th>
                    <th className="py-2.5 pr-3 font-semibold">ID Anggota</th>
                    <th className="py-2.5 pr-3 font-semibold">Nama & Instansi</th>
                    <th className="py-2.5 pr-3 font-semibold">Pinjaman</th>
                    <th className="py-2.5 pr-3 font-semibold">Denda</th>
                    <th className="py-2.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F6]">
                  {filtered.map((m) => {
                    const isFocused = activeMember?.id === m.id
                    return (
                      <tr
                        key={m.id}
                        onClick={() => setActiveMemberId(m.id)}
                        className={cn(
                          'cursor-pointer transition',
                          isFocused ? 'bg-[#FFF5F5]' : 'hover:bg-[#FAFAFB]',
                        )}
                      >
                        <td
                          className="py-3 pr-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            aria-label={`Pilih ${m.fullName}`}
                            checked={selectedIds.includes(m.id)}
                            onChange={() => toggleRow(m.id)}
                            className="h-4 w-4 rounded border-[#D1D5DB] text-[#87000E]"
                          />
                        </td>
                        <td className="py-3 pr-3 font-mono font-bold text-[#111827]">
                          {m.nikNpm}
                        </td>
                        <td className="py-3 pr-3">
                          <p className="font-semibold text-[#111827]">
                            {m.fullName}
                          </p>
                          <p className="text-[11px] text-[#6B7280]">
                            {m.institution}
                          </p>
                        </td>
                        <td className="py-3 pr-3 font-mono text-[#374151]">
                          {m.activeLoansCount}/{m.maxLoanQuota}
                        </td>
                        <td className="py-3 pr-3 font-mono">
                          {m.unpaidFineTotal > 0 ? (
                            <span className="font-bold text-[#D63B2F]">
                              Rp {m.unpaidFineTotal.toLocaleString('id-ID')}
                            </span>
                          ) : (
                            <span className="text-[#6B7280]">Rp 0</span>
                          )}
                        </td>
                        <td className="py-3">
                          <Badge
                            variant={
                              m.status === 'ACTIVE' ? 'success' : 'danger'
                            }
                          >
                            {m.status === 'ACTIVE' ? 'Aktif' : 'Ditangguhkan'}
                          </Badge>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Bulk Selection Toolbar */}
          {visibleSelectedIds.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#101018] px-4 py-2.5 text-xs text-white">
              <span className="font-semibold">
                {visibleSelectedIds.length} anggota dipilih
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={bulkBusy}
                  onClick={() => {
                    void handleBulkStatus(visibleSelectedIds, 'ACTIVE')
                  }}
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                  <span>Verifikasi / Aktifkan</span>
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={bulkBusy}
                  onClick={() => {
                    void handleBulkStatus(visibleSelectedIds, 'SUSPENDED')
                  }}
                >
                  <ShieldAlert className="h-3.5 w-3.5 text-[#D63B2F]" />
                  <span>Tangguhkan</span>
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={bulkBusy}
                  onClick={() => exportMembersCsv(visibleSelectedIds)}
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Ekspor CSV</span>
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Right Detail Drawer */}
        <div className="rounded-xl border border-[#E5E7EB] bg-white p-5 lg:col-span-4">
          <div className="mb-3 flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-[#87000E]" />
            <h2 className="text-sm font-bold text-[#111827]">Detail Anggota</h2>
          </div>

          {!activeMember ? (
            <EmptyState
              title="Pilih anggota"
              description="Klik salah satu baris di direktori untuk meninjau profil dan riwayat peminjaman."
            />
          ) : (
            <div className="space-y-4">
              {/* Mini Digital Card */}
              <div className="rounded-xl bg-[#101018] p-4 text-white">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-semibold tracking-wider text-white/60 uppercase">
                      Kartu Anggota Digital
                    </p>
                    <p className="mt-1 text-sm font-bold">
                      {activeMember.fullName}
                    </p>
                    <p className="font-mono text-xs text-white/80">
                      {activeMember.nikNpm}
                    </p>
                  </div>
                  <Badge
                    variant={
                      activeMember.status === 'ACTIVE' ? 'success' : 'danger'
                    }
                  >
                    {activeMember.status === 'ACTIVE' ? 'Aktif' : 'Suspended'}
                  </Badge>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-[11px] text-white/75">
                  <span>{activeMember.institution}</span>
                  <span className="font-mono">
                    Kuota: {activeMember.activeLoansCount}/
                    {activeMember.maxLoanQuota}
                  </span>
                </div>
              </div>

              <div className="space-y-2.5 rounded-xl border border-[#E5E7EB] bg-[#FAFAFB] p-3.5 text-xs">
                <div className="flex items-center gap-2 text-[#374151]">
                  <Mail className="h-3.5 w-3.5 text-[#6B7280]" />
                  <span className="truncate">{activeMember.email}</span>
                </div>
                <div className="flex items-center gap-2 text-[#374151]">
                  <Phone className="h-3.5 w-3.5 text-[#6B7280]" />
                  <span className="font-mono">{activeMember.phoneNumber}</span>
                </div>
                <div className="flex items-center gap-2 text-[#374151]">
                  <Wallet className="h-3.5 w-3.5 text-[#6B7280]" />
                  <span>
                    Denda Tertunggak:{' '}
                    <strong className="font-mono text-[#111827]">
                      Rp {activeMember.unpaidFineTotal.toLocaleString('id-ID')}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <Link
                  to="/admin/pinjaman"
                  search={{ member: activeMember.nikNpm }}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#87000E] px-4 text-xs font-bold text-white transition hover:bg-[#6E000B]"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Proses Peminjaman</span>
                </Link>

                {activeMember.status === 'ACTIVE' ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      void handleBulkStatus([activeMember.id], 'SUSPENDED')
                    }}
                  >
                    <ShieldAlert className="h-3.5 w-3.5 text-[#D63B2F]" />
                    <span>Tangguhkan Keanggotaan</span>
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      void handleBulkStatus([activeMember.id], 'ACTIVE')
                    }}
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                    <span>Aktifkan Kembali</span>
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Create Member Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Tambah Anggota Baru"
        description="Registrasi pemustaka langsung dari meja layanan Pustakawan."
      >
        <form onSubmit={handleCreateMember} className="space-y-3">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="add-member-nik"
                className="mb-1 block text-xs font-semibold text-[#374151]"
              >
                NIK / NPM / ID Anggota
              </label>
              <Input
                id="add-member-nik"
                value={formNikNpm}
                onChange={(e) => setFormNikNpm(e.target.value)}
                placeholder="Contoh: MEM-2026"
                required
              />
            </div>
            <div>
              <label
                htmlFor="add-member-phone"
                className="mb-1 block text-xs font-semibold text-[#374151]"
              >
                Nomor Kontak
              </label>
              <Input
                id="add-member-phone"
                value={formPhone}
                onChange={(e) => setFormPhone(e.target.value)}
                placeholder="081234567890"
                required
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="add-member-name"
              className="mb-1 block text-xs font-semibold text-[#374151]"
            >
              Nama Lengkap
            </label>
            <Input
              id="add-member-name"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="Nama lengkap sesuai kartu identitas"
              required
            />
          </div>

          <div>
            <label
              htmlFor="add-member-email"
              className="mb-1 block text-xs font-semibold text-[#374151]"
            >
              Alamat Email
            </label>
            <Input
              id="add-member-email"
              type="email"
              value={formEmail}
              onChange={(e) => setFormEmail(e.target.value)}
              placeholder="pemustaka@kampus.ac.id"
              required
            />
          </div>

          <div>
            <label
              htmlFor="add-member-institution"
              className="mb-1 block text-xs font-semibold text-[#374151]"
            >
              Instansi / Universitas
            </label>
            <Input
              id="add-member-institution"
              value={formInstitution}
              onChange={(e) => setFormInstitution(e.target.value)}
              placeholder="Contoh: Universitas Indonesia"
              required
            />
          </div>

          <div>
            <label
              htmlFor="add-member-password"
              className="mb-1 block text-xs font-semibold text-[#374151]"
            >
              Kata Sandi Awal
            </label>
            <Input
              id="add-member-password"
              type="password"
              minLength={8}
              value={formPassword}
              onChange={(e) => setFormPassword(e.target.value)}
              placeholder="Minimal 8 karakter"
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCreateOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={saving}>
              <Plus className="h-4 w-4" />
              <span>{saving ? 'Menyimpan...' : 'Daftarkan Anggota'}</span>
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
