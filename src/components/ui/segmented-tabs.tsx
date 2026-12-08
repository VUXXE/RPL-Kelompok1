import { cn } from '#/lib/utils'

export interface SegmentedTabOption<T extends string> {
  value: T
  label: string
  count?: number
}

interface SegmentedTabsProps<T extends string> {
  value: T
  onChange: (value: T) => void
  options: SegmentedTabOption<T>[]
  className?: string
  ariaLabel?: string
}

export function SegmentedTabs<T extends string>({
  value,
  onChange,
  options,
  className,
  ariaLabel = 'Filter tampilan',
}: SegmentedTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex flex-wrap items-center gap-1 rounded-lg bg-[#EDEEF0] p-1',
        className,
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-all duration-150 cursor-pointer',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1822]',
              active
                ? 'bg-white text-[#111827] shadow-xs'
                : 'text-[#374151] hover:text-[#111827]',
            )}
          >
            <span>{opt.label}</span>
            {typeof opt.count === 'number' ? (
              <span
                className={cn(
                  'tabular-nums',
                  active ? 'text-[#87000E]' : 'text-[#6B7280]',
                )}
              >
                ({opt.count})
              </span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
