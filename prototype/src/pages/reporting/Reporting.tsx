import { useState } from 'react'
import {
  App,
  Button,
  Card,
  Col,
  DatePicker,
  Empty,
  List,
  Row,
  Select,
  Space,
  Table,
  Tag,
} from 'antd'
import { DownloadOutlined, FileTextOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { useAppDispatch, useAppSelector } from '../../store'
import { activityLogged } from '../../store/entitiesSlice'
import { Callout, PageHead, holdingValue, lkr, num } from '../../components/common'

type ReportKey =
  | 'valuation'
  | 'transactions'
  | 'cash'
  | 'fiMaturity'
  | 'dealEntry'
  | 'feeStatement'

const CATALOGUE: { key: ReportKey; title: string; desc: string; owner: string }[] = [
  { key: 'valuation', title: 'Portfolio valuation', desc: 'Holdings, cost, market value and unrealised P&L per portfolio', owner: 'Back Office' },
  { key: 'transactions', title: 'Transaction report', desc: 'Every booked trade in the period, by portfolio', owner: 'Back Office' },
  { key: 'cash', title: 'Cash report', desc: 'Opening and closing cash, movements and pending settlements', owner: 'Operations' },
  { key: 'fiMaturity', title: 'FI maturity report', desc: 'Deals maturing in the window with roll / redeem decisions due', owner: 'Front Office' },
  { key: 'dealEntry', title: 'Deal entry report', desc: 'Fixed income deals entered in the period with rates and tenors', owner: 'Front Office' },
  { key: 'feeStatement', title: 'Fee & WHT statement', desc: 'Management fee accrual and withholding tax per portfolio', owner: 'Operations' },
]

export default function Reporting() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const { role, user } = useAppSelector((s) => s.session)
  const portfolios = useAppSelector((s) => s.portfolios)
  const clients = useAppSelector((s) => s.clients)
  const deals = useAppSelector((s) => s.fixedIncome)
  const fees = useAppSelector((s) => s.master.fees)

  const [report, setReport] = useState<ReportKey>('valuation')
  const [portfolioId, setPortfolioId] = useState<string | undefined>()
  const [range, setRange] = useState<[dayjs.Dayjs, dayjs.Dayjs]>([
    dayjs().startOf('month'),
    dayjs(),
  ])
  const [generated, setGenerated] = useState<ReportKey | undefined>('valuation')

  const scope = portfolioId ? portfolios.filter((p) => p.id === portfolioId) : portfolios
  const meta = CATALOGUE.find((c) => c.key === report)!

  function generate() {
    setGenerated(report)
    dispatch(
      activityLogged({
        actor: user,
        role,
        kind: 'screen',
        source: 'Reporting',
        text: `Generated "${meta.title}" for ${range[0].format('YYYY-MM-DD')} → ${range[1].format('YYYY-MM-DD')}`,
      }),
    )
    message.success(`${meta.title} generated`)
  }

  const body = () => {
    switch (generated) {
      case 'valuation':
        return (
          <Table
            rowKey={(r) => `${r.code}-${r.instrument}`}
            size="small"
            pagination={false}
            dataSource={scope.flatMap((p) =>
              p.holdings.map((h) => ({
                code: p.code,
                client: clients.find((c) => c.id === p.clientId)?.legalName ?? '—',
                instrument: h.instrument,
                quantity: h.quantity,
                cost: holdingValue(h, 'avg'),
                value: holdingValue(h),
              })),
            )}
            summary={(rows) => {
              const value = rows.reduce((s, r) => s + r.value, 0)
              const cost = rows.reduce((s, r) => s + r.cost, 0)
              return (
                <Table.Summary.Row>
                  <Table.Summary.Cell index={0} colSpan={4}>
                    <strong>Total</strong>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={4} align="right">
                    <span className="mono">{num(cost)}</span>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={5} align="right">
                    <span className="mono">{num(value)}</span>
                  </Table.Summary.Cell>
                  <Table.Summary.Cell index={6} align="right">
                    <span className="mono" style={{ color: value >= cost ? '#16A34A' : '#DC2626' }}>
                      {num(value - cost)}
                    </span>
                  </Table.Summary.Cell>
                </Table.Summary.Row>
              )
            }}
            columns={[
              { title: 'Portfolio', dataIndex: 'code', render: (v) => <span className="mono">{v}</span> },
              { title: 'Client', dataIndex: 'client', responsive: ['lg'] },
              { title: 'Instrument', dataIndex: 'instrument' },
              {
                title: 'Quantity',
                dataIndex: 'quantity',
                align: 'right',
                render: (v) => <span className="mono">{num(v)}</span>,
              },
              {
                title: 'Cost',
                dataIndex: 'cost',
                align: 'right',
                render: (v) => <span className="mono">{num(v)}</span>,
              },
              {
                title: 'Market value',
                dataIndex: 'value',
                align: 'right',
                render: (v) => <span className="mono">{num(v)}</span>,
              },
              {
                title: 'Unrealised',
                align: 'right',
                render: (_, r) => (
                  <span className="mono" style={{ color: r.value >= r.cost ? '#16A34A' : '#DC2626' }}>
                    {num(r.value - r.cost)}
                  </span>
                ),
              },
            ]}
          />
        )

      case 'cash':
        return (
          <Table
            rowKey="id"
            size="small"
            pagination={false}
            dataSource={scope}
            columns={[
              { title: 'Portfolio', dataIndex: 'code', render: (v) => <span className="mono">{v}</span> },
              {
                title: 'Opening cash',
                dataIndex: 'openingCash',
                align: 'right',
                render: (v) => <span className="mono">{num(v)}</span>,
              },
              {
                title: 'Invested',
                align: 'right',
                render: (_, p) => <span className="mono">{num(p.marketValue - p.cashBalance)}</span>,
              },
              {
                title: 'Closing cash',
                dataIndex: 'cashBalance',
                align: 'right',
                render: (v) => <span className="mono">{num(v)}</span>,
              },
              { title: 'Valuation', dataIndex: 'valuationFrequency', width: 120 },
            ]}
          />
        )

      case 'fiMaturity':
      case 'dealEntry':
        return (
          <Table
            rowKey="id"
            size="small"
            pagination={false}
            dataSource={deals}
            columns={[
              { title: 'Deal', dataIndex: 'id', render: (v) => <span className="mono">{v}</span> },
              { title: 'Instrument', dataIndex: 'instrument' },
              { title: 'Counterparty', dataIndex: 'counterparty', responsive: ['lg'] },
              {
                title: 'Face value',
                dataIndex: 'faceValue',
                align: 'right',
                render: (v) => <span className="mono">{num(v)}</span>,
              },
              { title: 'Rate', dataIndex: 'rate', align: 'right', render: (v) => `${v}%` },
              { title: 'Trade', dataIndex: 'tradeDate', width: 120 },
              { title: 'Maturity', dataIndex: 'maturityDate', width: 120 },
              {
                title: 'Days to maturity',
                width: 150,
                align: 'right',
                render: (_, d) => dayjs(d.maturityDate).diff(dayjs(), 'day'),
              },
            ]}
          />
        )

      case 'feeStatement':
        return (
          <Table
            rowKey="id"
            size="small"
            pagination={false}
            dataSource={scope}
            columns={[
              { title: 'Portfolio', dataIndex: 'code', render: (v) => <span className="mono">{v}</span> },
              {
                title: 'Market value',
                dataIndex: 'marketValue',
                align: 'right',
                render: (v) => <span className="mono">{num(v)}</span>,
              },
              {
                title: 'Fee rate',
                align: 'right',
                width: 110,
                render: () => `${fees[0]?.ratePct ?? 0}%`,
              },
              {
                title: 'Quarterly accrual',
                align: 'right',
                render: (_, p) => (
                  <span className="mono">{num((p.marketValue * (fees[0]?.ratePct ?? 0)) / 400)}</span>
                ),
              },
              {
                title: 'WHT',
                align: 'right',
                render: (_, p) => (
                  <span className="mono">
                    {num(
                      ((p.marketValue * (fees[0]?.ratePct ?? 0)) / 400) *
                        ((fees[0]?.whtPct ?? 0) / 100),
                    )}
                  </span>
                ),
              },
            ]}
          />
        )

      case 'transactions':
        return (
          <Table
            rowKey={(r) => `${r.code}-${r.instrument}`}
            size="small"
            pagination={false}
            dataSource={scope.flatMap((p) =>
              p.holdings.map((h) => ({
                code: p.code,
                instrument: h.instrument,
                side: 'BUY',
                quantity: h.quantity,
                price: h.avgPrice,
                value: holdingValue(h, 'avg'),
              })),
            )}
            columns={[
              { title: 'Portfolio', dataIndex: 'code', render: (v) => <span className="mono">{v}</span> },
              { title: 'Instrument', dataIndex: 'instrument' },
              {
                title: 'Side',
                dataIndex: 'side',
                width: 80,
                render: (v) => <Tag color="green" bordered={false}>{v}</Tag>,
              },
              {
                title: 'Quantity',
                dataIndex: 'quantity',
                align: 'right',
                render: (v) => <span className="mono">{num(v)}</span>,
              },
              {
                title: 'Price',
                dataIndex: 'price',
                align: 'right',
                render: (v) => <span className="mono">{num(v, 2)}</span>,
              },
              {
                title: 'Value',
                dataIndex: 'value',
                align: 'right',
                render: (v) => <span className="mono">{num(v)}</span>,
              },
            ]}
          />
        )

      default:
        return <Empty description="Pick a report and generate it" />
    }
  }

  return (
    <>
      <PageHead
        title="Reporting"
        kind="screen"
        subtitle="Pick a report, set the scope, generate. Nothing here waits on anyone — which is exactly why it is a screen and not a workflow."
        extra={
          <Button
            icon={<DownloadOutlined />}
            onClick={() => message.success('Export queued — PDF and XLSX delivered by email')}
          >
            Export
          </Button>
        }
      />

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={7}>
          <Card title="Report catalogue" size="small" styles={{ body: { padding: 0 } }}>
            <List
              dataSource={CATALOGUE}
              renderItem={(c) => (
                <List.Item
                  className="clickable"
                  style={{
                    padding: '12px 16px',
                    background: c.key === report ? '#EEF2FF' : undefined,
                  }}
                  onClick={() => setReport(c.key)}
                >
                  <List.Item.Meta
                    avatar={<FileTextOutlined style={{ fontSize: 18, color: '#937A47' }} />}
                    title={<span style={{ fontSize: 13.5 }}>{c.title}</span>}
                    description={
                      <span className="muted" style={{ fontSize: 12 }}>
                        {c.desc}
                      </span>
                    }
                  />
                </List.Item>
              )}
            />
          </Card>
        </Col>

        <Col xs={24} lg={17}>
          <Card size="small" style={{ marginBottom: 16 }}>
            <Space wrap size={12}>
              <Select
                allowClear
                placeholder="All portfolios"
                style={{ width: 260 }}
                value={portfolioId}
                onChange={setPortfolioId}
                options={portfolios.map((p) => ({ value: p.id, label: `${p.code} — ${p.name}` }))}
              />
              <DatePicker.RangePicker
                value={range}
                onChange={(v) => v && setRange(v as [dayjs.Dayjs, dayjs.Dayjs])}
              />
              <Button type="primary" onClick={generate}>
                Generate
              </Button>
              <span className="muted" style={{ fontSize: 12.5 }}>
                Owner: {meta.owner}
              </span>
            </Space>
          </Card>

          <Callout kind="screen" icon="📊">
            Reports read the same records the workflows wrote. Nothing is recalculated here — a
            valuation that disagrees with the reconciliation means the reconciliation has not
            rolled yet.
          </Callout>

          <Card
            title={CATALOGUE.find((c) => c.key === generated)?.title ?? 'Report'}
            extra={
              <span className="muted" style={{ fontSize: 12.5 }}>
                {range[0].format('DD MMM YYYY')} → {range[1].format('DD MMM YYYY')} ·{' '}
                {scope.length} portfolio(s) · AUM{' '}
                {lkr(scope.reduce((s, p) => s + p.marketValue, 0))}
              </span>
            }
            styles={{ body: { padding: 0 } }}
          >
            {body()}
          </Card>
        </Col>
      </Row>
    </>
  )
}
