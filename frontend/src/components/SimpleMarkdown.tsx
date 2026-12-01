import React from 'react'

function renderInline(text: string): React.ReactNode[] {
  // Parse **bold** and `code` cleanly
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
  return tokens.map((tok, i) => {
    if (tok.startsWith('**') && tok.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-[var(--text-primary)]">
          {tok.slice(2, -2)}
        </strong>
      )
    }
    if (tok.startsWith('`') && tok.endsWith('`')) {
      return (
        <code
          key={i}
          className="px-1.5 py-[1px] rounded-[5px] bg-[var(--bg-subtle)] font-mono-num text-[11.5px] text-[var(--text-primary)]"
        >
          {tok.slice(1, -1)}
        </code>
      )
    }
    return <React.Fragment key={i}>{tok}</React.Fragment>
  })
}

export const SimpleMarkdown: React.FC<{ content: string; className?: string }> = ({
  content,
  className = '',
}) => {
  const lines = content.replace(/\r\n/g, '\n').split('\n')
  const nodes: React.ReactNode[] = []
  let listItems: string[] = []
  let keyIdx = 0

  const flushList = () => {
    if (listItems.length === 0) return
    const items = listItems
    listItems = []
    nodes.push(
      <ul key={`ul-${keyIdx++}`} className="space-y-1.5 pl-4 list-disc marker:text-[var(--accent)]/70">
        {items.map((item, idx) => (
          <li key={idx} className="text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
            {renderInline(item)}
          </li>
        ))}
      </ul>,
    )
  }

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) {
      flushList()
      continue
    }
    if (line.startsWith('- ') || line.startsWith('* ')) {
      listItems.push(line.slice(2).trim())
      continue
    }
    flushList()
    if (line.startsWith('### ')) {
      nodes.push(
        <h4
          key={`h3-${keyIdx++}`}
          className="text-[12.5px] font-semibold text-[var(--text-primary)] pt-1.5"
        >
          {renderInline(line.slice(4))}
        </h4>,
      )
    } else if (line.startsWith('## ')) {
      nodes.push(
        <h3
          key={`h2-${keyIdx++}`}
          className="text-[13.5px] font-bold text-[var(--text-primary)] pt-2 pb-0.5"
        >
          {renderInline(line.slice(3))}
        </h3>,
      )
    } else if (line.startsWith('# ')) {
      // Skip top-level title since panel already displays section title
      continue
    } else {
      nodes.push(
        <p key={`p-${keyIdx++}`} className="text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
          {renderInline(line)}
        </p>,
      )
    }
  }
  flushList()

  return <div className={`space-y-2.5 ${className}`}>{nodes}</div>
}
