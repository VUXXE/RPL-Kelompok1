import * as React from 'react'
import {
  createFileRoute,
  useLoaderData,
  useRouter,
} from '@tanstack/react-router'
import { ShieldCheck, UserCircle2 } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import {
  changeMemberPasswordFn,
  updateMemberProfileFn,
} from '#/server/member-fns'

export const Route = createFileRoute('/member/profil')({
  component: MemberProfilePage,
})

function MemberProfilePage() {
  const { user } = useLoaderData({ from: '/member' })
  const router = useRouter()

  const [fullName, setFullName] = React.useState(user.fullName)
  const [phoneNumber, setPhoneNumber] = React.useState(user.phoneNumber)
  const [institution, setInstitution] = React.useState(user.institution)
  const [profileSaving, setProfileSaving] = React.useState(false)
  const [profileMsg, setProfileMsg] = React.useState<string | null>(null)
  const [profileErr, setProfileErr] = React.useState<string | null>(null)

  const [currentPassword, setCurrentPassword] = React.useState('')
  const [newPassword, setNewPassword] = React.useState('')
  const [pwSaving, setPwSaving] = React.useState(false)
  const [pwMsg, setPwMsg] = React.useState<string | null>(null)
  const [pwErr, setPwErr] = React.useState<string | null>(null)

  async function handleProfileSubmit(e: React.FormEvent) {
    e.preventDefault()
    setProfileMsg(null)
    setProfileErr(null)
    setProfileSaving(true)
    try {
      const res = await updateMemberProfileFn({
        data: { fullName, phoneNumber, institution },
      })
      if (!res.ok) {
        setProfileErr(res.error)
        return
      }
      setProfileMsg('Profil anggota berhasil diperbarui.')
      await router.invalidate()
    } catch {
      setProfileErr('Gagal memperbarui profil.')
    } finally {
      setProfileSaving(false)
    }
  }

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault()
    setPwMsg(null)
    setPwErr(null)
    setPwSaving(true)
    try {
      const res = await changeMemberPasswordFn({
        data: { currentPassword, newPassword },
      })
      if (!res.ok) {
        setPwErr(res.error)
        return
      }
      setPwMsg('Kata sandi berhasil diperbarui.')
      setCurrentPassword('')
      setNewPassword('')
    } catch {
      setPwErr('Gagal mengganti kata sandi.')
    } finally {
      setPwSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-extrabold tracking-tight text-[#111827]">
        Profil & Keamanan Akun
      </h1>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#111827]">
            <UserCircle2 className="h-4 w-4 text-[#87000E]" />
            <span>Data Identitas Anggota (FR-12)</span>
          </h2>
          <p className="mt-1 text-xs text-[#6B7280]">
            ID Anggota: <strong className="font-mono">{user.nikNpm}</strong> ·{' '}
            {user.email}
          </p>

          <form onSubmit={handleProfileSubmit} className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#111827]">
                Nama Lengkap
              </label>
              <Input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#111827]">
                Nomor Telepon
              </label>
              <Input
                required
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#111827]">
                Instansi / Universitas
              </label>
              <Input
                required
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
              />
            </div>

            {profileErr ? (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-[#DC2626]">
                {profileErr}
              </p>
            ) : null}
            {profileMsg ? (
              <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                {profileMsg}
              </p>
            ) : null}

            <Button type="submit" disabled={profileSaving}>
              {profileSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
            </Button>
          </form>
        </section>

        <section className="rounded-xl border border-[#E5E7EB] bg-white p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#111827]">
            <ShieldCheck className="h-4 w-4 text-[#87000E]" />
            <span>Ganti Kata Sandi</span>
          </h2>
          <p className="mt-1 text-xs text-[#6B7280]">
            Gunakan kata sandi minimal 8 karakter untuk menjaga keamanan sesi.
          </p>

          <form onSubmit={handlePasswordSubmit} className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#111827]">
                Kata Sandi Saat Ini
              </label>
              <Input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#111827]">
                Kata Sandi Baru
              </label>
              <Input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>

            {pwErr ? (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-[#DC2626]">
                {pwErr}
              </p>
            ) : null}
            {pwMsg ? (
              <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                {pwMsg}
              </p>
            ) : null}

            <Button type="submit" variant="secondary" disabled={pwSaving}>
              {pwSaving ? 'Memperbarui...' : 'Perbarui Kata Sandi'}
            </Button>
          </form>
        </section>
      </div>
    </div>
  )
}
