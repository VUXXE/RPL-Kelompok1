export function escapeCsvCell(
  val: string | number | null | undefined,
): string {
  const raw = String(val ?? '')
  const safe =
    typeof val !== 'number' && /^[=+\-@\t\r]/.test(raw.trimStart())
      ? `'${raw}`
      : raw
  return `"${safe.replace(/"/g, '""')}"`
}

export function triggerCsvDownload(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
