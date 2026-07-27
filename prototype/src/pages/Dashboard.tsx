import { useMemo } from 'react'
import { Card, Col, Empty, List, Progress, Row, Space, Table, Tag, Typography } from 'antd'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRightOutlined } from '@ant-design/icons'
import { useAppSelector } from '../store'
import {
  Callout,
  KindChip,
  PageHead,
  StatusTag,
  Tile,
  holdingValue,
  lkr,
  num,
} from '../components/common'
import { AreaTrend, BarSeries, ChartCard, PALETTE, StackedShareBar } from '../components/charts'
import { seedAumHistory } from '../domain/seed'

const lkrCompact = (n: number) =>
  n >= 1e6 ? `LKR ${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : `LKR ${num(n)}`

export default function Dashboard() {
  const navigate = useNavigate()
  const { role, user } = useAppSelector((s) => s.session)
  const approvals = useAppSelector((s) => s.approvals.requests)
  const onboarding = useAppSelector((s) => s.onboarding)
  const portfolios = useAppSelector((s) => s.portfolios)
  const clients = useAppSelector((s) => s.clients)
  const exceptions = useAppSelector((s) => s.backOffice.exceptions)
  const activity = useAppSelector((s) => s.activity)

  const myQueue = approvals.filter(
    (a) => a.status === 'Pending' && a.decisions[a.currentLevel]?.approverRole === role,
  )
  const openWorkflows = onboarding.filter((o) => o.status !== 'Completed')
  const active = portfolios.filter((p) => p.status === 'Active')
  const aum = active.reduce((sum, p) => sum + p.marketValue, 0)
  const openExceptions = exceptions.filter((e) => e.status === 'Open')

  /** The trend ends on today's live AUM, so the chart and the tile always agree. */
  const trend = useMemo(() => [...seedAumHistory, { label: 'Jul 26', value: aum }], [aum])
  const growth = ((aum - trend[0].value) / trend[0].value) * 100

  /** Holdings rolled up by asset class, plus uninvested cash. */
  const allocation = useMemo(() => {
    const byClass = new Map<string, number>()
    for (const p of active) {
      for (const h of p.holdings) {
        byClass.set(h.assetClass, (byClass.get(h.assetClass) ?? 0) + holdingValue(h))
      }
    }
    const cash = active.reduce((s, p) => s + p.cashBalance, 0)
    if (cash > 0) byClass.set('Cash', cash)
    return [...byClass.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value)
  }, [active])

  const byClient = useMemo(
    () =>
      clients
        .map((c) => ({
          label: c.legalName.replace(/ \(Pvt\) Ltd| PLC/, ''),
          value: portfolios
            .filter((p) => p.clientId === c.id && p.status === 'Active')
            .reduce((s, p) => s + p.marketValue, 0),
        }))
        .filter((r) => r.value > 0)
        .sort((a, b) => b.value - a.value),
    [clients, portfolios],
  )

  return (
    <>
      <PageHead
        title={`Good morning, ${user.split(' ').slice(-1)[0]}`}
        subtitle={
          <>
            Acting as <strong>{role}</strong>. Pending actions, approvals and workflow
            progress are filtered to this role — switch roles in the header to see the
            maker-checker split.
          </>
        }
      />

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} md={6}>
          <Tile
            label="Assets under management"
            value={lkr(aum)}
            foot={`${active.length} active portfolios · ${growth >= 0 ? '+' : ''}${growth.toFixed(1)}% over 12 months`}
            accent="workflow"
          />
        </Col>
        <Col xs={12} md={6}>
          <Tile
            label="Awaiting my approval"
            value={myQueue.length}
            foot={`${approvals.filter((a) => a.status === 'Pending').length} pending across all roles`}
            accent="approval"
          />
        </Col>
        <Col xs={12} md={6}>
          <Tile
            label="Workflows in flight"
            value={openWorkflows.length}
            foot="Onboarding instances not yet complete"
            accent="screen"
          />
        </Col>
        <Col xs={12} md={6}>
          <Tile
            label="Open recon exceptions"
            value={openExceptions.length}
            foot="Blocking portfolio valuation sign-off"
            accent="backend"
          />
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={24} lg={14}>
          <ChartCard
            title="Assets under management"
            subtitle="Month-end market value across active portfolios, LKR"
            tableColumns={[
              { title: 'Month', dataIndex: 'label' },
              { title: 'AUM (LKR)', dataIndex: 'value', align: 'right' },
            ]}
            tableData={trend.map((t) => ({ label: t.label, value: num(t.value) }))}
          >
            <AreaTrend data={trend} format={lkrCompact} />
          </ChartCard>
        </Col>

        <Col xs={24} lg={10}>
          <ChartCard
            title="Asset allocation"
            subtitle="Holdings and cash by asset class, all active portfolios"
            tableColumns={[
              { title: 'Asset class', dataIndex: 'label' },
              { title: 'Value (LKR)', dataIndex: 'value', align: 'right' },
              { title: 'Share', dataIndex: 'share', align: 'right' },
            ]}
            tableData={allocation.map((a) => ({
              label: a.label,
              value: num(a.value),
              share: `${((a.value / (aum || 1)) * 100).toFixed(1)}%`,
            }))}
          >
            <StackedShareBar data={allocation} format={lkrCompact} />
            <div className="section-title" style={{ marginTop: 22 }}>
              Market value by client
            </div>
            <BarSeries data={byClient} color={PALETTE[0]} format={lkrCompact} />
          </ChartCard>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <Card
            title={
              <Space>
                My approval queue <KindChip kind="screen" />
              </Space>
            }
            extra={<Link to="/approvals">Open queue <ArrowRightOutlined /></Link>}
            styles={{ body: { padding: myQueue.length ? 0 : 24 } }}
          >
            {myQueue.length === 0 ? (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={`Nothing routed to ${role} right now — switch role to see other queues`}
              />
            ) : (
              <Table
                size="small"
                rowKey="id"
                pagination={false}
                dataSource={myQueue}
                onRow={() => ({ className: 'clickable', onClick: () => navigate('/approvals') })}
                columns={[
                  { title: 'Ref', dataIndex: 'id', width: 96, render: (v) => <span className="mono">{v}</span> },
                  { title: 'Entity', dataIndex: 'entityLabel', ellipsis: true },
                  { title: 'Action', dataIndex: 'action', width: 92 },
                  {
                    title: 'Source',
                    dataIndex: 'source',
                    width: 210,
                    render: (v, r) => (
                      <Space size={6}>
                        <KindChip kind={r.sourceKind} />
                        <span className="muted" style={{ fontSize: 12 }}>{v}</span>
                      </Space>
                    ),
                  },
                ]}
              />
            )}
          </Card>

          <Card
            title={
              <Space>
                Workflows in flight <KindChip kind="workflow" />
              </Space>
            }
            style={{ marginTop: 16 }}
          >
            <List
              dataSource={onboarding}
              renderItem={(o) => {
                const done = o.stages.filter((s) => s.status === 'Complete').length
                return (
                  <List.Item
                    actions={[
                      <Link key="open" to={`/onboarding/${o.id}`}>
                        Resume
                      </Link>,
                    ]}
                  >
                    <List.Item.Meta
                      title={
                        <Space>
                          <span className="mono">{o.id}</span>
                          <span>{o.clientName}</span>
                          <StatusTag status={o.status} />
                        </Space>
                      }
                      description={
                        <div style={{ maxWidth: 460 }}>
                          <Progress
                            percent={Math.round((done / o.stages.length) * 100)}
                            size="small"
                            strokeColor="#E6AE00"
                            format={() => `${done}/${o.stages.length} stages`}
                          />
                          <span className="muted" style={{ fontSize: 12 }}>
                            Current: {o.stages[o.currentStage]?.title} ·{' '}
                            {o.stages[o.currentStage]?.role}
                          </span>
                        </div>
                      }
                    />
                  </List.Item>
                )
              }}
            />
          </Card>
        </Col>

        <Col xs={24} lg={10}>
          <Callout kind="approval" icon="⚖">
            <strong>Approvals are not a workflow you open.</strong> Every row in the queue was
            raised by a screen or a workflow stage calling the approval engine. The engine
            evaluates rules held as data, then either routes to a checker or auto-approves.
          </Callout>

          <Card title="Clients" size="small" style={{ marginBottom: 16, marginTop: 16 }}>
            <Table
              size="small"
              rowKey="id"
              pagination={false}
              dataSource={clients}
              onRow={(r) => ({
                className: 'clickable',
                onClick: () => navigate(`/clients/${r.id}`),
              })}
              columns={[
                { title: 'Code', dataIndex: 'clientCode', width: 86, render: (v) => <span className="mono">{v}</span> },
                { title: 'Client', dataIndex: 'legalName', ellipsis: true },
                {
                  title: 'Onboarding',
                  dataIndex: 'onboardingStatus',
                  width: 116,
                  render: (v) => <StatusTag status={v} />,
                },
              ]}
            />
          </Card>

          <Card title="Recent activity" size="small">
            <List
              size="small"
              dataSource={activity.slice(0, 7)}
              renderItem={(a) => (
                <List.Item>
                  <Space direction="vertical" size={2} style={{ width: '100%' }}>
                    <Space size={6} wrap>
                      <KindChip kind={a.kind} />
                      <Typography.Text strong style={{ fontSize: 13 }}>
                        {a.actor}
                      </Typography.Text>
                      <Tag bordered={false} style={{ fontSize: 11 }}>
                        {a.source}
                      </Tag>
                    </Space>
                    <span style={{ fontSize: 12.5 }}>{a.text}</span>
                    <span className="muted" style={{ fontSize: 11.5 }}>
                      {a.at}
                    </span>
                  </Space>
                </List.Item>
              )}
            />
          </Card>
        </Col>
      </Row>
    </>
  )
}
