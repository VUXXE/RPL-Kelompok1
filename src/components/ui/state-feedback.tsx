import type * as React from 'react'
import { AlertCircle, Inbox, Loader2 } from 'lucide-react'
import { cn } from '#/lib/utils'
import { Button } from './button'

interface StateBoxProps {
  title: string
  description: string
  actionLabel?: string
  onAction?: () => void
  className?: string
  icon?: React.ReactNode
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  className,
  icon,
}: StateBoxProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D1D5DB] bg-[#F9FAFB] px-6 py-10 text-center',
        className,
      )}
    >
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#EDEEF0] text-[#374151]">
        {icon ?? <Inbox className="h-5 w-5" />}
      </div>
      <p className="text-sm font-semibold text-[#111827]">{title}</p>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-[#6B7280]">
        {description}
      </p>
      {actionLabel && onAction ? (
        <Button
          variant="outline"
          size="sm"
          className="mt-4"
          onClick={onAction}
        >
          {actionLabel}
        </Button>
      ) : null}
    </div>
  )
}

export function LoadingState({
  label = 'Memuat data...',
  className,
}: {
  label?: string
  className?: string
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex items-center justify-center gap-2.5 rounded-xl border border-[#E5E7EB] bg-white px-6 py-10 text-sm text-[#6B7280]',
        className,
      )}
    >
      <Loader2 className="h-4 w-4 animate-spin text-[#87000E]" />
      <span>{label}</span>
    </div>
  )
}

export function ErrorState({
  title = 'Terjadi kendala saat memuat data',
  description,
  actionLabel = 'Coba Lagi',
  onAction,
  className,
}: {
  title?: string
  description: string
  actionLabel?: string
  onAction?: () => void
  className?: string
}) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-red-200 bg-red-50/70 px-6 py-8 text-center',
        className,
      )}
    >
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-red-100 text-[#DC2626]">
        <AlertCircle className="h-5 w-5" />
      </div>
      <p className="text-sm font-semibold text-[#111827]">{title}</p>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-[#374151]">
        {description}
      </p>
      {onAction ? (
        <Button
          variant="outline"
          size="sm"
          className="mt-4"
          onClick={onAction}
        >
          {actionLabel}
        </Button>
      ) : null}
    </div>
  )
}
