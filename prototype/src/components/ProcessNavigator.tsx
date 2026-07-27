import { Progress, Tooltip } from 'antd'
import type { OnboardingStage } from '../domain/types'

/**
 * The Process Navigator called for in the plan: shows where the user is, what is
 * left, and which stages are handled on a screen rather than inside the workflow.
 */
export function ProcessNavigator({
  stages,
  current,
  onSelect,
}: {
  stages: OnboardingStage[]
  current: number
  onSelect: (index: number) => void
}) {
  const done = stages.filter((s) => s.status === 'Complete').length
  const pct = Math.round((done / stages.length) * 100)

  return (
    <div>
      <div className="section-title">Process navigator</div>
      <div style={{ marginBottom: 14 }}>
        <Progress
          percent={pct}
          size="small"
          strokeColor={{ from: '#E6AE00', to: '#B58800' }}
          format={() => `${done}/${stages.length}`}
        />
      </div>
      <div className="stage-nav">
        {stages.map((s, i) => {
          const cls = [
            'stage-item',
            i === current ? 'active' : '',
            s.status === 'Complete' ? 'done' : '',
            s.status === 'In Progress' && i === current ? 'current' : '',
            s.status === 'Rejected' ? 'rejected' : '',
          ]
            .filter(Boolean)
            .join(' ')
          return (
            <div key={s.key} className={cls} onClick={() => onSelect(i)}>
              <span className="idx">{s.status === 'Complete' ? '✓' : i + 1}</span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="t">
                  {s.title}{' '}
                  {s.kind === 'screen' && (
                    <Tooltip title="Handled on a dedicated screen — the workflow only consumes the result">
                      <span className="kind kind-screen" style={{ fontSize: 9.5, padding: '0 6px' }}>
                        screen
                      </span>
                    </Tooltip>
                  )}
                </div>
                <div className="r">
                  {s.role}
                  {s.status === 'Complete'
                    ? ' · done'
                    : s.status === 'Rejected'
                      ? ' · returned'
                      : s.completion
                        ? ` · ${s.completion}%`
                        : ''}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
