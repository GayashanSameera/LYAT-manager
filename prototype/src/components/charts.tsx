/**
 * Charts for the prototype — no chart library, so the marks follow the house
 * spec exactly: 2px lines, ~10% area wash, ≥8px end markers with a 2px surface
 * ring, bars ≤24px with a 4px rounded data-end and a 2px surface gap between
 * touching fills, hairline recessive grid, text in ink tokens (never the series
 * colour), and a hover layer on every plot.
 *
 * The categorical palette is the Lynear brand hue families re-stepped until it
 * passed the six colour checks (lightness band, chroma floor, CVD ΔE,
 * normal-vision ΔE, contrast ≥ 3:1). Do not hand-edit a slot without re-running
 * the validator.
 */
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Card, Segmented, Table } from 'antd'
import { CHART_PALETTE, COLORS } from '../theme'

export const PALETTE = CHART_PALETTE
const SURFACE = '#FFFFFF'
const GRID = '#F1EEE7'
const AXIS_TEXT = COLORS.muted

/** Container width, so the SVG can be laid out in real pixels rather than scaled. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    ro.observe(el)
    setWidth(el.clientWidth)
    return () => ro.disconnect()
  }, [])
  return [ref, width] as const
}

const compact = (n: number) =>
  Math.abs(n) >= 1e9
    ? `${(n / 1e9).toFixed(1)}B`
    : Math.abs(n) >= 1e6
      ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`
      : Math.abs(n) >= 1e3
        ? `${(n / 1e3).toFixed(0)}K`
        : `${Math.round(n)}`

/**
 * Chart card with the accessibility fallback the house rules ask for: every
 * plot can be read as a table, so no value is gated behind a hover.
 */
export function ChartCard({
  title,
  subtitle,
  extra,
  children,
  tableColumns,
  tableData,
}: {
  title: ReactNode
  subtitle?: ReactNode
  extra?: ReactNode
  children: ReactNode
  tableColumns?: { title: string; dataIndex: string; align?: 'right' }[]
  tableData?: Record<string, unknown>[]
}) {
  const [view, setView] = useState<'chart' | 'data'>('chart')
  return (
    <Card
      title={
        <div>
          <div style={{ fontSize: 14.5, fontWeight: 600 }}>{title}</div>
          {subtitle && (
            <div className="muted" style={{ fontSize: 12, fontWeight: 400, marginTop: 2 }}>
              {subtitle}
            </div>
          )}
        </div>
      }
      extra={
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {extra}
          {tableData && (
            <Segmented
              size="small"
              value={view}
              onChange={(v) => setView(v as 'chart' | 'data')}
              options={[
                { value: 'chart', label: 'Chart' },
                { value: 'data', label: 'Data' },
              ]}
            />
          )}
        </div>
      }
    >
      {view === 'chart' ? (
        children
      ) : (
        <Table
          size="small"
          rowKey={(_, i) => String(i)}
          pagination={false}
          dataSource={tableData}
          columns={tableColumns}
        />
      )}
    </Card>
  )
}

// ---------------------------------------------------------------- area trend
export interface TrendPoint {
  label: string
  value: number
}

/**
 * Single-series trend. One series means no legend box — the card title names
 * what is plotted. A crosshair snaps to the nearest point so the reader aims at
 * a month, not at a 2px line.
 */
export function AreaTrend({
  data,
  height = 210,
  color = PALETTE[0],
  format = (v: number) => compact(v),
}: {
  data: TrendPoint[]
  height?: number
  color?: string
  format?: (v: number) => string
}) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)

  const pad = { top: 14, right: 16, bottom: 26, left: 52 }
  const w = Math.max(width, 260)
  const innerW = w - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom

  const values = data.map((d) => d.value)
  const max = Math.max(...values, 1)
  const min = Math.min(...values, 0)
  // Round the top tick to something clean so the axis reads 0 / 40M / 80M.
  const step = Math.pow(10, Math.floor(Math.log10(max || 1)))
  const top = Math.ceil(max / (step / 2)) * (step / 2)
  const bottom = min >= 0 ? 0 : Math.floor(min / (step / 2)) * (step / 2)

  const x = (i: number) => pad.left + (innerW * i) / Math.max(data.length - 1, 1)
  const y = (v: number) => pad.top + innerH - ((v - bottom) / (top - bottom || 1)) * innerH

  const line = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i)},${y(d.value)}`).join(' ')
  const area = `${line} L${x(data.length - 1)},${pad.top + innerH} L${x(0)},${pad.top + innerH} Z`
  const ticks = [bottom, bottom + (top - bottom) / 2, top]
  const last = data.length - 1
  const active = hover ?? last

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <svg
        width="100%"
        height={height}
        role="img"
        aria-label="Trend over time"
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect()
          const rel = e.clientX - box.left - pad.left
          const i = Math.round((rel / Math.max(innerW, 1)) * (data.length - 1))
          setHover(Math.min(Math.max(i, 0), data.length - 1))
        }}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={pad.left}
              x2={w - pad.right}
              y1={y(t)}
              y2={y(t)}
              stroke={GRID}
              strokeWidth={1}
            />
            <text x={pad.left - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill={AXIS_TEXT}>
              {format(t)}
            </text>
          </g>
        ))}

        <path d={area} fill={color} opacity={0.1} />
        <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

        {data.map((d, i) =>
          i % Math.ceil(data.length / 6) === 0 || i === last ? (
            <text
              key={d.label}
              x={x(i)}
              y={height - 8}
              textAnchor={i === 0 ? 'start' : i === last ? 'end' : 'middle'}
              fontSize={11}
              fill={AXIS_TEXT}
            >
              {d.label}
            </text>
          ) : null,
        )}

        {hover !== null && (
          <line
            x1={x(hover)}
            x2={x(hover)}
            y1={pad.top}
            y2={pad.top + innerH}
            stroke={COLORS.creamBorder}
            strokeWidth={1}
          />
        )}

        {/* End marker, and the hovered point — 8px with a 2px surface ring. */}
        <circle cx={x(active)} cy={y(data[active].value)} r={5} fill={color} stroke={SURFACE} strokeWidth={2} />
      </svg>

      {hover !== null && (
        <div
          className="chart-tip"
          style={{
            left: Math.min(Math.max(x(hover) - 44, 0), Math.max(w - 120, 0)),
            top: Math.max(y(data[hover].value) - 52, 0),
          }}
        >
          <div className="v">{format(data[hover].value)}</div>
          <div className="k">{data[hover].label}</div>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- stacked share
export interface Share {
  label: string
  value: number
}

/**
 * Part-to-whole as a horizontal stacked bar (not a pie): long category names
 * stay readable and the segments share one baseline. A 2px surface gap does the
 * separating between segments — no strokes.
 */
export function StackedShareBar({
  data,
  height = 30,
  format = (v: number) => compact(v),
}: {
  data: Share[]
  height?: number
  format?: (v: number) => string
}) {
  const [hover, setHover] = useState<number | null>(null)
  const total = data.reduce((s, d) => s + d.value, 0) || 1

  return (
    <div>
      <div style={{ display: 'flex', gap: 2, height, position: 'relative' }}>
        {data.map((d, i) => {
          const pct = (d.value / total) * 100
          const color = PALETTE[i % PALETTE.length]
          // Only label inside the segment when the text comfortably fits.
          const inline = pct >= 12
          return (
            <div
              key={d.label}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              title={`${d.label}: ${format(d.value)} (${pct.toFixed(1)}%)`}
              style={{
                width: `${pct}%`,
                background: color,
                opacity: hover === null || hover === i ? 1 : 0.62,
                borderRadius: i === 0 ? '4px 0 0 4px' : i === data.length - 1 ? '0 4px 4px 0' : 0,
                display: 'grid',
                placeItems: 'center',
                transition: 'opacity 0.15s',
                cursor: 'default',
              }}
            >
              {inline && (
                <span style={{ color: '#fff', fontSize: 11.5, fontWeight: 600 }}>
                  {pct.toFixed(0)}%
                </span>
              )}
            </div>
          )
        })}
      </div>

      <div className="chart-legend">
        {data.map((d, i) => (
          <span className="item" key={d.label}>
            <span className="swatch" style={{ background: PALETTE[i % PALETTE.length] }} />
            {d.label}
            <strong style={{ color: COLORS.ink, fontWeight: 600 }}>{format(d.value)}</strong>
          </span>
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- diverging P&L
/**
 * Gain / loss around a zero baseline. This series *means* good-or-bad, so it
 * wears the status tokens rather than a categorical hue, and every bar is
 * labelled — the sign is never carried by colour alone.
 */
export function DivergingBars({
  data,
  format = (v: number) => compact(v),
}: {
  data: { label: string; value: number; hint?: string }[]
  format?: (v: number) => string
}) {
  const max = Math.max(...data.map((d) => Math.abs(d.value)), 1)
  return (
    <div>
      {data.map((d) => {
        const pct = (Math.abs(d.value) / max) * 50
        const up = d.value >= 0
        return (
          <div
            className="bar-row"
            key={d.label}
            title={d.hint ?? `${d.label}: ${format(d.value)}`}
          >
            <span className="cat">{d.label}</span>
            <div className="bar-track" style={{ position: 'relative', background: '#F7F4EC' }}>
              <div
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: 0,
                  bottom: 0,
                  width: 1,
                  background: '#DCD5C4',
                }}
              />
              <div
                className="bar-fill"
                style={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  left: up ? '50%' : `${50 - pct}%`,
                  width: `${Math.max(pct, 0.6)}%`,
                  background: up ? '#16A34A' : '#DC2626',
                  borderRadius: up ? '0 4px 4px 0' : '4px 0 0 4px',
                }}
              />
            </div>
            <span className="val" style={{ color: up ? '#15803D' : '#B91C1C' }}>
              {up ? '+' : ''}
              {format(d.value)}
            </span>
          </div>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------- bars
/**
 * Magnitude comparison. The categories are nominal, so every bar wears the same
 * slot-1 hue — bar length already encodes the value; colouring by value would
 * spend the identity channel twice. Value sits at the tip of each bar.
 */
export function BarSeries({
  data,
  color = PALETTE[0],
  format = (v: number) => compact(v),
}: {
  data: { label: string; value: number; hint?: string }[]
  color?: string
  format?: (v: number) => string
}) {
  const max = Math.max(...data.map((d) => d.value), 1)
  return (
    <div>
      {data.map((d) => (
        <div className="bar-row" key={d.label} title={d.hint ?? `${d.label}: ${format(d.value)}`}>
          <span className="cat">{d.label}</span>
          <div className="bar-track">
            <div
              className="bar-fill"
              style={{ width: `${Math.max((d.value / max) * 100, 1.5)}%`, background: color }}
            />
          </div>
          <span className="val">{format(d.value)}</span>
        </div>
      ))}
    </div>
  )
}
