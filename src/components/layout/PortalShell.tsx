import * as React from 'react'
import { Link, useLocation, useNavigate } from '@tanstack/react-router'
import {
  BarChart3,
  BookCopy,
  BookOpen,
  ClipboardCheck,
  DoorOpen,
  FilePlus2,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  ScanBarcode,
  Search,
  UserCog,
  Users,
  X,
} from 'lucide-react'
import { FreedomBrand } from '#/components/brand/FreedomLogo'
import { Input } from '#/components/ui/input'
import { Modal } from '#/components/ui/modal'
import { cn } from '#/lib/utils'
import type { PublicUser } from '#/server/auth'
import { logoutFn } from '#/server/auth-fns'
import type { CatalogItemSummary } from '#/server/catalog'
import { listCatalogFn } from '#/server/catalog-fns'

export type PortalNavIcon =
  | 'home'
  | 'opac'
  | 'loans'
  | 'requests'
  | 'rooms'
  | 'members'
  | 'books'
  | 'visitors'
  | 'reports'
  | 'opname'
  | 'profile'

export interface PortalNavItem {
  label: string
  to: string
  exact?: boolean
  icon?: PortalNavIcon
}

function renderNavIcon(icon: PortalNavIcon | undefined, isActive: boolean) {
  const cls = cn(
    'h-4 w-4 shrink-0',
    isActive ? 'text-white' : 'text-[#6B7280]',
  )
  switch (icon) {
    case 'home':
      return <LayoutDashboard className={cls} />
    case 'opac':
      return <BookOpen className={cls} />
    case 'loans':
      return <BookCopy className={cls} />
    case 'requests':
      return <FilePlus2 className={cls} />
    case 'rooms':
      return <DoorOpen className={cls} />
    case 'members':
      return <Users className={cls} />
    case 'books':
      return <Library className={cls} />
    case 'visitors':
      return <ClipboardCheck className={cls} />
    case 'reports':
      return <BarChart3 className={cls} />
    case 'opname':
      return <ScanBarcode className={cls} />
    case 'profile':
      return <UserCog className={cls} />
    default:
      return (
        <span
          className={cn(
            'h-1.5 w-1.5 rounded-full',
            isActive ? 'bg-white' : 'bg-[#6B7280]',
          )}
        />
      )
  }
}

interface PortalShellProps {
  user: PublicUser
  portalLabel: string
  navItems: PortalNavItem[]
  searchPlaceholder: string
  statusText: string
  statusTone?: 'success' | 'warning' | 'danger'
  profileTo?: string
  children: React.ReactNode
}

export function PortalShell({
  user,
  portalLabel,
  navItems,
  searchPlaceholder,
  statusText,
  statusTone = 'success',
  profileTo,
  children,
}: PortalShellProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false)
  const [searchOpen, setSearchOpen] = React.useState(false)
  const [searchQuery, setSearchQuery] = React.useState('')
  const [results, setResults] = React.useState<CatalogItemSummary[]>([])
  const [searching, setSearching] = React.useState(false)

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen(true)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  React.useEffect(() => {
    if (!searchOpen) return
    let active = true
    setSearching(true)
    const timer = setTimeout(() => {
      void listCatalogFn({ data: { query: searchQuery } })
        .then((res) => {
          if (active) setResults(res.items.slice(0, 6))
        })
        .finally(() => {
          if (active) setSearching(false)
        })
    }, 120)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [searchOpen, searchQuery])

  async function handleLogout() {
    await logoutFn()
    await navigate({ to: '/login' })
  }

  const initial = user.fullName.trim().charAt(0).toUpperCase() || 'A'
  const dotColor =
    statusTone === 'success'
      ? 'bg-[#16A34A]'
      : statusTone === 'warning'
        ? 'bg-[#D97706]'
        : 'bg-[#DC2626]'

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white px-4 py-5">
      <div>
        <div className="px-2 pb-6">
          <FreedomBrand subtitle={portalLabel} compact />
        </div>

        <nav aria-label="Navigasi portal" className="space-y-1">
          {navItems.map((item) => {
            const isActive = item.exact
              ? location.pathname === item.to
              : location.pathname === item.to ||
                location.pathname.startsWith(`${item.to}/`)
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-[#87000E] font-semibold text-white'
                    : 'text-[#374151] hover:bg-[#F3F4F6] hover:text-[#111827]',
                )}
              >
                {renderNavIcon(item.icon, isActive)}
                <span>{item.label}</span>
              </Link>
            )
          })}
        </nav>
      </div>

      <div className="border-t border-[#E5E7EB] pt-4">
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium text-[#374151] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827] cursor-pointer"
        >
          <LogOut className="h-4 w-4 text-[#6B7280]" />
          <span>Keluar</span>
        </button>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-[#F9FAFB] text-[#111827]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-[#E5E7EB] bg-white lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen ? (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-[#0E0506]/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-64 border-r border-[#E5E7EB] bg-white">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Tutup menu"
              className="absolute top-4 right-3 rounded-lg p-1.5 text-[#6B7280] hover:bg-[#F3F4F6]"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </div>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#E5E7EB] bg-white px-4 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E5E7EB] text-[#374151] hover:bg-[#F3F4F6] lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex h-10 w-full max-w-md items-center justify-between gap-2 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 text-left text-xs text-[#6B7280] transition-colors hover:border-[#D1D5DB] hover:bg-white cursor-pointer"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="h-4 w-4 shrink-0 text-[#6B7280]" />
                <span className="truncate">{searchPlaceholder}</span>
              </span>
              <kbd className="hidden rounded border border-[#E5E7EB] bg-white px-1.5 py-0.5 text-[11px] font-semibold text-[#6B7280] sm:inline">
                ⌘K
              </kbd>
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden items-center gap-2 rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-1.5 text-xs font-medium text-[#374151] md:inline-flex">
              <span className={cn('h-2 w-2 rounded-full', dotColor)} />
              <span>{statusText}</span>
            </span>

            {profileTo ? (
              <Link
                to={profileTo}
                className="flex items-center gap-2.5 rounded-lg px-2 py-1 transition-colors hover:bg-[#F3F4F6]"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#87000E] text-xs font-bold text-white">
                  {initial}
                </span>
                <span className="hidden text-xs font-bold text-[#111827] sm:inline">
                  {user.fullName}
                </span>
              </Link>
            ) : (
              <div className="flex items-center gap-2.5 px-2 py-1">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#87000E] text-xs font-bold text-white">
                  {initial}
                </span>
                <span className="hidden text-xs font-bold text-[#111827] sm:inline">
                  {user.fullName}
                </span>
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>

      {/* ⌘K Global Quick Search Modal */}
      <Modal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="Pencarian Cepat Katalog OPAC"
        description="Ketik judul, penulis, subjek DDC, atau ISBN untuk langsung membuka detail koleksi."
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
            <Input
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Contoh: Ekonomi Politik, Rawls, 320..."
              className="pl-10"
            />
          </div>

          <div className="max-h-72 space-y-2 overflow-y-auto">
            {searching ? (
              <p className="py-4 text-center text-xs text-[#6B7280]">
                Mencari koleksi...
              </p>
            ) : results.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#6B7280]">
                Tidak ada koleksi yang cocok dengan kata kunci tersebut.
              </p>
            ) : (
              results.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSearchOpen(false)
                    void navigate({
                      to: '/opac',
                      search: { selected: item.id },
                    })
                  }}
                  className="flex w-full items-center justify-between gap-3 rounded-lg border border-[#E5E7EB] px-3.5 py-2.5 text-left hover:bg-[#FDF2F3] cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#111827]">
                      {item.title}
                    </p>
                    <p className="truncate text-[11px] text-[#6B7280]">
                      {item.author} · DDC {item.ddcCode} · {item.primaryRack}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] font-semibold text-[#87000E]">
                    {item.availabilityLabel}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      </Modal>
    </div>
  )
}
