import { Outlet, createFileRoute, redirect } from '@tanstack/react-router'
import { PortalShell  } from '#/components/layout/PortalShell'
import type {PortalNavItem} from '#/components/layout/PortalShell';
import { getCurrentUserFn } from '#/server/auth-fns'
import { getMemberDashboardFn } from '#/server/member-fns'

const MEMBER_NAV_ITEMS: PortalNavItem[] = [
  { label: 'Beranda', to: '/member', exact: true, icon: 'home' },
  { label: 'Katalog OPAC', to: '/opac', icon: 'opac' },
  { label: 'Pinjaman Saya', to: '/member/pinjaman', icon: 'loans' },
  { label: 'Usulan Buku', to: '/member/usulan', icon: 'requests' },
  { label: 'Ruang Diskusi', to: '/member/ruang-diskusi', icon: 'rooms' },
  { label: 'Profil & Akun', to: '/member/profil', icon: 'profile' },
]

export const Route = createFileRoute('/member')({
  beforeLoad: async () => {
    const user = await getCurrentUserFn()
    if (!user) {
      throw redirect({ to: '/login' })
    }
    return { user }
  },
  loader: async ({ context }) => {
    const dashboard = await getMemberDashboardFn()
    return { user: context.user, dashboard }
  },
  component: MemberLayout,
})

function MemberLayout() {
  const { user, dashboard } = Route.useLoaderData()

  const statusText = dashboard.hasBlockingOverdueOrFine
    ? `Ada Denda · Rp ${dashboard.unpaidFineTotal.toLocaleString('id-ID')}`
    : 'Anggota Aktif · Bebas Denda'

  return (
    <PortalShell
      user={user}
      portalLabel="Portal Pemustaka"
      navItems={MEMBER_NAV_ITEMS}
      searchPlaceholder="Cari judul koleksi, penulis, subjek DDC, ISBN..."
      statusText={statusText}
      statusTone={dashboard.hasBlockingOverdueOrFine ? 'danger' : 'success'}
      profileTo="/member/profil"
    >
      <Outlet />
    </PortalShell>
  )
}
