import React, { useRef, useEffect, useState } from 'react'
import { cn } from '../../utils/cn'
import { ChevronDown, Check } from 'lucide-react'

interface DropdownOption {
  value: string
  label: string
  icon?: React.ReactNode
  disabled?: boolean
}

interface DropdownProps {
  trigger: React.ReactNode
  options: DropdownOption[]
  onSelect: (value: string) => void
  value?: string
  placeholder?: string
  className?: string
  disabled?: boolean
}

export function Dropdown({
  trigger,
  options,
  onSelect,
  value,
  placeholder,
  className,
  disabled,
}: DropdownProps) {
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleSelect = (optionValue: string) => {
    onSelect(optionValue)
    setIsOpen(false)
  }

  return (
    <div ref={dropdownRef} className={cn('relative inline-block', className)}>
      <div
        onClick={() => !disabled && setIsOpen(!isOpen)}
        className={cn(
          'flex items-center gap-2 px-3 py-2 text-sm border rounded-lg bg-white',
          'hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-primary-500',
          disabled && 'opacity-50 cursor-not-allowed',
          'border-slate-300'
        )}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onKeyDown={(e) => {
          if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault()
            setIsOpen(!isOpen)
          }
        }}
      >
        {typeof trigger === 'object' && React.isValidElement(trigger) ? (
          React.cloneElement(trigger as React.ReactElement, {
            className: cn('flex items-center gap-2', (trigger.props as any).className),
          })
        ) : (
          trigger
        )}
        <ChevronDown className={cn('h-4 w-4 text-slate-500 transition-transform', isOpen && 'rotate-180')} />
      </div>

      {isOpen && !disabled && (
        <div className="absolute right-0 z-50 mt-1 w-full min-w-[160px] bg-white border border-slate-200 rounded-lg shadow-lg py-1 animate-fade-in">
          {options.map((option) => (
            <button
              key={option.value}
              onClick={() => !option.disabled && handleSelect(option.value)}
              disabled={option.disabled}
              className={cn(
                'w-full px-3 py-2 text-sm flex items-center gap-2 text-left',
                'hover:bg-slate-50 focus:outline-none focus:bg-slate-50',
                option.disabled && 'text-slate-400 cursor-not-allowed',
                value === option.value ? 'bg-primary-50 text-primary-700' : 'text-slate-700'
              )}
              role="option"
              aria-selected={value === option.value}
              aria-disabled={option.disabled}
            >
              {option.icon}
              <span>{option.label}</span>
              {value === option.value && <Check className="h-4 w-4 ml-auto text-primary-600" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}