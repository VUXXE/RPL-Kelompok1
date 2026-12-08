import { Outlet, createFileRoute, redirect } from '@tanstack/react-router'
import { PortalShell } from '#/components/layout/PortalShell'
import type { PortalNavItem } from '#/components/layout/PortalShell'
import { getAdminDashboardFn } from '#/server/admin-fns'
import { getCurrentUserFn } from '#/server/auth-fns'

const ADMIN_NAV_ITEMS: PortalNavItem[] = [
  { label: 'Beranda', to: '/admin', exact: true, icon: 'home' },
  { label: 'Anggota', to: '/admin/members', icon: 'members' },
  { label: 'Manajemen Buku', to: '/admin/buku', icon: 'books' },
  { label: 'Pinjaman', to: '/admin/pinjaman', icon: 'loans' },
  { label: 'Usulan & Moderasi', to: '/admin/usulan', icon: 'requests' },
  { label: 'Kunjungan', to: '/admin/kunjungan', icon: 'visitors' },
  { label: 'Ruang Diskusi', to: '/admin/ruang-diskusi', icon: 'rooms' },
  { label: 'Laporan', to: '/admin/laporan', icon: 'reports' },
]

export const Route = createFileRoute('/admin')({
  beforeLoad: async () => {
    const user = await getCurrentUserFn()
    if (!user) {
      throw redirect({ to: '/login' })
    }
    if (user.role !== 'LIBRARIAN') {
      throw redirect({ to: '/member' })
    }
    return { user }
  },
  loader: async ({ context }) => {
    const overview = await getAdminDashboardFn({ data: { rangeDays: 7 } })
    return { user: context.user, overview }
  },
  component: AdminLayout,
})

function AdminLayout() {
  const { user, overview } = Route.useLoaderData()
  const alertCount =
    overview.kpis.overdueLoansCount +
    overview.kpis.unpaidFinesCount +
    overview.kpis.maintenanceCopies

  const statusText =
    alertCount > 0
      ? `Meja Sirkulasi · ${alertCount} Perlu Tindakan`
      : 'Meja Sirkulasi Aktif · Sinkron'

  return (
    <PortalShell
      user={user}
      portalLabel="Portal Pustakawan"
      navItems={ADMIN_NAV_ITEMS}
      searchPlaceholder="Cari judul, anggota, barcode eksemplar..."
      statusText={statusText}
      statusTone={alertCount > 0 ? 'warning' : 'success'}
      profileTo="/admin/members"
    >
      <Outlet />
    </PortalShell>
  )
}
