import { Card, Col, Empty, Row, Space, Table, Tag } from 'antd'
import dayjs from 'dayjs'
import type { FiDeal, Portfolio } from '../../domain/types'
import { useAppSelector } from '../../store'
import { StatusTag, Tile, holdingValue, lkr, num } from '../../components/common'
import { StackedShareBar } from '../../components/charts'

/** Interest earned so far and at maturity — the numbers a client asks about an FD. */
export function fiEconomics(d: FiDeal) {
  const tenorDays = dayjs(d.maturityDate).diff(dayjs(d.tradeDate), 'day')
  const elapsed = Math.max(
    Math.min(dayjs().diff(dayjs(d.tradeDate), 'day'), tenorDays),
    0,
  )
  const interestAtMaturity = (d.faceValue * d.rate * tenorDays) / 36500
  const interestAccrued = (d.faceValue * d.rate * elapsed) / 36500
  return {
    tenorDays,
    elapsed,
    interestAccrued,
    interestAtMaturity,
    maturityValue: d.faceValue + interestAtMaturity,
    daysToMaturity: dayjs(d.maturityDate).diff(dayjs(), 'day'),
  }
}

/**
 * Everything a client owns, by portfolio: which companies, how many shares, at
 * what price, worth what today — and for every deposit or bill, how much was
 * invested, at what rate, and what it returns.
 */
export default function ClientInvestments({ clientId }: { clientId: string }) {
  const portfolios = useAppSelector((s) => s.portfolios.filter((p) => p.clientId === clientId))
  const strategies = useAppSelector((s) => s.strategies)
  const deals = useAppSelector((s) => s.fixedIncome)
  const marketData = useAppSelector((s) => s.master.marketData)
  const equityDeals = useAppSelector((s) => s.trading.deals)

  if (portfolios.length === 0) {
    return <Empty description="No portfolio for this client yet" />
  }

  const equityValue = portfolios.reduce(
    (s, p) =>
      s +
      p.holdings
        .filter((h) => h.assetClass === 'Listed equity')
        .reduce((t, h) => t + holdingValue(h), 0),
    0,
  )
  const govValue = portfolios.reduce(
    (s, p) =>
      s +
      p.holdings
        .filter((h) => h.assetClass !== 'Listed equity')
        .reduce((t, h) => t + holdingValue(h), 0),
    0,
  )
  const fiDeals = deals.filter((d) => portfolios.some((p) => p.id === d.portfolioId))
  const cash = portfolios.reduce((s, p) => s + p.cashBalance, 0)
  const realised = portfolios.reduce((s, p) => s + (p.realisedPnl ?? 0), 0)
  // Deals are the detail behind the fixed income positions, not extra money —
  // valuing both would count the same rupees twice.
  const total = equityValue + govValue + cash

  const mix = [
    { label: 'Listed equity', value: equityValue },
    { label: 'Government securities', value: govValue },
    { label: 'Cash', value: cash },
  ].filter((m) => m.value > 0)

  return (
    <>
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} md={6}>
          <Tile label="Total invested value" value={lkr(total)} foot={`${portfolios.length} portfolio(s)`} accent="workflow" />
        </Col>
        <Col xs={12} md={6}>
          <Tile label="Equity" value={lkr(equityValue)} foot={`${portfolios.reduce((s, p) => s + p.holdings.filter((h) => h.assetClass === 'Listed equity').length, 0)} position(s)`} accent="screen" />
        </Col>
        <Col xs={12} md={6}>
          <Tile
            label="Fixed income & deposits"
            value={lkr(govValue)}
            foot={`${fiDeals.length} deal(s) behind these positions`}
            accent="backend"
          />
        </Col>
        <Col xs={12} md={6}>
          <Tile
            label="Realised P&L"
            value={lkr(realised)}
            foot="Booked on executed sells"
            accent="approval"
          />
        </Col>
      </Row>

      <Card title="What the money is in" style={{ marginBottom: 16 }}>
        <StackedShareBar data={mix} format={(v) => lkr(v)} />
      </Card>

      {portfolios.map((p) => (
        <PortfolioBlock
          key={p.id}
          portfolio={p}
          strategyName={strategies.find((s) => s.id === p.strategyId)?.name}
          deals={deals.filter((d) => d.portfolioId === p.id)}
          equityDeals={equityDeals.filter((d) => d.portfolioId === p.id)}
          priceOf={(instrument) =>
            marketData.find((m) => m.instrument === instrument)?.price
          }
        />
      ))}
    </>
  )
}

function PortfolioBlock({
  portfolio,
  strategyName,
  deals,
  equityDeals,
  priceOf,
}: {
  portfolio: Portfolio
  strategyName?: string
  deals: FiDeal[]
  equityDeals: { id: string; instrument: string; status: string; side: string }[]
  priceOf: (instrument: string) => number | undefined
}) {
  const equity = portfolio.holdings.filter((h) => h.assetClass === 'Listed equity')
  const gov = portfolio.holdings.filter((h) => h.assetClass !== 'Listed equity')
  const portfolioValue =
    portfolio.holdings.reduce((s, h) => s + holdingValue(h), 0) + portfolio.cashBalance

  return (
    <Card
      title={
        <Space wrap>
          <span className="mono">{portfolio.code}</span>
          <span>{portfolio.name}</span>
          <StatusTag status={portfolio.status} />
        </Space>
      }
      extra={
        <Space size={14} wrap>
          <span className="muted" style={{ fontSize: 12.5 }}>
            {strategyName ?? 'No strategy'} · {portfolio.accountType}
          </span>
          <strong>{lkr(portfolioValue)}</strong>
        </Space>
      }
      style={{ marginBottom: 16 }}
    >
      <div className="section-title">Shares owned</div>
      <Table
        rowKey="instrument"
        size="small"
        pagination={false}
        dataSource={equity}
        locale={{ emptyText: 'No listed equity in this portfolio' }}
        columns={[
          {
            title: 'Company',
            dataIndex: 'instrument',
            render: (v) => (
              <Space size={6}>
                <span className="mono" style={{ fontWeight: 600 }}>{v}</span>
                {equityDeals.some((d) => d.instrument === v && d.status === 'Instruction_Sent') && (
                  <Tag color="gold" bordered={false} style={{ fontSize: 11 }}>
                    deal in flight
                  </Tag>
                )}
              </Space>
            ),
          },
          {
            title: 'Shares',
            dataIndex: 'quantity',
            align: 'right',
            render: (v) => <span className="mono">{num(v)}</span>,
          },
          {
            title: 'Avg cost / share',
            dataIndex: 'avgPrice',
            align: 'right',
            render: (v) => <span className="mono">{num(v, 2)}</span>,
          },
          {
            title: 'Market price',
            align: 'right',
            render: (_, h) => (
              <span className="mono">{num(priceOf(h.instrument) ?? h.marketPrice, 2)}</span>
            ),
          },
          {
            title: 'Invested',
            align: 'right',
            render: (_, h) => <span className="mono">{num(h.quantity * h.avgPrice)}</span>,
          },
          {
            title: 'Market value',
            align: 'right',
            render: (_, h) => <span className="mono">{num(holdingValue(h))}</span>,
          },
          {
            title: 'Gain / loss',
            align: 'right',
            render: (_, h) => {
              const g = holdingValue(h) - h.quantity * h.avgPrice
              return (
                <span className="mono" style={{ color: g >= 0 ? '#15803D' : '#B91C1C' }}>
                  {g >= 0 ? '+' : ''}
                  {num(g)}
                </span>
              )
            },
          },
          {
            title: 'Return',
            width: 90,
            align: 'right',
            render: (_, h) => {
              const invested = h.quantity * h.avgPrice
              const g = invested ? ((holdingValue(h) - invested) / invested) * 100 : 0
              return (
                <span style={{ color: g >= 0 ? '#15803D' : '#B91C1C', fontWeight: 600 }}>
                  {g >= 0 ? '+' : ''}
                  {g.toFixed(2)}%
                </span>
              )
            },
          },
        ]}
      />

      <div className="section-title" style={{ marginTop: 22 }}>
        Deposits, bills & bonds — the deals behind the fixed income positions
      </div>
      <Table
        rowKey="id"
        size="small"
        pagination={false}
        dataSource={deals}
        locale={{ emptyText: 'No fixed income deals in this portfolio' }}
        columns={[
          {
            title: 'Deal',
            render: (_, d) => (
              <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>{d.instrument}</div>
                <span className="mono muted">{d.id}</span>
              </div>
            ),
          },
          { title: 'Counterparty', dataIndex: 'counterparty', responsive: ['lg'] },
          {
            title: 'Invested amount',
            dataIndex: 'faceValue',
            align: 'right',
            render: (v) => <span className="mono">{num(v)}</span>,
          },
          {
            title: 'Rate',
            dataIndex: 'rate',
            width: 80,
            align: 'right',
            render: (v) => <span className="mono">{v}%</span>,
          },
          {
            title: 'Tenor',
            width: 90,
            align: 'right',
            render: (_, d) => <span className="mono">{fiEconomics(d).tenorDays}d</span>,
          },
          {
            title: 'Interest earned',
            align: 'right',
            render: (_, d) => (
              <span className="mono" style={{ color: '#15803D' }}>
                +{num(fiEconomics(d).interestAccrued)}
              </span>
            ),
          },
          {
            title: 'At maturity',
            align: 'right',
            render: (_, d) => (
              <div>
                <div className="mono">{num(fiEconomics(d).maturityValue)}</div>
                <span className="muted" style={{ fontSize: 11.5 }}>
                  +{num(fiEconomics(d).interestAtMaturity)} interest
                </span>
              </div>
            ),
          },
          {
            title: 'Matures',
            width: 130,
            render: (_, d) => (
              <div>
                <div style={{ fontSize: 12.5 }}>{d.maturityDate}</div>
                <span className="muted" style={{ fontSize: 11.5 }}>
                  {fiEconomics(d).daysToMaturity >= 0
                    ? `in ${fiEconomics(d).daysToMaturity} days`
                    : 'matured'}
                </span>
              </div>
            ),
          },
          {
            title: 'Status',
            dataIndex: 'status',
            width: 150,
            render: (v) => <StatusTag status={v} />,
          },
        ]}
      />

      {gov.length > 0 && (
        <>
          <div className="section-title" style={{ marginTop: 22 }}>
            Government securities held directly
          </div>
          <Table
            rowKey="instrument"
            size="small"
            pagination={false}
            dataSource={gov}
            columns={[
              { title: 'Security', dataIndex: 'instrument' },
              {
                title: 'Face value',
                dataIndex: 'quantity',
                align: 'right',
                render: (v) => <span className="mono">{num(v)}</span>,
              },
              {
                title: 'Cost per 100',
                dataIndex: 'avgPrice',
                align: 'right',
                render: (v) => <span className="mono">{num(v, 2)}</span>,
              },
              {
                title: 'Price per 100',
                dataIndex: 'marketPrice',
                align: 'right',
                render: (v) => <span className="mono">{num(v, 2)}</span>,
              },
              {
                title: 'Invested',
                align: 'right',
                render: (_, h) => <span className="mono">{num((h.quantity * h.avgPrice) / 100)}</span>,
              },
              {
                title: 'Market value',
                align: 'right',
                render: (_, h) => <span className="mono">{num(holdingValue(h))}</span>,
              },
              {
                title: 'Gain / loss',
                align: 'right',
                render: (_, h) => {
                  const g = holdingValue(h) - (h.quantity * h.avgPrice) / 100
                  return (
                    <span className="mono" style={{ color: g >= 0 ? '#15803D' : '#B91C1C' }}>
                      {g >= 0 ? '+' : ''}
                      {num(g)}
                    </span>
                  )
                },
              },
            ]}
          />
        </>
      )}

      <Row gutter={16} style={{ marginTop: 18 }}>
        <Col xs={12} md={6}>
          <Tile label="Cash" value={lkr(portfolio.cashBalance)} foot="Uninvested, ready to deploy" />
        </Col>
        <Col xs={12} md={6}>
          <Tile
            label="Realised P&L"
            value={lkr(portfolio.realisedPnl ?? 0)}
            foot="From executed sells"
          />
        </Col>
        <Col xs={12} md={6}>
          <Tile label="Opening cash" value={lkr(portfolio.openingCash)} foot="Since inception" />
        </Col>
        <Col xs={12} md={6}>
          <Tile
            label="Valuation"
            value={portfolio.valuationFrequency}
            foot={`Activated ${portfolio.activationDate ?? '—'}`}
          />
        </Col>
      </Row>
    </Card>
  )
}
