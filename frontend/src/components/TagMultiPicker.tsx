import React, { useState } from 'react'
import { Check, Plus, X } from 'lucide-react'
import { useApp } from '../store/AppContext'

interface TagMultiPickerProps {
  selected: string[]
  onChange: (next: string[]) => void
  allowManage?: boolean
  compact?: boolean
  emptyHint?: string
}

/**
 * Reusable multi-select tag picker with inline creation & deletion.
 * - Default state is empty (no tag selected unless user picks).
 * - Click any tag to toggle selection (multi-select supported).
 * - Hover a tag to remove it permanently from the tag library (when allowManage=true).
 * - Inline "+ 新建标签" input creates & immediately selects the new tag.
 */
export const TagMultiPicker: React.FC<TagMultiPickerProps> = ({
  selected,
  onChange,
  allowManage = true,
  compact = false,
  emptyHint = '暂无标签，点击右侧新建',
}) => {
  const { tags, addTag, deleteTag } = useApp()
  const [creating, setCreating] = useState(false)
  const [draftName, setDraftName] = useState('')

  const toggle = (name: string) => {
    if (selected.includes(name)) {
      onChange(selected.filter((t) => t !== name))
    } else {
      onChange([...selected, name])
    }
  }

  const handleCreate = () => {
    const trimmed = draftName.trim().replace(/^#+/, '')
    if (!trimmed) {
      setCreating(false)
      return
    }
    const created = addTag(trimmed)
    if (created && !selected.includes(created.name)) {
      onChange([...selected, created.name])
    }
    setDraftName('')
    setCreating(false)
  }

  // Also show any legacy tag already attached to the item even if removed from library
  const allDisplayNames = Array.from(
    new Set([...tags.map((t) => t.name), ...selected.filter(Boolean)]),
  )

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {allDisplayNames.length === 0 && !creating && (
          <span className="text-[11.5px] text-[var(--text-muted)] py-0.5">{emptyHint}</span>
        )}

        {allDisplayNames.map((name) => {
          const active = selected.includes(name)
          const tagObj = tags.find((t) => t.name === name)
          return (
            <span
              key={name}
              className={`group inline-flex items-center gap-1 rounded-[7px] border transition-all duration-150 select-none ${
                compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-[11.5px]'
              } ${
                active
                  ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent-border)] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.03)]'
                  : 'bg-[var(--bg-subtle)]/75 text-[var(--text-secondary)] border-transparent hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }`}
            >
              <button
                type="button"
                onClick={() => toggle(name)}
                className="inline-flex items-center gap-1 cursor-pointer"
              >
                {active && <Check className="w-3 h-3 stroke-[2.5] shrink-0" />}
                <span className="opacity-60">#</span>
                <span>{name}</span>
              </button>
              {allowManage && tagObj && (
                <button
                  type="button"
                  title={`删除标签「#${name}」`}
                  onClick={(e) => {
                    e.stopPropagation()
                    if (active) {
                      onChange(selected.filter((x) => x !== name))
                    }
                    deleteTag(tagObj.id)
                  }}
                  className="ml-0.5 w-3.5 h-3.5 rounded-full inline-flex items-center justify-center opacity-0 group-hover:opacity-75 hover:!opacity-100 hover:bg-[#D9534F]/15 hover:text-[#D9534F] transition-all cursor-pointer"
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              )}
            </span>
          )
        })}

        {allowManage &&
          (creating ? (
            <div className="inline-flex items-center gap-1 h-[26px] px-2 rounded-[7px] bg-[var(--bg-surface)] border border-[var(--accent)] shadow-xs">
              <span className="text-[11px] text-[var(--text-muted)]">#</span>
              <input
                autoFocus
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleCreate()
                  } else if (e.key === 'Escape') {
                    e.stopPropagation()
                    setCreating(false)
                    setDraftName('')
                  }
                }}
                onBlur={handleCreate}
                placeholder="输入标签名"
                maxLength={16}
                className="w-[82px] bg-transparent text-[11.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setCreating(true)}
              className={`inline-flex items-center gap-1 rounded-[7px] border border-dashed border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--accent)] hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)]/35 transition-all cursor-pointer ${
                compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-[11.5px]'
              }`}
            >
              <Plus className="w-3 h-3" />
              新建标签
            </button>
          ))}
      </div>
    </div>
  )
}
