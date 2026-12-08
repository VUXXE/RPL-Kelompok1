import { createFileRoute, Link, redirect, useNavigate } from '@tanstack/react-router'
import { FreedomBrand } from '#/components/brand/FreedomLogo'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import { getCurrentUserFn, logoutFn } from '#/server/auth-fns'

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
  loader: ({ context }) => ({ user: context.user }),
  component: AdminEntryPage,
})

function AdminEntryPage() {
  const { user } = Route.useLoaderData()
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-[#F9FAFB] p-6 sm:p-10">
      <div className="mx-auto max-w-3xl rounded-xl border border-[#E5E7EB] bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E7EB] pb-4">
          <FreedomBrand subtitle="Dasbor Pustakawan" />
          <div className="flex items-center gap-3">
            <Badge variant="brand">Pustakawan · {user.employeeCode ?? user.nikNpm}</Badge>
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                await logoutFn()
                await navigate({ to: '/login' })
              }}
            >
              Keluar
            </Button>
          </div>
        </div>

        <div className="mt-6 space-y-3">
          <h1 className="text-xl font-bold text-[#111827]">
            Halo, {user.fullName}
          </h1>
          <p className="text-sm text-[#6B7280]">
            Otorisasi RBAC Pustakawan aktif. Anda dapat mengakses meja sirkulasi
            dan manajemen katalog.
          </p>
          <div className="pt-2">
            <Link
              to="/opac"
              className="inline-flex h-10 items-center rounded-lg bg-[#87000E] px-4 text-xs font-semibold text-white hover:bg-[#6B1822]"
            >
              Lihat Katalog OPAC
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
