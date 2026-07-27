import { Tag, Tooltip } from 'antd'
import type { ReactNode } from 'react'
import type { CapabilityKind, EntityStatus, Holding } from '../domain/types'
import { useAppSelector } from '../store'

// ---------------------------------------------------------------- kind chip
const KIND_LABEL: Record<CapabilityKind, string> = {
  workflow: 'Workflow',
  screen: 'Screen',
  backend: 'Backend',
}

const KIND_HINT: Record<CapabilityKind, string> = {
  workflow: 'Multi-step, multi-role, pauses and resumes. State lives in a workflow instance.',
  screen: 'One role, one sitting. Save = done. May still raise an approval.',
  backend: 'Event or schedule driven. No stages — the user only sees a status.',
}

export function KindChip({ kind }: { kind: CapabilityKind }) {
  return (
    <Tooltip title={KIND_HINT[kind]}>
      <span className={`kind kind-${kind}`}>{KIND_LABEL[kind]}</span>
    </Tooltip>
  )
}

// ---------------------------------------------------------------- status tag
const STATUS_COLOR: Record<string, string> = {
  Draft: 'default',
  'Pending Approval': 'purple',
  'Changes Requested': 'red',
  Active: 'green',
  Suspended: 'orange',
  Closed: 'default',
  Inactive: 'default',
  Completed: 'green',
  'In Progress': 'blue',
  'Waiting for Approval': 'purple',
  Complete: 'green',
  'Not started': 'default',
  Rejected: 'red',
  Waiting: 'purple',
  Pending: 'purple',
  Approved: 'green',
  'Auto-approved': 'cyan',
  Open: 'orange',
  Accepted: 'green',
  Released: 'green',
  Settled: 'green',
  'Awaiting Confirmation': 'orange',
  'Pre-matured': 'orange',
  Rolled: 'blue',
  Matured: 'default',
  Received: 'green',
  Missing: 'red',
  Expired: 'orange',
  Queued: 'default',
  Sent: 'blue',
  Acknowledged: 'green',
  Failed: 'red',
  'Not Applicable': 'default',
  Blocked: 'red',
  'Awaiting checker': 'purple',
  Generated: 'green',
  Retrying: 'orange',
}

export function StatusTag({ status }: { status: EntityStatus | string }) {
  return (
    <Tag color={STATUS_COLOR[status] ?? 'default'} style={{ marginInlineEnd: 0 }}>
      {status}
    </Tag>
  )
}

// ---------------------------------------------------------------- page head
export function PageHead({
  title,
  subtitle,
  kind,
  extra,
  tags,
}: {
  title: string
  subtitle?: ReactNode
  kind?: CapabilityKind
  extra?: ReactNode
  tags?: ReactNode
}) {
  return (
    <div className="page-head">
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <h1>{title}</h1>
          {kind && <KindChip kind={kind} />}
          {tags}
        </div>
        {subtitle && <div className="sub">{subtitle}</div>}
      </div>
      {extra && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{extra}</div>}
    </div>
  )
}

// ---------------------------------------------------------------- callout
export function Callout({
  kind,
  children,
  icon = 'ℹ',
}: {
  kind: CapabilityKind | 'approval'
  children: ReactNode
  icon?: string
}) {
  const show = useAppSelector((s) => s.session.showAnnotations)
  if (!show) return null
  return (
    <div className={`callout callout-${kind}`} style={{ marginBottom: 16 }}>
      <span className="ico">{icon}</span>
      <div>{children}</div>
    </div>
  )
}

// ---------------------------------------------------------------- money
export const lkr = (n: number, decimals = 0) =>
  `LKR ${n.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`

/**
 * Market value of a holding. Government securities are held at face value and
 * quoted per 100, so a 36,000,000 face at 98.4 is worth 35,424,000 — not 3.5bn.
 * Every screen that values a holding goes through here.
 */
export function holdingValue(h: Holding, price: 'market' | 'avg' = 'market') {
  const p = price === 'market' ? h.marketPrice : h.avgPrice
  return h.assetClass === 'Government securities'
    ? (h.quantity * p) / 100
    : h.quantity * p
}

export const num = (n: number, decimals = 0) =>
  n.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })

export function Tile({
  label,
  value,
  foot,
  accent,
}: {
  label: string
  value: ReactNode
  foot?: ReactNode
  accent?: 'workflow' | 'screen' | 'approval' | 'backend'
}) {
  return (
    <div className={`tile${accent ? ` accent-${accent}` : ''}`}>
      <div className="label">{label}</div>
      <div className="value">{value}</div>
      {foot && <div className="foot">{foot}</div>}
    </div>
  )
}
