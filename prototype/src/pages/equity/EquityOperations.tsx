import { useState } from 'react'
import {
  Alert,
  App,
  Button,
  Card,
  Col,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
} from 'antd'
import { PlusOutlined, SwapOutlined, ThunderboltOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import type { CashSwitch, DayEndRun, MarketHoliday, SettlementCycle } from '../../domain/types'
import { useAppDispatch, useAppSelector } from '../../store'
import {
  cashSwitched,
  cycleFor,
  cycleSet,
  dayEndRun,
  holidayAdded,
  settlementDate,
} from '../../store/equitySlice'
import { portfolioPatched, priceUpdated } from '../../store/entitiesSlice'
import { Callout, PageHead, StatusTag, Tile, lkr, num } from '../../components/common'

/**
 * The operational half of the equity front office: the market data the
 * calculations rest on (EFO-30), the settlement cycles that decide when cash is
 * needed (EFO-31), the day-end net settlement that produces tomorrow's opening
 * cash (EFO-32), and moving idle cash between books (EFO-33).
 */
export default function EquityOperations() {
  return (
    <>
      <PageHead
        title="Equity Operations"
        kind="screen"
        subtitle="Market data, settlement cycles, the day-end net settlement, and cash movement between the fixed income and equity books."
      />
      <Tabs
        items={[
          { key: 'md', label: 'Market data', children: <MarketDataTab /> },
          { key: 'cycles', label: 'Settlement cycles', children: <CyclesTab /> },
          { key: 'dayend', label: 'Day end', children: <DayEndTab /> },
          { key: 'switch', label: 'Cash switch', children: <SwitchTab /> },
        ]}
      />
    </>
  )
}

// ---------------------------------------------------------------- EFO-30
function MarketDataTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const marketData = useAppSelector((s) => s.master.marketData)
  const stale = marketData.filter(
    (m) => !m.freeFloatUpdatedOn || dayjs().diff(dayjs(m.freeFloatUpdatedOn), 'day') > 92,
  )

  return (
    <>
      <Callout kind="screen" icon="📈">
        Market capitalisation and turnover come from the CSE; the free-float percentage is
        extracted from Bloomberg and refreshed <strong>quarterly</strong> by operations. Issued
        shares are what the maximum-ownership rule is measured against.
      </Callout>

      {stale.length > 0 && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message={`${stale.length} instrument(s) have free-float data older than a quarter`}
          description={stale.map((m) => m.instrument).join(', ')}
        />
      )}

      <Card styles={{ body: { padding: 0 } }}>
        <Table
          rowKey="instrument"
          size="small"
          pagination={false}
          dataSource={marketData}
          columns={[
            {
              title: 'Instrument',
              dataIndex: 'instrument',
              width: 130,
              render: (v) => <span className="mono">{v}</span>,
            },
            { title: 'Name', dataIndex: 'name' },
            { title: 'Sector', dataIndex: 'sector', responsive: ['lg'] },
            {
              title: 'Last price',
              dataIndex: 'price',
              width: 120,
              align: 'right',
              render: (v, r) => (
                <InputNumber
                  size="small"
                  value={v}
                  step={0.25}
                  style={{ width: 95 }}
                  onChange={(nv) => nv != null && dispatch(priceUpdated({ instrument: r.instrument, price: nv }))}
                />
              ),
            },
            {
              title: 'Market cap',
              dataIndex: 'marketCap',
              align: 'right',
              render: (v) => <span className="mono">{v ? `${(v / 1e9).toFixed(1)}B` : '—'}</span>,
            },
            {
              title: 'Turnover',
              dataIndex: 'turnover',
              align: 'right',
              render: (v) => <span className="mono">{v ? `${(v / 1e6).toFixed(0)}M` : '—'}</span>,
            },
            {
              title: 'Issued shares',
              dataIndex: 'issuedShares',
              align: 'right',
              responsive: ['xl'],
              render: (v) => <span className="mono">{v ? num(v) : '—'}</span>,
            },
            {
              title: 'Free float',
              width: 140,
              render: (_, r) => (
                <Space size={4}>
                  <span className="mono">{r.freeFloatPct}%</span>
                  <span className="muted" style={{ fontSize: 11 }}>{r.freeFloatUpdatedOn ?? '—'}</span>
                </Space>
              ),
            },
            {
              title: 'Source',
              dataIndex: 'source',
              width: 100,
              render: (v) => <Tag bordered={false}>{v ?? 'Manual'}</Tag>,
            },
            {
              title: '',
              width: 130,
              render: (_, r) => (
                <Button
                  size="small"
                  onClick={() =>
                    message.success(`${r.instrument} free float refreshed from Bloomberg (quarterly update)`)
                  }
                >
                  Quarterly update
                </Button>
              ),
            },
          ]}
        />
      </Card>
    </>
  )
}

// ---------------------------------------------------------------- EFO-31
function CyclesTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const user = useAppSelector((s) => s.session.user)
  const cycles = useAppSelector((s) => s.equityFo.cycles)
  const holidays = useAppSelector((s) => s.equityFo.holidays)
  const counterparties = useAppSelector((s) => s.master.counterparties)
  const clients = useAppSelector((s) => s.clients)
  const [form] = Form.useForm()
  const [holidayForm] = Form.useForm()

  function save() {
    form.validateFields().then((v) => {
      const record: SettlementCycle = {
        id: `SC-${Math.floor(Math.random() * 900 + 10)}`,
        counterparty: v.counterparty,
        clientId: v.clientId,
        assetClass: v.assetClass,
        cycle: v.cycle,
        updatedBy: user,
        updatedAt: dayjs().format('YYYY-MM-DD'),
      }
      dispatch(cycleSet(record))
      message.success(
        `${record.counterparty} ${record.assetClass} set to ${record.cycle}${
          record.clientId ? ' for this client only' : ''
        }`,
      )
    })
  }

  const example = cycleFor(cycles, 'CT CLSA Securities', 'CL-0007')
  const exampleDate = settlementDate(new Date(), example?.cycle ?? 'T+3', holidays)

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} lg={9}>
        <Card title="Set a cycle" size="small" style={{ marginBottom: 16 }}>
          <Form
            form={form}
            layout="vertical"
            size="small"
            initialValues={{ assetClass: 'Equity', cycle: 'T+3' }}
          >
            <Form.Item name="counterparty" label="Counterparty" rules={[{ required: true }]}>
              <Select
                showSearch
                options={counterparties.map((c) => ({ value: c.name, label: `${c.name} (${c.types.join(', ')})` }))}
              />
            </Form.Item>
            <Form.Item name="clientId" label="Client override" extra="Leave blank for the counterparty's standard cycle">
              <Select allowClear options={clients.map((c) => ({ value: c.id, label: c.legalName }))} />
            </Form.Item>
            <Row gutter={10}>
              <Col span={12}>
                <Form.Item name="assetClass" label="Asset class">
                  <Select
                    options={['Equity', 'Government securities'].map((v) => ({ value: v, label: v }))}
                  />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="cycle" label="Cycle">
                  <Select options={['T+0', 'T+1', 'T+2', 'T+3'].map((v) => ({ value: v, label: v }))} />
                </Form.Item>
              </Col>
            </Row>
            <Button type="primary" onClick={save}>Save cycle</Button>
          </Form>
        </Card>

        <Card title="Trade-day calendar" size="small">
          <div className="muted" style={{ fontSize: 12.5, marginBottom: 10 }}>
            T+3 counts trade days, so weekends and market holidays are skipped. A trade today
            through CT CLSA for Perera Holdings settles <strong>{exampleDate}</strong>.
          </div>
          <Table
            rowKey="date"
            size="small"
            pagination={false}
            dataSource={holidays}
            columns={[
              { title: 'Date', dataIndex: 'date', width: 120 },
              { title: 'Holiday', dataIndex: 'name' },
            ]}
          />
          <Form
            form={holidayForm}
            layout="inline"
            size="small"
            style={{ marginTop: 12 }}
            onFinish={(v) => {
              const h: MarketHoliday = { date: dayjs(v.date).format('YYYY-MM-DD'), name: v.name }
              dispatch(holidayAdded(h))
              holidayForm.resetFields()
              message.success(`${h.name} added to the calendar`)
            }}
          >
            <Form.Item name="date" rules={[{ required: true }]}>
              <DatePicker placeholder="Date" />
            </Form.Item>
            <Form.Item name="name" rules={[{ required: true }]}>
              <Input placeholder="Holiday name" style={{ width: 160 }} />
            </Form.Item>
            <Form.Item>
              <Button htmlType="submit" icon={<PlusOutlined />} />
            </Form.Item>
          </Form>
        </Card>
      </Col>

      <Col xs={24} lg={15}>
        <Card title="Cycles in force" styles={{ body: { padding: 0 } }}>
          <Table
            rowKey="id"
            size="small"
            pagination={false}
            dataSource={cycles}
            columns={[
              { title: 'Counterparty', dataIndex: 'counterparty' },
              { title: 'Asset class', dataIndex: 'assetClass', width: 180 },
              {
                title: 'Applies to',
                dataIndex: 'clientId',
                render: (v) =>
                  v ? (
                    <Tag color="gold" bordered={false}>
                      {clients.find((c) => c.id === v)?.legalName ?? v}
                    </Tag>
                  ) : (
                    <span className="muted">all clients</span>
                  ),
              },
              {
                title: 'Cycle',
                dataIndex: 'cycle',
                width: 90,
                render: (v) => <Tag bordered={false}>{v}</Tag>,
              },
              { title: 'Updated', dataIndex: 'updatedAt', width: 120, responsive: ['lg'] },
            ]}
          />
        </Card>
      </Col>
    </Row>
  )
}

// ---------------------------------------------------------------- EFO-32
function DayEndTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const user = useAppSelector((s) => s.session.user)
  const portfolios = useAppSelector((s) => s.portfolios)
  const deals = useAppSelector((s) => s.trading.deals)
  const runs = useAppSelector((s) => s.equityFo.dayEnds)
  const [date, setDate] = useState(dayjs())

  const iso = date.format('YYYY-MM-DD')
  const existing = runs.find((r) => r.date === iso)

  /** Net settlement per portfolio for the chosen day, from executed deals. */
  const preview = portfolios
    .filter((p) => p.status === 'Active')
    .map((p) => {
      const executed = deals.filter(
        (d) => d.portfolioId === p.id && d.status === 'Executed' && d.execution,
      )
      const buys = executed
        .filter((d) => d.side === 'Buy')
        .reduce((s, d) => s + d.execution!.quantity * d.execution!.avgPrice, 0)
      const sells = executed
        .filter((d) => d.side === 'Sell')
        .reduce((s, d) => s + d.execution!.quantity * d.execution!.avgPrice, 0)
      const net = sells - buys
      return {
        portfolioId: p.id,
        code: p.code,
        openingCash: p.cashBalance - net,
        buys,
        sells,
        netSettlement: net,
        closingCash: p.cashBalance,
      }
    })

  function run() {
    const record: DayEndRun = {
      id: `DE-${iso.replace(/-/g, '')}`,
      date: iso,
      status: 'Posted',
      runBy: user,
      runAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      lines: preview.map(({ portfolioId, openingCash, buys, sells, netSettlement, closingCash }) => ({
        portfolioId,
        openingCash,
        buys,
        sells,
        netSettlement,
        closingCash,
      })),
    }
    dispatch(dayEndRun(record))
    // Tomorrow opens on today's closing cash — the manual adjustment disappears.
    preview.forEach((l) =>
      dispatch(portfolioPatched({ id: l.portfolioId, patch: { cashBalance: l.closingCash } })),
    )
    message.success(`${record.id} posted — tomorrow's opening cash is set from today's close`)
  }

  return (
    <>
      <Callout kind="screen" icon="🌙">
        At day end the buys and sells that settled are netted per portfolio, and the closing cash
        becomes tomorrow's opening balance automatically — the adjustment operations does by hand
        today.
      </Callout>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} md={6}>
          <Tile label="Portfolios in the run" value={preview.length} foot="Active books only" accent="workflow" />
        </Col>
        <Col xs={12} md={6}>
          <Tile label="Buys settling" value={lkr(preview.reduce((s, l) => s + l.buys, 0))} foot="Cash out" accent="approval" />
        </Col>
        <Col xs={12} md={6}>
          <Tile label="Sells settling" value={lkr(preview.reduce((s, l) => s + l.sells, 0))} foot="Cash in" accent="screen" />
        </Col>
        <Col xs={12} md={6}>
          <Tile
            label="Net settlement"
            value={lkr(preview.reduce((s, l) => s + l.netSettlement, 0))}
            foot={existing ? `Posted ${existing.runAt}` : 'Not yet posted'}
            accent="backend"
          />
        </Col>
      </Row>

      <Card
        title={`Day end — ${iso}`}
        extra={
          <Space>
            <DatePicker value={date} onChange={(v) => v && setDate(v)} />
            <Button type="primary" icon={<ThunderboltOutlined />} onClick={run} disabled={!!existing}>
              {existing ? 'Already posted' : 'Run day end'}
            </Button>
          </Space>
        }
        styles={{ body: { padding: 0 } }}
      >
        <Table
          rowKey="portfolioId"
          size="small"
          pagination={false}
          dataSource={existing ? existing.lines.map((l) => ({ ...l, code: portfolios.find((p) => p.id === l.portfolioId)?.code ?? l.portfolioId })) : preview}
          columns={[
            { title: 'Portfolio', dataIndex: 'code', render: (v) => <span className="mono">{v}</span> },
            {
              title: 'Opening cash',
              dataIndex: 'openingCash',
              align: 'right',
              render: (v) => <span className="mono">{num(v)}</span>,
            },
            {
              title: 'Buys',
              dataIndex: 'buys',
              align: 'right',
              render: (v) => <span className="mono" style={{ color: v ? '#B91C1C' : undefined }}>{num(v)}</span>,
            },
            {
              title: 'Sells',
              dataIndex: 'sells',
              align: 'right',
              render: (v) => <span className="mono" style={{ color: v ? '#15803D' : undefined }}>{num(v)}</span>,
            },
            {
              title: 'Net settlement',
              dataIndex: 'netSettlement',
              align: 'right',
              render: (v) => (
                <strong className="mono" style={{ color: v >= 0 ? '#15803D' : '#B91C1C' }}>
                  {v >= 0 ? '+' : ''}
                  {num(v)}
                </strong>
              ),
            },
            {
              title: "Tomorrow's opening",
              dataIndex: 'closingCash',
              align: 'right',
              render: (v) => <span className="mono">{num(v)}</span>,
            },
          ]}
        />
      </Card>

      <Card title="Previous runs" style={{ marginTop: 16 }} styles={{ body: { padding: 0 } }}>
        <Table
          rowKey="id"
          size="small"
          pagination={false}
          dataSource={runs}
          columns={[
            { title: 'Run', dataIndex: 'id', render: (v) => <span className="mono">{v}</span> },
            { title: 'Date', dataIndex: 'date', width: 130 },
            { title: 'Portfolios', render: (_, r) => r.lines.length, width: 110 },
            {
              title: 'Net',
              align: 'right',
              render: (_, r) => (
                <span className="mono">{num(r.lines.reduce((s, l) => s + l.netSettlement, 0))}</span>
              ),
            },
            { title: 'Run by', dataIndex: 'runBy', width: 140 },
            { title: 'Status', dataIndex: 'status', width: 110, render: (v) => <StatusTag status={v} /> },
          ]}
        />
      </Card>
    </>
  )
}

// ---------------------------------------------------------------- EFO-33
function SwitchTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const user = useAppSelector((s) => s.session.user)
  const clients = useAppSelector((s) => s.clients)
  const portfolios = useAppSelector((s) => s.portfolios)
  const switches = useAppSelector((s) => s.equityFo.switches)
  const [form] = Form.useForm()
  const [clientId, setClientId] = useState(clients[0]?.id)

  const mine = portfolios.filter((p) => p.clientId === clientId && p.status === 'Active')

  function move() {
    form.validateFields().then((v) => {
      const from = portfolios.find((p) => p.id === v.fromPortfolioId)!
      const to = portfolios.find((p) => p.id === v.toPortfolioId)!
      if (from.id === to.id) {
        message.error('Pick two different portfolios')
        return
      }
      if (v.amount > from.cashBalance) {
        message.error(`${from.code} only has ${lkr(from.cashBalance)} of free cash`)
        return
      }
      const record: CashSwitch = {
        id: `CSW-${Math.floor(Math.random() * 900 + 100)}`,
        clientId: clientId!,
        fromPortfolioId: from.id,
        toPortfolioId: to.id,
        amount: v.amount,
        reason: v.reason ?? '',
        by: user,
        at: new Date().toISOString().slice(0, 16).replace('T', ' '),
      }
      dispatch(cashSwitched(record))
      dispatch(portfolioPatched({ id: from.id, patch: { cashBalance: from.cashBalance - v.amount } }))
      dispatch(portfolioPatched({ id: to.id, patch: { cashBalance: to.cashBalance + v.amount } }))
      form.resetFields()
      message.success(`${lkr(v.amount)} moved from ${from.code} to ${to.code}`)
    })
  }

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} lg={10}>
        <Card title="Move cash between books" size="small">
          <Callout kind="screen" icon="🔁">
            A fixed income book often holds cash the equity desk needs for settlement. Moving it is
            an internal transfer between two portfolios of the same client — it never touches the
            custody balance.
          </Callout>
          <Form form={form} layout="vertical" size="small">
            <Form.Item label="Client">
              <Select
                value={clientId}
                onChange={setClientId}
                options={clients.map((c) => ({ value: c.id, label: c.legalName }))}
              />
            </Form.Item>
            <Form.Item name="fromPortfolioId" label="From" rules={[{ required: true }]}>
              <Select
                options={mine.map((p) => ({
                  value: p.id,
                  label: `${p.code} — ${lkr(p.cashBalance)} free`,
                }))}
              />
            </Form.Item>
            <Form.Item name="toPortfolioId" label="To" rules={[{ required: true }]}>
              <Select options={mine.map((p) => ({ value: p.id, label: p.code }))} />
            </Form.Item>
            <Form.Item name="amount" label="Amount (LKR)" rules={[{ required: true }]}>
              <InputNumber style={{ width: '100%' }} step={500_000} min={0} />
            </Form.Item>
            <Form.Item name="reason" label="Reason">
              <Input placeholder="Funding the JKH purchase settling T+3" />
            </Form.Item>
            <Button type="primary" icon={<SwapOutlined />} onClick={move}>
              Move cash
            </Button>
          </Form>
        </Card>
      </Col>
      <Col xs={24} lg={14}>
        <Card title="Cash movements" styles={{ body: { padding: 0 } }}>
          <Table
            rowKey="id"
            size="small"
            pagination={false}
            dataSource={switches}
            locale={{ emptyText: 'No internal cash movements yet' }}
            columns={[
              { title: 'Ref', dataIndex: 'id', width: 110, render: (v) => <span className="mono">{v}</span> },
              {
                title: 'From → to',
                render: (_, r) => (
                  <Space size={6}>
                    <span className="mono">{portfolios.find((p) => p.id === r.fromPortfolioId)?.code}</span>
                    <SwapOutlined className="muted" />
                    <span className="mono">{portfolios.find((p) => p.id === r.toPortfolioId)?.code}</span>
                  </Space>
                ),
              },
              {
                title: 'Amount',
                dataIndex: 'amount',
                align: 'right',
                render: (v) => <span className="mono">{num(v)}</span>,
              },
              { title: 'Reason', dataIndex: 'reason', responsive: ['lg'] },
              { title: 'By', dataIndex: 'by', width: 130 },
              { title: 'When', dataIndex: 'at', width: 150, responsive: ['xl'] },
            ]}
          />
        </Card>
      </Col>
    </Row>
  )
}
