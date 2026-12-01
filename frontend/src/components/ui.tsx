import React, { useEffect, useId } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { EventTone, Priority } from '../types'
import {
  SPRING_SNAPPY,
  modalBackdropVariants,
  modalDialogVariants,
} from '../utils/motion'

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft'
  size?: 'xs' | 'sm' | 'md' | 'lg'
  icon?: React.ReactNode
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'secondary',
  size = 'md',
  icon,
  children,
  className = '',
  disabled,
  ...rest
}) => {
  const sizeStyles: Record<NonNullable<ButtonProps['size']>, string> = {
    xs: 'h-7 px-2.5 text-[12px] gap-1 rounded-[7px]',
    sm: 'h-8 px-3 text-[12.5px] gap-1.5 rounded-[8px]',
    md: 'h-9 px-3.5 text-[13px] gap-1.5 rounded-[9px]',
    lg: 'h-10 px-4 text-[13.5px] gap-2 rounded-[10px]',
  }

  const variantStyles: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary:
      'bg-[var(--accent)] text-white font-medium border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_1px_2px_rgba(32,58,130,0.28)] hover:bg-[var(--accent-hover)] active:bg-[var(--accent-active)]',
    secondary:
      'bg-[var(--bg-surface)] text-[var(--text-primary)] font-medium border border-[var(--border-strong)] shadow-[0_1px_2px_rgba(16,24,40,0.03)] hover:bg-[var(--bg-surface-hover)] hover:border-[var(--text-muted)]/35',
    soft:
      'bg-[var(--accent-soft)] text-[var(--accent)] font-medium border border-[var(--accent-border)]/45 hover:bg-[var(--accent-soft)]/90 hover:border-[var(--accent-border)]',
    ghost:
      'bg-transparent text-[var(--text-secondary)] font-medium border border-transparent hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]',
    danger:
      'bg-[var(--bg-surface)] text-[#C84B47] dark:text-[#EE7874] font-medium border border-[var(--border-subtle)] hover:bg-[#C84B47]/10 hover:border-[#C84B47]/30',
  }

  return (
    <button
      disabled={disabled}
      className={`inline-flex items-center justify-center whitespace-nowrap select-none cursor-pointer transition-all duration-150 ease-out active:scale-[0.98] disabled:opacity-45 disabled:pointer-events-none focus-ring ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}
      {...rest}
    >
      {icon && <span className="inline-flex shrink-0">{icon}</span>}
      {children}
    </button>
  )
}

interface SegmentedOption<T extends string> {
  value: T
  label: string
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  size = 'sm',
  fullWidth = false,
}: {
  options: SegmentedOption<T>[]
  value: T
  onChange: (val: T) => void
  size?: 'xs' | 'sm' | 'md'
  fullWidth?: boolean
}) {
  const heightCls = size === 'xs' ? 'h-7 text-[11.5px]' : size === 'md' ? 'h-9 text-[13px]' : 'h-8 text-[12.5px]'
  const groupId = useId()

  return (
    <div
      className={`relative inline-flex items-center p-[3px] rounded-[9px] bg-[var(--bg-subtle)] border border-[var(--border-subtle)] ${
        fullWidth ? 'w-full' : ''
      }`}
    >
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`relative z-10 flex items-center justify-center px-3 ${heightCls} rounded-[6.5px] font-medium cursor-pointer select-none transition-colors duration-150 focus-ring ${
              fullWidth ? 'flex-1' : ''
            } ${
              active
                ? 'text-[var(--accent)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {active && (
              <motion.span
                layoutId={`seg-pill-${groupId}`}
                transition={SPRING_SNAPPY}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-[6.5px] bg-[var(--bg-surface)] shadow-[0_1px_3px_rgba(16,24,40,0.09),0_0_0_1px_var(--border-subtle)]"
              />
            )}
            <span className="relative z-10">{opt.label}</span>
          </button>
        )
      })}
    </div>
  )
}

export const Switch: React.FC<{
  checked: boolean
  onChange: (next: boolean) => void
  label?: string
  size?: 'sm' | 'md'
}> = ({ checked, onChange, label, size = 'sm' }) => {
  const trackCls = size === 'sm' ? 'w-8 h-[18px]' : 'w-9 h-5'
  const thumbCls = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'
  const targetX = checked ? (size === 'sm' ? 15 : 17) : 2

  return (
    <label className="inline-flex items-center gap-2 cursor-pointer select-none group">
      {label && (
        <span className="text-[12.5px] font-medium text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] transition-colors">
          {label}
        </span>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex items-center rounded-full transition-colors duration-200 focus-ring cursor-pointer ${trackCls} ${
          checked
            ? 'bg-[var(--accent)] shadow-[inset_0_1px_2px_rgba(0,0,0,0.15)]'
            : 'bg-[var(--border-strong)] hover:bg-[var(--text-muted)]/45'
        }`}
      >
        <motion.span
          initial={false}
          animate={{ x: targetX }}
          transition={SPRING_SNAPPY}
          className={`inline-block rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.22)] ${thumbCls}`}
        />
      </button>
    </label>
  )
}

export const TagPill: React.FC<{
  tag: string
  active?: boolean
  onClick?: () => void
  size?: 'xs' | 'sm'
  removable?: boolean
  onRemove?: () => void
}> = ({ tag, active = false, onClick, size = 'xs', removable, onRemove }) => {
  const sizeCls =
    size === 'xs'
      ? 'px-1.5 py-[2px] text-[11px] rounded-[5px]'
      : 'px-2.5 py-1 text-[12px] rounded-[7px]'

  return (
    <span
      onClick={onClick}
      className={`inline-flex items-center gap-1 font-medium select-none transition-all duration-150 ${sizeCls} ${
        onClick ? 'cursor-pointer' : ''
      } ${
        active
          ? 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent-border)]'
          : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border border-transparent hover:border-[var(--border-strong)]'
      }`}
    >
      <span className="opacity-65">#</span>
      {tag}
      {removable && onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onRemove()
          }}
          className="ml-0.5 opacity-60 hover:opacity-100 cursor-pointer"
        >
          <X className="w-2.5 h-2.5" />
        </button>
      )}
    </span>
  )
}

export const PriorityBadge: React.FC<{ priority: Priority }> = ({ priority }) => {
  if (priority === 'none') return null
  const styles: Record<Exclude<Priority, 'none'>, { bg: string; label: string }> = {
    high: {
      bg: 'bg-[#D9534F]/12 text-[#C23B37] dark:text-[#F07A76] border-[#D9534F]/25',
      label: '高',
    },
    medium: {
      bg: 'bg-[#D68B33]/13 text-[#AD6A19] dark:text-[#EBB062] border-[#D68B33]/25',
      label: '中',
    },
    low: {
      bg: 'bg-[#3B62C4]/10 text-[#3B62C4] dark:text-[#7FA0F2] border-[#3B62C4]/22',
      label: '低',
    },
  }
  const s = styles[priority]
  return (
    <span
      className={`inline-flex items-center justify-center px-1.5 h-[19px] text-[10.5px] font-semibold rounded-[5px] border ${s.bg}`}
    >
      {s.label}
    </span>
  )
}

export function getToneStyle(tone: EventTone): React.CSSProperties {
  return {
    backgroundColor: `var(--tone-${tone}-bg)`,
    borderLeftColor: `var(--tone-${tone}-border)`,
    color: `var(--tone-${tone}-text)`,
  }
}

export function getTaskCardStyle(priority: Priority, completed: boolean): React.CSSProperties {
  if (completed) {
    return {
      backgroundColor: 'var(--task-done-bg)',
      borderLeftColor: 'var(--task-done-border)',
    }
  }
  return {
    backgroundColor: `var(--task-${priority}-bg)`,
    borderLeftColor: `var(--task-${priority}-border)`,
  }
}

export const Modal: React.FC<{
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  widthClass?: string
  children: React.ReactNode
}> = ({ open, onClose, title, subtitle, widthClass = 'max-w-[480px]', children }) => {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="modal-backdrop"
          variants={modalBackdropVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/32 dark:bg-black/58 backdrop-blur-[3px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) onClose()
          }}
        >
          <motion.div
            key="modal-dialog"
            variants={modalDialogVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className={`w-full ${widthClass} bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-[14px] shadow-[var(--shadow-float)] overflow-hidden`}
          >
            <div className="flex items-start justify-between px-5 pt-4 pb-3 border-b border-[var(--border-subtle)]">
              <div>
                <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">{title}</h3>
                {subtitle && (
                  <p className="text-[12px] text-[var(--text-muted)] mt-0.5">{subtitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
