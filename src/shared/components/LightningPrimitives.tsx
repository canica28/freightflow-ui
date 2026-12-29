import { useState } from 'react'
import type { ReactNode } from 'react'

export interface HighlightItem {
  label: string
  value: ReactNode
}

export function RecordHeader({
  icon,
  recordType,
  title,
  actions,
  highlights,
}: {
  icon: string
  recordType: string
  title: string
  actions?: ReactNode
  highlights?: HighlightItem[]
}) {
  return (
    <section className="ff-record-header">
      <div className="ff-record-header-top">
        <div className="ff-record-title-group">
          <span className="ff-record-icon" aria-hidden="true">
            {icon}
          </span>
          <div>
            <div className="ff-muted" style={{ fontSize: 12 }}>
              {recordType}
            </div>
            <h2>{title}</h2>
          </div>
        </div>
        {actions ? <div className="ff-record-actions">{actions}</div> : null}
      </div>
      {highlights && highlights.length > 0 ? (
        <div className="ff-highlights-strip">
          {highlights.map((item) => (
            <div key={item.label} className="ff-highlight-item">
              <span className="ff-highlight-label">{item.label}</span>
              <span>{item.value}</span>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  )
}

export function ChevronPath<T extends string>({
  steps,
  currentStep,
  onSelectStep,
  onAdvance,
  advanceLabel,
  busy = false,
}: {
  steps: readonly T[]
  currentStep: T
  onSelectStep?: (step: T) => void
  onAdvance?: () => void
  advanceLabel?: string
  busy?: boolean
}) {
  const currentIndex = steps.indexOf(currentStep)
  return (
    <div className="ff-chevron-bar" role="region" aria-label="Status path">
      <div className="ff-chevron-steps">
        {steps.map((step, idx) => {
          const state =
            idx < currentIndex ? 'done' : idx === currentIndex ? 'current' : ''
          return (
            <button
              key={step}
              type="button"
              className={`ff-chevron-step ${state}`.trim()}
              disabled={busy || !onSelectStep}
              onClick={() => onSelectStep?.(step)}
            >
              {idx < currentIndex ? `✓ ${step}` : step}
            </button>
          )
        })}
      </div>
      {onAdvance && advanceLabel ? (
        <button
          type="button"
          className="ff-btn-primary"
          style={{ padding: '9px 14px', fontSize: 12 }}
          disabled={busy}
          onClick={onAdvance}
        >
          {advanceLabel}
        </button>
      ) : null}
    </div>
  )
}

export interface TabItem<T extends string> {
  id: T
  label: string
}

export function TabBar<T extends string>({
  tabs,
  activeTab,
  onChange,
}: {
  tabs: TabItem<T>[]
  activeTab: T
  onChange: (id: T) => void
}) {
  return (
    <div className="ff-tabs" role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={activeTab === tab.id}
          className={activeTab === tab.id ? 'ff-tab active' : 'ff-tab'}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}

export function CollapsibleSection({
  title,
  defaultOpen = true,
  children,
}: {
  title: string
  defaultOpen?: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="ff-collapsible">
      <button
        type="button"
        className="ff-collapsible-btn"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span>{open ? '▾' : '▸'}</span>
        <span>{title}</span>
      </button>
      {open ? <div className="ff-collapsible-body">{children}</div> : null}
    </div>
  )
}
