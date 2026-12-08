import * as React from 'react'
import { createFileRoute, Link, redirect, useNavigate } from '@tanstack/react-router'
import { ArrowLeft, ArrowRight, Eye, EyeOff } from 'lucide-react'
import { FreedomBrand } from '#/components/brand/FreedomLogo'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { getCurrentUserFn, loginFn } from '#/server/auth-fns'

export const Route = createFileRoute('/login')({
  beforeLoad: async () => {
    const user = await getCurrentUserFn()
    if (user) {
      throw redirect({
        to: user.role === 'LIBRARIAN' ? '/admin' : '/member',
      })
    }
  },
  component: LoginPage,
})

interface AuthHeroPanelProps {
  kicker?: string
  description?: string
}

export function AuthHeroPanel({
  kicker = 'KATALOG OPAC · PEMINJAMAN · RUANG DISKUSI',
  description = 'Akses katalog koleksi fisik, peminjaman anggota hingga 3 buku, serta layanan baca di tempat & ruang diskusi berkapasitas 8 orang.',
}: AuthHeroPanelProps) {
  const todayLabel = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(new Date())

  return (
    <div className="relative hidden flex-col justify-between overflow-hidden bg-[#0E0506] p-10 text-white lg:flex">
      <img
        src="/images/hero-bg.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-75"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0E0506]/95 via-[#0E0506]/30 to-[#0E0506]/55"
      />

      <div className="relative">
        <span className="inline-flex items-center rounded-lg border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-medium text-[#E5E7EB] backdrop-blur-xs">
          {todayLabel}
        </span>
      </div>

      <div className="relative space-y-2.5">
        <p className="text-xs font-semibold tracking-wider text-[#E5E7EB]/90">
          {kicker}
        </p>
        <h2 className="text-3xl font-extrabold tracking-tight text-white">
          Perpustakaan Freedom
        </h2>
        <p className="max-w-md text-sm leading-relaxed text-[#E5E7EB]">
          {description}
        </p>
      </div>
    </div>
  )
}

function LoginPage() {
  const navigate = useNavigate()
  const [identifier, setIdentifier] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [showPassword, setShowPassword] = React.useState(false)
  const [submitting, setSubmitting] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  async function submitCredentials(idValue: string, passValue: string) {
    setError(null)
    setSubmitting(true)
    try {
      const res = await loginFn({
        data: { identifier: idValue, password: passValue },
      })
      if (!res.ok) {
        setError(res.error)
        return
      }
      await navigate({
        to: res.user.role === 'LIBRARIAN' ? '/admin' : '/member',
      })
    } catch {
      setError('Gagal terhubung ke server autentikasi. Silakan coba lagi.')
    } finally {
      setSubmitting(false)
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    void submitCredentials(identifier, password)
  }

  return (
    <div className="grid min-h-screen grid-cols-1 bg-white lg:grid-cols-2">
      {/* Left Auth Form */}
      <div className="flex flex-col justify-center px-6 py-10 sm:px-14 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <FreedomBrand />

          {/* Mode Tabs */}
          <div className="mt-7 grid grid-cols-2 rounded-xl bg-[#EDEEF0] p-1">
            <span className="flex h-10 items-center justify-center rounded-lg bg-[#87000E] text-sm font-semibold text-white">
              Masuk
            </span>
            <Link
              to="/register"
              className="flex h-10 items-center justify-center rounded-lg text-sm font-semibold text-[#374151] transition-colors hover:text-[#111827]"
            >
              Daftar
            </Link>
          </div>

          <div className="mt-7">
            <h1 className="text-2xl font-extrabold tracking-tight text-[#111827]">
              Selamat Datang
            </h1>
            <p className="mt-1 text-sm text-[#6B7280]">
              Masuk ke akun Anda untuk melanjutkan
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="login-identifier"
                className="mb-1.5 block text-xs font-semibold text-[#111827]"
              >
                Email atau NIK / NPM
              </label>
              <Input
                id="login-identifier"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Masukkan email atau NIK / NPM"
                autoComplete="username"
                className="border-[#87000E]"
                required
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-xs font-semibold text-[#111827]"
              >
                Kata Sandi
              </label>
              <div className="relative">
                <Input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  autoComplete="current-password"
                  required
                  className="pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={
                    showPassword
                      ? 'Sembunyikan kata sandi'
                      : 'Tampilkan kata sandi'
                  }
                  className="absolute top-1/2 right-3 -translate-y-1/2 rounded p-1 text-[#6B7280] hover:text-[#111827] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {error ? (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-[#DC2626]"
              >
                {error}
              </div>
            ) : null}

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? 'Memproses...' : 'Masuk'}
            </Button>
          </form>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 pt-2 text-xs">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 font-medium text-[#6B7280] hover:text-[#111827]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Kembali ke Beranda</span>
            </Link>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() =>
                  void submitCredentials('ernst@freedom.or.id', 'freedom123')
                }
                className="inline-flex items-center gap-1 font-semibold text-[#87000E] hover:text-[#6B1822] cursor-pointer"
              >
                <span>Masuk sebagai Anggota (Demo)</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() =>
                  void submitCredentials('admin@freedom.or.id', 'freedom123')
                }
                className="inline-flex items-center gap-1 font-semibold text-[#374151] hover:text-[#111827] cursor-pointer"
              >
                <span>Pustakawan (Demo)</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Right Visual Hero */}
      <AuthHeroPanel />
    </div>
  )
}
