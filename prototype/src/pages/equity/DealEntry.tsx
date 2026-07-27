import { useMemo, useState } from 'react'
import {
  Alert,
  App,
  Button,
  Card,
  Col,
  DatePicker,
  Descriptions,
  Divider,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Timeline,
} from 'antd'
import { MailOutlined, PlusOutlined, ProfileOutlined } from '@ant-design/icons'
import { useSearchParams } from 'react-router-dom'
import dayjs from 'dayjs'
import type { BetterPrice, EquityDeal, EquityDealStatus } from '../../domain/types'
import { useAppDispatch, useAppSelector } from '../../store'
import { submitForApproval } from '../../store/approvalsSlice'
import {
  dealPatched,
  dealRemoved,
  dealStaged,
  executionCaptured,
} from '../../store/tradingSlice'
import { cycleFor, evaluateRules, settlementDate } from '../../store/equitySlice'
import { Callout, PageHead, Tile, lkr, num } from '../../components/common'

const STATUS_COLOR: Record<EquityDealStatus, string> = {
  Initial: 'default',
  Pending: 'purple',
  Approved: 'blue',
  Instruction_Sent: 'gold',
  Executed: 'green',
  Rejected: 'red',
}

const BETTER_PRICE: BetterPrice[] = ['Equal', 'Better or equal', 'Any price']

/**
 * IM-3a New Deal Entry. The unit of work is one portfolio: a client does not
 * necessarily want every stock the strategy holds, so the PM picks the client,
 * the portfolio, the stock and the quantity, stages it in the deal bucket, and
 * submits the bucket for approval.
 */
export default function DealEntry() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const { role, user } = useAppSelector((s) => s.session)
  const clients = useAppSelector((s) => s.clients)
  const portfolios = useAppSelector((s) => s.portfolios)
  const accounts = useAppSelector((s) => s.accounts)
  const marketData = useAppSelector((s) => s.master.marketData)
  const brokerRegister = useAppSelector((s) => s.master.brokers)
  const deals = useAppSelector((s) => s.trading.deals)

  const [params] = useSearchParams()
  const rules = useAppSelector((s) => s.equityFo.rules)
  const cycles = useAppSelector((s) => s.equityFo.cycles)
  const holidays = useAppSelector((s) => s.equityFo.holidays)

  const brokers = brokerRegister.filter((b) => b.status === 'Active')

  // Arriving from the Allocation Summary with a client, stock, side and quantity.
  const [clientId, setClientId] = useState(params.get('client') ?? clients[0]?.id)
  const [portfolioId, setPortfolioId] = useState<string | undefined>()
  const [instrument, setInstrument] = useState(
    params.get('instrument') ?? marketData[0]?.instrument,
  )
  const [side, setSide] = useState<'Buy' | 'Sell'>(
    (params.get('side') as 'Buy' | 'Sell') ?? 'Buy',
  )
  const [quantity, setQuantity] = useState(
    Number(params.get('qty')) || 10_000,
  )
  const [remarks, setRemarks] = useState('')
  const [price, setPrice] = useState<number | undefined>()
  const [betterPrice, setBetterPrice] = useState<BetterPrice>('Better or equal')
  const [settlement, setSettlement] = useState<'T+1' | 'T+2' | 'T+3'>('T+3')
  const [broker, setBroker] = useState(brokers[0]?.name)
  const [pmNote, setPmNote] = useState('')
  const [statusFilter, setStatusFilter] = useState<EquityDealStatus | undefined>()
  const [capture, setCapture] = useState<EquityDeal | undefined>()
  const [captureForm] = Form.useForm()

  const client = clients.find((c) => c.id === clientId)
  const clientPortfolios = portfolios.filter((p) => p.clientId === clientId)
  const portfolio = clientPortfolios.find((p) => p.id === portfolioId) ?? clientPortfolios[0]
  const cds = accounts.find((a) => a.clientId === clientId && a.kind === 'CDS')
  const custody = accounts.find((a) => a.clientId === clientId && a.kind === 'Custodian' && a.isDefault)
  const last = marketData.find((m) => m.instrument === instrument)?.price ?? 0
  const dealPrice = price ?? last

  /** Buying power for a buy is settled cash; for a sell it is what is held. */
  const holding = portfolio?.holdings.find((h) => h.instrument === instrument)
  const buyingPower = portfolio?.cashBalance ?? 0
  const sellable = holding?.quantity ?? 0
  const consideration = quantity * dealPrice

  const bucket = deals.filter((d) => d.status === 'Initial')
  const submitted = useMemo(
    () => deals.filter((d) => d.status !== 'Initial' && (!statusFilter || d.status === statusFilter)),
    [deals, statusFilter],
  )

  const md = marketData.find((m) => m.instrument === instrument)
  const portfolioValue = portfolio
    ? portfolio.holdings.reduce(
        (s, h) => s + (h.assetClass === 'Government securities' ? (h.quantity * h.marketPrice) / 100 : h.quantity * h.marketPrice),
        0,
      ) + portfolio.cashBalance
    : 0

  /** EFO-12/14: the rulebook is evaluated here; no path around it exists. */
  const breaches = portfolio
    ? evaluateRules(rules, {
        clientId: clientId!,
        instrument,
        sector: md?.sector,
        rating: md?.rating,
        side,
        quantity,
        price: dealPrice,
        portfolioValue,
        heldQuantity: sellable,
        issuedShares: md?.issuedShares,
      })
    : []
  const enforcedBreach = breaches.find((b) => b.enforced)

  /**
   * EFO-23: the same CDS account may buy and sell different shares at once, but
   * never the same share on both sides at the same time.
   */
  const oppositeInBucket = deals.find(
    (d) =>
      d.status === 'Initial' &&
      d.instrument === instrument &&
      d.cdsAccountId === cds?.id &&
      d.side !== side,
  )

  /** EFO-24: liquidity is measured across everything already staged, not per deal. */
  const stagedBuyValue = deals
    .filter((d) => d.status === 'Initial' && d.portfolioId === portfolio?.id && d.side === 'Buy')
    .reduce((s, d) => s + d.quantity * d.price, 0)
  const liquidityLeft = buyingPower - stagedBuyValue
  const overLiquidity = side === 'Buy' && consideration > liquidityLeft

  const settlement$ = cycleFor(cycles, broker ?? '', clientId ?? '')
  const settlesOn = settlementDate(new Date(), settlement$?.cycle ?? settlement, holidays)

  const blocked =
    !portfolio ||
    portfolio.status !== 'Active' ||
    quantity <= 0 ||
    !!enforcedBreach ||
    !!oppositeInBucket ||
    overLiquidity ||
    (side === 'Buy' ? consideration > buyingPower : quantity > sellable)

  function addToBucket() {
    if (!portfolio || !client) return
    const seq = Math.floor(Math.random() * 9000 + 1000)
    const deal: EquityDeal = {
      id: `EQD-1${seq}`,
      securityId: `SEC-${instrument.split('.')[0]}-${seq}`,
      clientId: client.id,
      portfolioId: portfolio.id,
      broker: broker!,
      cdsAccountId: cds?.id,
      instrument,
      side,
      quantity,
      price: dealPrice,
      lastClosingPrice: last,
      betterPrice,
      settlementBasis: (settlement$?.cycle as EquityDeal['settlementBasis']) ?? settlement,
      pmNote: [pmNote, remarks].filter(Boolean).join(' · '),
      status: 'Initial',
      createdBy: user,
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      history: [
        {
          at: new Date().toISOString().slice(0, 16).replace('T', ' '),
          text: `Staged in the deal bucket by ${user}`,
        },
      ],
    }
    dispatch(dealStaged(deal))
    message.success(`${deal.id} added to the deal bucket`)
  }

  function submitBucket() {
    bucket.forEach((d) => {
      dispatch(dealPatched({ id: d.id, patch: { status: 'Pending' }, note: 'Submitted for approval' }))
      const result = dispatch(
        submitForApproval(
          {
            entity: 'EquityDeal',
            entityId: d.id,
            entityLabel: `Deal — ${d.side} ${num(d.quantity)} ${d.instrument} for ${
              clients.find((c) => c.id === d.clientId)?.legalName
            }`,
            action: 'SUBMIT',
            payload: { status: 'Approved' },
            source: 'Equity Deal Entry',
            sourceKind: 'screen',
            value: d.quantity * d.price,
          },
          { name: user, role },
        ),
      )
      dispatch(
        dealPatched({
          id: d.id,
          patch: { approvalId: result.approvalId },
          note: `${result.approvalId} raised — ${
            result.rule?.approverRoles.join(' then ') ?? 'auto-approved, no rule matched'
          }`,
        }),
      )
    })
    message.info(`${bucket.length} deal(s) submitted — nothing goes to a broker until approved`)
  }

  function sendInstruction(d: EquityDeal) {
    dispatch(
      dealPatched({
        id: d.id,
        patch: { status: 'Instruction_Sent' },
        note: `Dealing instruction emailed to ${d.broker}`,
      }),
    )
    message.success(`Instruction generated for ${d.broker} — status Instruction_Sent`)
  }

  function saveExecution() {
    captureForm.validateFields().then((v) => {
      if (!capture) return
      dispatch(
        executionCaptured({
          id: capture.id,
          portfolioId: capture.portfolioId,
          instrument: capture.instrument,
          side: capture.side,
          execution: {
            quantity: v.quantity,
            avgPrice: v.avgPrice,
            broker: capture.broker,
            contractNote: v.contractNote,
            tradeDate: dayjs(v.tradeDate).format('YYYY-MM-DD'),
            capturedBy: user,
            capturedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
          },
        }),
      )
      setCapture(undefined)
      captureForm.resetFields()
      message.success('Fill captured — holdings and cash updated')
    })
  }

  return (
    <>
      <PageHead
        title="Equity Deal Entry"
        kind="screen"
        subtitle="One deal, one portfolio. Stage several in the deal bucket, submit them together, and only an approved deal produces a broker instruction. There is no market connection, so the fill is captured from the contract note."
        extra={
          <Space>
            <Button
              type="primary"
              icon={<ProfileOutlined />}
              disabled={bucket.length === 0}
              onClick={submitBucket}
            >
              Submit bucket ({bucket.length})
            </Button>
          </Space>
        }
      />

      <Callout kind="screen" icon="🧾">
        A client does not buy everything the strategy holds. This screen deals for{' '}
        <strong>one portfolio</strong>; the strategy-level rebalance lives on{' '}
        <em>Equity Trade Prep</em> and is a different job.
      </Callout>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={10}>
          <Card
            title="New deal"
            size="small"
            extra={
              <Tag bordered={false} color={side === 'Buy' ? 'green' : 'red'}>
                Buying power {lkr(side === 'Buy' ? buyingPower : sellable * dealPrice)}
              </Tag>
            }
          >
            <Form layout="vertical" size="small">
              <Row gutter={10}>
                <Col span={12}>
                  <Form.Item label="Client" required>
                    <Select
                      value={clientId}
                      onChange={(v) => {
                        setClientId(v)
                        setPortfolioId(undefined)
                      }}
                      options={clients.map((c) => ({ value: c.id, label: c.clientCode + ' — ' + c.legalName }))}
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item label="Portfolio ID" required>
                    <Select
                      value={portfolio?.id}
                      onChange={setPortfolioId}
                      placeholder="Select client first"
                      options={clientPortfolios.map((p) => ({
                        value: p.id,
                        label: `${p.code}${p.status === 'Active' ? '' : ` (${p.status})`}`,
                      }))}
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item label="Stock" required>
                    <Select
                      value={instrument}
                      onChange={setInstrument}
                      options={marketData.map((m) => ({
                        value: m.instrument,
                        label: `${m.instrument} — ${m.name}`,
                      }))}
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item label="Transaction type" required>
                    <Select
                      value={side}
                      onChange={setSide}
                      options={[
                        { value: 'Buy', label: 'Buy' },
                        { value: 'Sell', label: 'Sell' },
                      ]}
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item label="Quantity" required>
                    <InputNumber
                      style={{ width: '100%' }}
                      value={quantity}
                      step={1000}
                      min={0}
                      onChange={(v) => setQuantity(v ?? 0)}
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item label="Price to be confirmed" required>
                    <InputNumber
                      style={{ width: '100%' }}
                      value={dealPrice}
                      step={0.25}
                      onChange={(v) => setPrice(v ?? 0)}
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item label="Better price">
                    <Select
                      value={betterPrice}
                      onChange={setBetterPrice}
                      options={BETTER_PRICE.map((v) => ({ value: v, label: v }))}
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item label="Settlement">
                    <Select
                      value={settlement}
                      onChange={setSettlement}
                      options={['T+1', 'T+2', 'T+3'].map((v) => ({ value: v, label: v }))}
                    />
                  </Form.Item>
                </Col>
                <Col span={24}>
                  <Form.Item label="Broker">
                    <Select
                      value={broker}
                      onChange={setBroker}
                      options={brokers.map((b) => ({ value: b.name, label: `${b.name} (${b.code})` }))}
                    />
                  </Form.Item>
                </Col>
                <Col span={24}>
                  <Form.Item label="Remarks" tooltip="Travels with the order and shows on the trade execution view">
                    <Input
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                      placeholder="Client called to confirm — deal today"
                    />
                  </Form.Item>
                </Col>
                <Col span={24}>
                  <Form.Item label="Portfolio manager note">
                    <Input.TextArea
                      rows={2}
                      value={pmNote}
                      onChange={(e) => setPmNote(e.target.value)}
                      placeholder="Work the order over two sessions; do not chase above 200"
                    />
                  </Form.Item>
                </Col>
              </Row>
            </Form>

            <Descriptions size="small" column={2} styles={{ label: { fontSize: 12 } }}>
              <Descriptions.Item label="Last close">{num(last, 2)}</Descriptions.Item>
              <Descriptions.Item label="Consideration">{lkr(consideration)}</Descriptions.Item>
              <Descriptions.Item label="CDS account">
                <span className="mono">{cds?.accountNo ?? '—'}</span>
              </Descriptions.Item>
              <Descriptions.Item label="Custody">
                <span className="mono">{custody?.accountNo ?? '—'}</span>
              </Descriptions.Item>
              <Descriptions.Item label="Currently held">{num(sellable)}</Descriptions.Item>
              <Descriptions.Item label="Cash">{lkr(buyingPower)}</Descriptions.Item>
            </Descriptions>

            {blocked && (
              <Alert
                type="warning"
                showIcon
                style={{ marginTop: 10 }}
                message={
                  !portfolio
                    ? 'Pick a portfolio'
                    : portfolio.status !== 'Active'
                      ? `${portfolio.code} is ${portfolio.status} — it cannot trade yet`
                      : enforcedBreach
                        ? `Blocked by compliance — ${enforcedBreach.detail}`
                        : oppositeInBucket
                          ? `${oppositeInBucket.id} already ${oppositeInBucket.side.toLowerCase()}s ${instrument} on this CDS account — the same share cannot be bought and sold at once`
                          : overLiquidity
                            ? `Only ${lkr(Math.max(liquidityLeft, 0))} of liquidity is left once the ${num(stagedBuyValue)} already staged is counted`
                            : side === 'Buy'
                              ? `Consideration ${lkr(consideration)} exceeds buying power ${lkr(buyingPower)}`
                              : `Only ${num(sellable)} ${instrument} held in ${portfolio.code}`
                }
              />
            )}

            {breaches.filter((b) => !b.enforced).map((b) => (
              <Alert
                key={b.ruleId}
                type="warning"
                showIcon
                style={{ marginTop: 8 }}
                message={`Advisory — ${b.detail}`}
              />
            ))}

            <div className="muted" style={{ fontSize: 12, marginTop: 10 }}>
              Settles {settlesOn} ({settlement$?.cycle ?? settlement}
              {settlement$?.clientId ? ', client-specific cycle' : ''}) · liquidity left after
              staged buys {lkr(Math.max(liquidityLeft, 0))}
            </div>

            <Space style={{ marginTop: 12 }}>
              <Button onClick={() => setPrice(undefined)}>Clear</Button>
              <Button type="primary" icon={<PlusOutlined />} disabled={blocked} onClick={addToBucket}>
                Add to deal bucket
              </Button>
            </Space>
          </Card>
        </Col>

        <Col xs={24} lg={14}>
          <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
            <Col xs={12} md={6}>
              <Tile label="In the bucket" value={bucket.length} foot="Staged, not submitted" accent="workflow" />
            </Col>
            <Col xs={12} md={6}>
              <Tile
                label="With a checker"
                value={deals.filter((d) => d.status === 'Pending').length}
                foot="No broker contacted yet"
                accent="approval"
              />
            </Col>
            <Col xs={12} md={6}>
              <Tile
                label="Instruction sent"
                value={deals.filter((d) => d.status === 'Instruction_Sent').length}
                foot="Awaiting the contract note"
                accent="screen"
              />
            </Col>
            <Col xs={12} md={6}>
              <Tile
                label="Executed"
                value={deals.filter((d) => d.status === 'Executed').length}
                foot="Fills captured by hand"
                accent="backend"
              />
            </Col>
          </Row>

          <Card
            title={`Deal bucket (${bucket.length})`}
            style={{ marginBottom: 16 }}
            styles={{ body: { padding: 0 } }}
          >
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={bucket}
              locale={{ emptyText: 'Nothing staged — add a deal on the left' }}
              columns={[
                { title: 'Deal', dataIndex: 'id', width: 110, render: (v) => <span className="mono">{v}</span> },
                {
                  title: 'Portfolio',
                  dataIndex: 'portfolioId',
                  width: 120,
                  render: (v) => (
                    <span className="mono">{portfolios.find((p) => p.id === v)?.code}</span>
                  ),
                },
                {
                  title: 'Side',
                  dataIndex: 'side',
                  width: 70,
                  render: (v) => <Tag color={v === 'Buy' ? 'green' : 'red'} bordered={false}>{v}</Tag>,
                },
                { title: 'Stock', dataIndex: 'instrument' },
                {
                  title: 'Qty',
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
                  title: '',
                  width: 70,
                  render: (_, d) => (
                    <Button size="small" type="text" danger onClick={() => dispatch(dealRemoved(d.id))}>
                      remove
                    </Button>
                  ),
                },
              ]}
            />
          </Card>

          <Card
            title="Deals"
            extra={
              <Select
                allowClear
                placeholder="All statuses"
                style={{ width: 190 }}
                value={statusFilter}
                onChange={setStatusFilter}
                options={(
                  ['Pending', 'Approved', 'Instruction_Sent', 'Executed', 'Rejected'] as EquityDealStatus[]
                ).map((v) => ({ value: v, label: v.replace('_', ' ') }))}
              />
            }
            styles={{ body: { padding: 0 } }}
          >
            <Table
              rowKey="id"
              size="small"
              pagination={{ pageSize: 6, hideOnSinglePage: true }}
              dataSource={submitted}
              expandable={{
                expandedRowRender: (d) => (
                  <div style={{ padding: '4px 8px 8px' }}>
                    <Descriptions size="small" column={{ xs: 1, md: 3 }}>
                      <Descriptions.Item label="Security ID">
                        <span className="mono">{d.securityId}</span>
                      </Descriptions.Item>
                      <Descriptions.Item label="Better price">{d.betterPrice}</Descriptions.Item>
                      <Descriptions.Item label="Settlement">{d.settlementBasis}</Descriptions.Item>
                      <Descriptions.Item label="CDS">
                        <span className="mono">
                          {accounts.find((a) => a.id === d.cdsAccountId)?.accountNo ?? '—'}
                        </span>
                      </Descriptions.Item>
                      <Descriptions.Item label="Raised by">{d.createdBy}</Descriptions.Item>
                      <Descriptions.Item label="Approval">
                        <span className="mono">{d.approvalId ?? '—'}</span>
                      </Descriptions.Item>
                      <Descriptions.Item label="PM note" span={3}>
                        {d.pmNote || '—'}
                      </Descriptions.Item>
                      {d.execution && (
                        <Descriptions.Item label="Contract note" span={3}>
                          <span className="mono">{d.execution.contractNote}</span> ·{' '}
                          {num(d.execution.quantity)} @ {num(d.execution.avgPrice, 2)} on{' '}
                          {d.execution.tradeDate} · captured by {d.execution.capturedBy}
                        </Descriptions.Item>
                      )}
                    </Descriptions>
                    <Divider style={{ margin: '8px 0' }} />
                    <Timeline
                      items={d.history.map((h) => ({
                        children: (
                          <span style={{ fontSize: 12.5 }}>
                            {h.text} <span className="muted">· {h.at}</span>
                          </span>
                        ),
                      }))}
                    />
                  </div>
                ),
              }}
              columns={[
                { title: 'Deal', dataIndex: 'id', width: 108, render: (v) => <span className="mono">{v}</span> },
                {
                  title: 'Client · portfolio',
                  render: (_, d) => (
                    <div>
                      <div style={{ fontSize: 13 }}>
                        {clients.find((c) => c.id === d.clientId)?.legalName}
                      </div>
                      <span className="mono muted">
                        {portfolios.find((p) => p.id === d.portfolioId)?.code}
                      </span>
                    </div>
                  ),
                },
                {
                  title: 'Deal',
                  render: (_, d) => (
                    <Space size={6}>
                      <Tag color={d.side === 'Buy' ? 'green' : 'red'} bordered={false}>{d.side}</Tag>
                      <span className="mono">{num(d.quantity)}</span>
                      <span>{d.instrument}</span>
                      <span className="muted">@ {num(d.price, 2)}</span>
                    </Space>
                  ),
                },
                { title: 'Broker', dataIndex: 'broker', responsive: ['xl'] },
                {
                  title: 'Status',
                  dataIndex: 'status',
                  width: 140,
                  render: (v: EquityDealStatus) => (
                    <Tag color={STATUS_COLOR[v]} bordered={false}>
                      {v.replace('_', ' ')}
                    </Tag>
                  ),
                },
                {
                  title: 'Action',
                  width: 150,
                  render: (_, d) =>
                    d.status === 'Approved' ? (
                      <Button size="small" icon={<MailOutlined />} onClick={() => sendInstruction(d)}>
                        Send instruction
                      </Button>
                    ) : d.status === 'Instruction_Sent' ? (
                      <Button
                        size="small"
                        type="primary"
                        ghost
                        onClick={() => {
                          setCapture(d)
                          captureForm.setFieldsValue({
                            quantity: d.quantity,
                            avgPrice: d.price,
                            tradeDate: dayjs(),
                            contractNote: '',
                          })
                        }}
                      >
                        Capture fill
                      </Button>
                    ) : d.status === 'Executed' && d.execution ? (
                      <span className="muted" style={{ fontSize: 12 }}>
                        {num(d.execution.quantity)} @ {num(d.execution.avgPrice, 2)}
                      </span>
                    ) : null,
                },
              ]}
            />
          </Card>
        </Col>
      </Row>

      <Modal
        open={!!capture}
        title={`Capture fill — ${capture?.id}`}
        okText="Save fill"
        onOk={saveExecution}
        onCancel={() => setCapture(undefined)}
        width={560}
      >
        <div className="callout callout-backend" style={{ marginBottom: 16 }}>
          <span className="ico">⌨</span>
          <div>
            No market connection: the back office types the fill in from the broker's contract
            note. Saving moves the holding and the cash — this is the only thing that does.
          </div>
        </div>
        <Form form={captureForm} layout="vertical">
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="quantity" label="Executed quantity" rules={[{ required: true }]}>
                <InputNumber style={{ width: '100%' }} step={100} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="avgPrice" label="Average price" rules={[{ required: true }]}>
                <InputNumber style={{ width: '100%' }} step={0.25} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="contractNote" label="Contract note ref" rules={[{ required: true }]}>
                <Input placeholder="CT/2026/07/44120" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="tradeDate" label="Trade date" rules={[{ required: true }]}>
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          {capture && (
            <span className="muted" style={{ fontSize: 12.5 }}>
              {capture.side} {num(capture.quantity)} {capture.instrument} for{' '}
              {portfolios.find((p) => p.id === capture.portfolioId)?.code} via {capture.broker}.
              {capture.side === 'Sell' &&
                ' The proceeds land in the portfolio cash balance and the gain over cost is booked as realised.'}
            </span>
          )}
        </Form>
      </Modal>
    </>
  )
}
