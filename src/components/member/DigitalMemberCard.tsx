import * as React from 'react'
import { ArrowUpRight, Download } from 'lucide-react'
import QRCode from 'qrcode'
import { Button } from '#/components/ui/button'
import { Modal } from '#/components/ui/modal'
import type { PublicUser } from '#/server/auth'

interface DigitalMemberCardProps {
  user: PublicUser
  unpaidFineTotal: number
}

export function DigitalMemberCard({
  user,
  unpaidFineTotal,
}: DigitalMemberCardProps) {
  const [qrDataUrl, setQrDataUrl] = React.useState<string>('')
  const [modalOpen, setModalOpen] = React.useState(false)

  const qrPayload = `FREEDOM:${user.nikNpm}:${user.id}`

  React.useEffect(() => {
    let active = true
    void QRCode.toDataURL(qrPayload, {
      margin: 1,
      width: 240,
      color: { dark: '#111827', light: '#FFFFFF' },
    }).then((url) => {
      if (active) setQrDataUrl(url)
    })
    return () => {
      active = false
    }
  }, [qrPayload])

  const initials = user.fullName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('')

  function handleDownloadQr() {
    if (!qrDataUrl) return
    const a = document.createElement('a')
    a.href = qrDataUrl
    a.download = `kartu-anggota-${user.nikNpm}.png`
    a.click()
  }

  return (
    <>
      <div
        className="relative overflow-hidden rounded-xl p-5 text-white shadow-sm"
        style={{
          background:
            'linear-gradient(135deg, #4A0D14 0%, #87000E 55%, #1E0508 100%)',
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <img
              src="/images/logo-emblem.png"
              alt="Logo Perpustakaan Freedom"
              className="h-7 w-7 rounded-full object-cover ring-1 ring-white/25"
            />
            <div className="leading-tight">
              <p className="text-[10px] font-bold tracking-wider text-white/80">
                KARTU ANGGOTA DIGITAL
              </p>
              <p className="text-xs font-bold text-white">
                Perpustakaan Freedom
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-bold text-white">
            <span
              className={
                user.status === 'ACTIVE'
                  ? 'h-1.5 w-1.5 rounded-full bg-emerald-400'
                  : 'h-1.5 w-1.5 rounded-full bg-red-400'
              }
            />
            {user.status === 'ACTIVE' ? 'AKTIF' : 'DITANGGUHKAN'}
          </span>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/10 text-xs font-bold">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-white">
                  {user.fullName}
                </p>
                <p className="truncate text-[11px] text-white/80">
                  {user.institution}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-[11px]">
              <div>
                <p className="text-[9px] font-semibold tracking-wider text-white/70">
                  ID ANGGOTA
                </p>
                <p className="font-mono font-bold text-white">{user.nikNpm}</p>
              </div>
              <div>
                <p className="text-[9px] font-semibold tracking-wider text-white/70">
                  KUOTA PINJAM
                </p>
                <p className="font-bold text-white">
                  Maks. {user.maxLoanQuota} Buku
                </p>
              </div>
            </div>
          </div>

          <div className="shrink-0 rounded-lg bg-white p-1.5 shadow-xs">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`QR Code Kartu Anggota ${user.nikNpm}`}
                className="h-18 w-18"
              />
            ) : (
              <div className="h-18 w-18 animate-pulse rounded bg-[#EDEEF0]" />
            )}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-white/15 pt-3 text-[11px]">
          <span className="text-white/80">Berlaku s.d. Des 2027</span>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2.5 py-1 font-semibold text-white transition-colors hover:bg-white/25 cursor-pointer"
          >
            <span>Perbesar QR</span>
            <ArrowUpRight className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Enlarged QR Modal (Figma 6:1027) */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Kartu Anggota Digital (QR)"
        description="Tunjukkan di meja sirkulasi untuk presensi dan peminjaman (FR-13)."
      >
        <div className="space-y-4">
          <div
            className="rounded-xl p-5 text-white"
            style={{
              background:
                'linear-gradient(135deg, #4A0D14 0%, #87000E 55%, #1E0508 100%)',
            }}
          >
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-2">
                <p className="text-[10px] font-bold tracking-wider text-white/80">
                  KARTU ANGGOTA DIGITAL · PERPUSTAKAAN FREEDOM
                </p>
                <p className="text-lg font-extrabold">{user.fullName}</p>
                <p className="text-xs text-white/85">
                  {user.institution} · {user.nikNpm}
                </p>
                <p className="text-xs font-semibold text-white/90">
                  Kuota Pinjam: Maks. {user.maxLoanQuota} Buku
                </p>
              </div>
              <div className="shrink-0 rounded-xl bg-white p-2.5">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR Code ${user.nikNpm}`}
                    className="h-28 w-28"
                  />
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3.5 py-2.5 text-xs">
            <span className="text-[#374151]">
              Arahkan QR ke pemindai meja sirkulasi atau buku tamu
            </span>
            <span
              className={
                unpaidFineTotal > 0
                  ? 'font-bold text-[#DC2626]'
                  : 'font-bold text-[#16A34A]'
              }
            >
              Denda: Rp {unpaidFineTotal.toLocaleString('id-ID')}
            </span>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Tutup
            </Button>
            <Button onClick={handleDownloadQr} disabled={!qrDataUrl}>
              <Download className="h-4 w-4" />
              <span>Unduh QR PNG</span>
            </Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
