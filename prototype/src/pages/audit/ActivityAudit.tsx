import { useMemo, useState } from 'react'
import { Card, Col, DatePicker, Input, Row, Segmented, Select, Space, Table, Tag } from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import type { CapabilityKind, Role } from '../../domain/types'
import { ROLES } from '../../domain/types'
import { useAppSelector } from '../../store'
import { Callout, KindChip, PageHead, Tile } from '../../components/common'

export default function ActivityAudit() {
  const activity = useAppSelector((s) => s.activity)
  const approvals = useAppSelector((s) => s.approvals.requests)
  const userAudit = useAppSelector((s) => s.users.audit)

  const [kind, setKind] = useState<CapabilityKind | 'all'>('all')
  const [actorRole, setActorRole] = useState<Role | undefined>()
  const [query, setQuery] = useState('')
  const [range, setRange] = useState<[Dayjs | null, Dayjs | null] | null>(null)

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return activity.filter((a) => {
      if (kind !== 'all' && a.kind !== kind) return false
      if (actorRole && a.role !== actorRole) return false
      if (range?.[0] && dayjs(a.at).isBefore(range[0].startOf('day'))) return false
      if (range?.[1] && dayjs(a.at).isAfter(range[1].endOf('day'))) return false
      if (q && !`${a.actor} ${a.source} ${a.text}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [activity, kind, actorRole, query, range])

  return (
    <>
      <PageHead
        title="Activity & Audit"
        kind="backend"
        subtitle="One append-only trail across every capability. Each entry says which kind of capability produced it — that is how you tell an auto-approved screen save from a workflow stage completing."
      />

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} md={6}>
          <Tile
            label="Entries"
            value={activity.length}
            foot={`${userAudit.length} more in the user log`}
            accent="backend"
          />
        </Col>
        <Col xs={12} md={6}>
          <Tile
            label="From workflows"
            value={activity.filter((a) => a.kind === 'workflow').length}
            foot="Stage completions and returns"
            accent="workflow"
          />
        </Col>
        <Col xs={12} md={6}>
          <Tile
            label="From screens"
            value={activity.filter((a) => a.kind === 'screen').length}
            foot="Saves, some of which raised approvals"
            accent="screen"
          />
        </Col>
        <Col xs={12} md={6}>
          <Tile
            label="Auto-approved"
            value={approvals.filter((a) => a.status === 'Auto-approved').length}
            foot="No rule matched — applied and audited"
            accent="approval"
          />
        </Col>
      </Row>

      <Callout kind="backend" icon="⚙">
        Nothing writes to this log directly. The approval engine, the workflow reducers and the
        screens all emit events; the log is the projection.
      </Callout>

      <Card
        styles={{ body: { padding: 0 } }}
        title={<span className="muted" style={{ fontSize: 13 }}>Row count: {rows.length}</span>}
        extra={
          <Space wrap>
            <Segmented
              value={kind}
              onChange={(v) => setKind(v as CapabilityKind | 'all')}
              options={[
                { value: 'all', label: 'All' },
                { value: 'workflow', label: 'Workflow' },
                { value: 'screen', label: 'Screen' },
                { value: 'backend', label: 'Backend' },
              ]}
            />
            <Select
              allowClear
              placeholder="Role"
              style={{ width: 170 }}
              value={actorRole}
              onChange={setActorRole}
              options={ROLES.map((r) => ({ value: r, label: r }))}
            />
            <DatePicker.RangePicker
              value={range}
              onChange={(v) => setRange(v as [Dayjs | null, Dayjs | null] | null)}
            />
            <Input.Search
              allowClear
              placeholder="Search actor, source or text"
              style={{ width: 240 }}
              onChange={(e) => setQuery(e.target.value)}
            />
          </Space>
        }
      >
        <Table
          rowKey="id"
          size="middle"
          dataSource={rows}
          pagination={{ pageSize: 12, hideOnSinglePage: true }}
          columns={[
            {
              title: 'When',
              dataIndex: 'at',
              width: 150,
              render: (v) => <span className="mono muted">{v}</span>,
            },
            {
              title: 'Kind',
              dataIndex: 'kind',
              width: 120,
              render: (v: CapabilityKind) => <KindChip kind={v} />,
            },
            {
              title: 'Actor',
              width: 190,
              render: (_, a) => (
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{a.actor}</div>
                  <span className="muted" style={{ fontSize: 12 }}>{a.role}</span>
                </div>
              ),
            },
            {
              title: 'Source',
              dataIndex: 'source',
              width: 210,
              render: (v) => <Tag bordered={false}>{v}</Tag>,
            },
            { title: 'What happened', dataIndex: 'text' },
          ]}
        />
      </Card>

      <Card title="Approval trail" style={{ marginTop: 16 }} styles={{ body: { padding: 0 } }}>
        <Table
          rowKey="id"
          size="small"
          pagination={false}
          dataSource={approvals}
          columns={[
            { title: 'Ref', dataIndex: 'id', width: 100, render: (v) => <span className="mono">{v}</span> },
            { title: 'Entity', dataIndex: 'entityLabel', ellipsis: true },
            { title: 'Action', dataIndex: 'action', width: 92 },
            {
              title: 'Raised by',
              width: 190,
              render: (_, a) => (
                <span style={{ fontSize: 12.5 }}>
                  {a.requestedBy} <span className="muted">({a.requestedByRole})</span>
                </span>
              ),
            },
            {
              title: 'Source',
              width: 200,
              render: (_, a) => (
                <Space size={6}>
                  <KindChip kind={a.sourceKind} />
                  <span className="muted" style={{ fontSize: 12 }}>{a.source}</span>
                </Space>
              ),
            },
            {
              title: 'Decisions',
              render: (_, a) =>
                a.decisions.length === 0 ? (
                  <span className="muted">auto-approved — no rule matched</span>
                ) : (
                  <Space size={4} wrap>
                    {a.decisions.map((d) => (
                      <Tag
                        key={d.level}
                        bordered={false}
                        color={
                          d.decision === 'Approved'
                            ? 'green'
                            : d.decision === 'Rejected'
                              ? 'red'
                              : 'default'
                        }
                      >
                        {d.approverRole}
                        {d.decidedBy ? ` · ${d.decidedBy}` : ' · pending'}
                      </Tag>
                    ))}
                  </Space>
                ),
            },
            { title: 'Raised', dataIndex: 'createdAt', width: 150, render: (v) => <span className="mono muted">{v}</span> },
          ]}
        />
      </Card>
    </>
  )
}
