import { Link } from '@tanstack/react-router'
import { cn } from '#/lib/utils'

interface FreedomLogoProps {
  subtitle?: string
  dark?: boolean
  to?: string
  className?: string
  compact?: boolean
}

export function FreedomEmblem({ className }: { className?: string }) {
  return (
    <img
      src="/images/logo-emblem.png"
      alt="Logo Perpustakaan Freedom"
      className={cn('h-9 w-9 shrink-0 rounded-full object-cover', className)}
    />
  )
}

export function FreedomBrand({
  subtitle = 'Freedom Institute',
  dark = false,
  to = '/',
  className,
  compact = false,
}: FreedomLogoProps) {
  return (
    <Link
      to={to}
      className={cn(
        'inline-flex items-center gap-3 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1822]',
        className,
      )}
    >
      <FreedomEmblem className={compact ? 'h-8 w-8' : 'h-10 w-10'} />
      <div className="flex flex-col text-left leading-tight">
        <span
          className={cn(
            'font-bold tracking-tight whitespace-nowrap',
            compact ? 'text-[13px]' : 'text-sm',
            dark ? 'text-white' : 'text-[#111827]',
          )}
        >
          PERPUSTAKAAN FREEDOM
        </span>
        {subtitle ? (
          <span
            className={cn(
              'text-xs font-medium',
              dark ? 'text-[#E5E7EB]' : 'text-[#6B7280]',
            )}
          >
            {subtitle}
          </span>
        ) : null}
      </div>
    </Link>
  )
}
