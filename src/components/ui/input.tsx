import * as React from 'react'
import { cn } from '#/lib/utils'

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = 'text', ...props }, ref) => {
    return (
      <input
        type={type}
        ref={ref}
        className={cn(
          'flex h-11 w-full rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2 text-sm text-[#111827] transition-colors duration-150',
          'placeholder:text-[#6B7280]',
          'focus:border-[#6B1822] focus:outline-none focus:ring-2 focus:ring-[#FCE7E9]',
          'disabled:cursor-not-allowed disabled:bg-[#F3F4F6] disabled:opacity-70',
          className,
        )}
        {...props}
      />
    )
  },
)
Input.displayName = 'Input'

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        className={cn(
          'flex min-h-[96px] w-full rounded-lg border border-[#D1D5DB] bg-white px-3.5 py-2.5 text-sm text-[#111827] transition-colors duration-150',
          'placeholder:text-[#6B7280]',
          'focus:border-[#6B1822] focus:outline-none focus:ring-2 focus:ring-[#FCE7E9]',
          'disabled:cursor-not-allowed disabled:bg-[#F3F4F6] disabled:opacity-70',
          className,
        )}
        {...props}
      />
    )
  },
)
Textarea.displayName = 'Textarea'
