import * as React from 'react'
import { createFileRoute, Link, redirect, useNavigate } from '@tanstack/react-router'
import { ArrowLeft, Eye, EyeOff } from 'lucide-react'
import { FreedomBrand } from '#/components/brand/FreedomLogo'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { getCurrentUserFn, registerFn } from '#/server/auth-fns'
import { AuthHeroPanel } from './login'

export const Route = createFileRoute('/register')({
  beforeLoad: async () => {
    const user = await getCurrentUserFn()
    if (user) {
      throw redirect({
        to: user.role === 'LIBRARIAN' ? '/admin' : '/member',
      })
    }
  },
  component: RegisterPage,
})

function RegisterPage() {
  const navigate = useNavigate()
  const [fullName, setFullName] = React.useState('')
  const [nikNpm, setNikNpm] = React.useState('')
  const [email, setEmail] = React.useState('')
  const [phoneNumber, setPhoneNumber] = React.useState('')
  const [institution, setInstitution] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [confirmPassword, setConfirmPassword] = React.useState('')
  const [showPassword, setShowPassword] = React.useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false)
  const [submitting, setSubmitting] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (password !== confirmPassword) {
      setError('Konfirmasi kata sandi tidak cocok.')
      return
    }
    setSubmitting(true)
    try {
      const res = await registerFn({
        data: {
          nikNpm,
          fullName,
          email,
          phoneNumber,
          institution,
          password,
        },
      })
      if (!res.ok) {
        setError(res.error)
        return
      }
      await navigate({ to: '/member' })
    } catch {
      setError('Gagal mendaftarkan akun baru. Silakan coba lagi.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="grid min-h-screen grid-cols-1 bg-white lg:grid-cols-2">
      <div className="flex flex-col justify-center px-6 py-10 sm:px-14 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <FreedomBrand />

          <div className="mt-7 grid grid-cols-2 rounded-xl bg-[#EDEEF0] p-1">
            <Link
              to="/login"
              className="flex h-10 items-center justify-center rounded-lg text-sm font-semibold text-[#374151] transition-colors hover:text-[#111827]"
            >
              Masuk
            </Link>
            <span className="flex h-10 items-center justify-center rounded-lg bg-[#87000E] text-sm font-semibold text-white">
              Daftar
            </span>
          </div>

          <div className="mt-7">
            <h1 className="text-2xl font-extrabold tracking-tight text-[#111827]">
              Daftar Akun Baru
            </h1>
            <p className="mt-1 text-sm text-[#6B7280]">
              Lengkapi data identitas untuk mendaftar sebagai anggota
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-name"
                  className="mb-1 block text-xs font-semibold text-[#111827]"
                >
                  Nama Lengkap
                </label>
                <Input
                  id="reg-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Masukkan nama lengkap"
                  className="border-[#87000E]"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="reg-nik"
                  className="mb-1 block text-xs font-semibold text-[#111827]"
                >
                  NIK / NPM
                </label>
                <Input
                  id="reg-nik"
                  value={nikNpm}
                  onChange={(e) => setNikNpm(e.target.value)}
                  placeholder="Masukkan NIK atau NPM"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-email"
                  className="mb-1 block text-xs font-semibold text-[#111827]"
                >
                  Email
                </label>
                <Input
                  id="reg-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  autoComplete="email"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="reg-phone"
                  className="mb-1 block text-xs font-semibold text-[#111827]"
                >
                  Nomor Kontak
                </label>
                <Input
                  id="reg-phone"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="08xxxxxxxxxx"
                  required
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="reg-inst"
                className="mb-1 block text-xs font-semibold text-[#111827]"
              >
                Instansi / Afiliasi
              </label>
              <Input
                id="reg-inst"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="Universitas, lembaga, atau umum"
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reg-pass"
                  className="mb-1 block text-xs font-semibold text-[#111827]"
                >
                  Kata Sandi
                </label>
                <div className="relative">
                  <Input
                    id="reg-pass"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 8 karakter"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={
                      showPassword
                        ? 'Sembunyikan kata sandi'
                        : 'Tampilkan kata sandi'
                    }
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-[#6B7280] hover:text-[#111827] cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-pass-confirm"
                  className="mb-1 block text-xs font-semibold text-[#111827]"
                >
                  Konfirmasi Kata Sandi
                </label>
                <div className="relative">
                  <Input
                    id="reg-pass-confirm"
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((v) => !v)}
                    aria-label={
                      showConfirmPassword
                        ? 'Sembunyikan konfirmasi kata sandi'
                        : 'Tampilkan konfirmasi kata sandi'
                    }
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-[#6B7280] hover:text-[#111827] cursor-pointer"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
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
              {submitting ? 'Mendaftarkan Akun...' : 'Daftar'}
            </Button>
          </form>

          <div className="mt-5 pt-2 text-xs">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 font-medium text-[#6B7280] hover:text-[#111827]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Kembali ke Beranda</span>
            </Link>
          </div>
        </div>
      </div>

      <AuthHeroPanel
        kicker="KEANGGOTAAN DIGITAL & AKSES KATALOG"
        description="Daftarkan akun anggota baru untuk mendapatkan kartu digital ber-QR Code, akses riwayat baca, serta pengajuan usulan koleksi buku baru."
      />
    </div>
  )
}
