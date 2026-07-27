import { useMemo, useState } from 'react'
import {
  Alert,
  App,
  Button,
  Card,
  Col,
  DatePicker,
  Descriptions,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Segmented,
  Select,
  Space,
  Steps,
  Table,
  Tabs,
  Tag,
  Upload,
} from 'antd'
import { InboxOutlined, PlusOutlined, ThunderboltOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import type {
  CorporateAction,
  CorporateActionType,
  RollAction,
  RollRun,
  TradeException,
  TtrFile,
  TtrStream,
} from '../../domain/types'
import { useAppDispatch, useAppSelector } from '../../store'
import {
  corporateActionAdded,
  corporateActionApplied,
  exceptionsDecided,
  convertibleTrades,
  exceptionsRaised,
  feesPosted,
  reconcile,
  rollRecorded,
  ttrPatched,
  ttrUploaded,
  verifyCosts,
} from '../../store/backOfficeSlice'
import { dealStaged, executionCaptured } from '../../store/tradingSlice'
import { computeFee } from '../../store/clientAdminSlice'
import { portfolioPatched } from '../../store/entitiesSlice'
import { Callout, PageHead, StatusTag, Tile, holdingValue, num } from '../../components/common'

const DAILY = [
  'TTR upload',
  'Reconciliation',
  'Prices & corporate actions',
  'Roll',
  'Values & fees',
]

/**
 * The back office's day, in the order the BRD sets out (EBO-33): the broker
 * file arrives, it is reconciled against the instructions, prices and corporate
 * actions are applied, the book is rolled, and values and fees are updated.
 */
export default function EquityBackOffice() {
  return (
    <>
      <PageHead
        title="Equity Back Office"
        kind="workflow"
        subtitle="The daily cycle: broker file in, reconciled against instructions and the custodian, corporate actions applied, then the book rolls and fees accrue."
      />
      <Card style={{ marginBottom: 16 }}>
        <Steps size="small" current={1} items={DAILY.map((t) => ({ title: t }))} />
      </Card>
      <Tabs
        items={[
          { key: 'ttr', label: 'TTR reconciliation', children: <TtrTab /> },
          { key: 'custody', label: 'Custody reconciliation', children: <CustodyTab /> },
          { key: 'exceptions', label: 'Exceptions', children: <ExceptionsTab /> },
          { key: 'ca', label: 'Corporate actions', children: <CorporateActionsTab /> },
          { key: 'roll', label: 'Rolling & valuation', children: <RollTab /> },
        ]}
      />
    </>
  )
}

// ---------------------------------------------------------------- EBO-01..10, 15
function TtrTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const user = useAppSelector((s) => s.session.user)
  const files = useAppSelector((s) => s.backOffice.ttrFiles)
  const deals = useAppSelector((s) => s.trading.deals)
  const clients = useAppSelector((s) => s.clients)
  const brokerRegister = useAppSelector((s) => s.master.brokers)
  const accounts = useAppSelector((s) => s.accounts)
  const portfolios = useAppSelector((s) => s.portfolios)
  const openExceptions = useAppSelector((s) =>
    s.backOffice.exceptions.filter((e) => e.status === 'Open'),
  )

  const [broker, setBroker] = useState('CT CLSA Securities')
  const [stream, setStream] = useState<TtrStream>('Regular')
  const [format, setFormat] = useState<TtrFile['format']>('New TTR')
  const [selectedId, setSelectedId] = useState(files[0]?.id)

  const file = files.find((f) => f.id === selectedId) ?? files[0]

  /** The instructions the file is checked against — one per client, stock, side. */
  const instructions = useMemo(
    () =>
      deals
        .filter((d) => d.status === 'Instruction_Sent' || d.status === 'Executed')
        .map((d) => ({
          id: d.id,
          clientCode: clients.find((c) => c.id === d.clientId)?.clientCode ?? '',
          instrument: d.instrument,
          side: d.side,
          quantity: d.quantity,
          price: d.price,
          betterPrice: d.betterPrice,
        })),
    [deals, clients],
  )

  function upload(bulk = false) {
    const date = dayjs().format('YYYY-MM-DD')
    const brokers = bulk ? brokerRegister.map((b) => b.name) : [broker]
    brokers.forEach((b, i) => {
      const id = `TTR-${Math.floor(Math.random() * 9000 + 100)}`
      const fresh: TtrFile = {
        id,
        // EBO-04: the naming convention the BRD specifies.
        fileName: `TTR ${date}-${b.split(' ')[0]}-${stream === 'Special' ? 'HY' : 'UI'}-2.csv`,
        broker: b,
        stream,
        format,
        uploadedBy: user,
        uploadedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        status: 'Parsed',
        trades: [
          {
            ref: `T-${i}1`,
            cdsAccountNo: accounts.find((a) => a.kind === 'CDS')?.accountNo ?? 'CDS-118824-01',
            clientCode: clients[0]?.clientCode ?? 'PER0007',
            instrument: 'JKH.N0000',
            side: 'BUY',
            quantity: 12_000,
            price: 195.4,
            tradeDate: date,
            settlementDate: format === 'New TTR' ? dayjs().add(3, 'day').format('YYYY-MM-DD') : undefined,
            statusFlag: '1',
            brokerage: 15_007,
            otherFees: 3_752,
            contractNote: `${b.split(' ')[0]}/${date}/9911`,
          },
          {
            ref: `T-${i}2`,
            cdsAccountNo: accounts.find((a) => a.kind === 'CDS')?.accountNo ?? 'CDS-118824-01',
            clientCode: clients[0]?.clientCode ?? 'PER0007',
            instrument: 'SAMP.N0000',
            side: 'BUY',
            quantity: 4_000,
            price: 78.9,
            tradeDate: date,
            settlementDate: format === 'New TTR' ? dayjs().add(3, 'day').format('YYYY-MM-DD') : undefined,
            statusFlag: '2',
            brokerage: 0,
            otherFees: 0,
            contractNote: `${b.split(' ')[0]}/${date}/9912`,
          },
        ],
      }
      dispatch(ttrUploaded(fresh))
      const { exceptions } = reconcile(fresh, instructions)
      dispatch(exceptionsRaised(exceptions))
      if (i === 0) setSelectedId(id)
    })
    message.success(
      bulk
        ? `${brokers.length} broker files processed from the folder`
        : `${broker} file parsed and reconciled`,
    )
  }

  function rerun() {
    if (!file) return
    const { exceptions, matched } = reconcile(file, instructions)
    dispatch(exceptionsRaised(exceptions))
    dispatch(ttrPatched({ id: file.id, patch: { status: 'Reconciled' } }))
    message.info(`${matched} instruction(s) matched · ${exceptions.length} exception(s) raised`)
  }

  const costs = file?.trades.map((t) => ({ trade: t, ...verifyCosts(t) })) ?? []
  const costIssues = costs.filter((c) => !c.ok && c.trade.statusFlag === '1')

  /**
   * §9.6 — a reconciled file with nothing outstanding is ready to book. Groups
   * still carrying an open exception are held back; everything else can become
   * a deal, either against the PM's instruction or, per §9.8, as a trade that
   * was executed without one.
   */
  const convertible = useMemo(
    () => (file ? convertibleTrades(file, instructions, openExceptions) : []),
    [file, instructions, openExceptions],
  )
  const blockedCount =
    openExceptions.filter((e) => e.fileId === file?.id).length

  function convertToDeals() {
    if (!file) return
    let booked = 0
    let created = 0

    convertible.forEach((c) => {
      const execution = {
        quantity: c.quantity,
        avgPrice: c.avgPrice,
        broker: file.broker,
        contractNote: c.contractNotes.join(', '),
        tradeDate: c.tradeDate,
        capturedBy: user,
        capturedAt: dayjs().format('YYYY-MM-DD HH:mm'),
      }

      if (c.dealId) {
        // The PM instructed this — the existing deal takes the fill.
        const deal = deals.find((d) => d.id === c.dealId)
        if (deal) {
          dispatch(
            executionCaptured({
              id: deal.id,
              portfolioId: deal.portfolioId,
              instrument: deal.instrument,
              side: deal.side,
              execution,
            }),
          )
          booked += 1
        }
        return
      }

      // §9.8 — executed without an instruction. Booked, and flagged as such.
      const client = clients.find((cl) => cl.clientCode === c.clientCode)
      if (!client) return
      const portfolio = portfolios.find((pf) => pf.clientId === client.id)
      const cds = accounts.find((a) => a.clientId === client.id && a.kind === 'CDS')
      const id = `EQD-${Math.floor(Math.random() * 90000 + 10000)}`
      dispatch(
        dealStaged({
          id,
          securityId: c.instrument,
          clientId: client.id,
          portfolioId: portfolio?.id ?? '',
          broker: file.broker,
          cdsAccountId: cds?.id,
          instrument: c.instrument,
          side: c.side === 'BUY' ? 'Buy' : 'Sell',
          quantity: c.quantity,
          price: c.avgPrice,
          lastClosingPrice: c.avgPrice,
          betterPrice: 'Any price',
          settlementBasis: 'T+3',
          pmNote: 'Executed without an instruction — see the counterparty report (§9.8)',
          status: 'Executed',
          execution,
          createdBy: user,
          createdAt: dayjs().format('YYYY-MM-DD HH:mm'),
          history: [
            {
              at: dayjs().format('YYYY-MM-DD HH:mm'),
              text: `Booked from ${file.fileName} — no matching instruction`,
            },
          ],
        }),
      )
      created += 1
    })

    dispatch(ttrPatched({ id: file.id, patch: { status: 'Reconciled' } }))
    message.success(
      `${booked + created} deal(s) booked — ${booked} against instructions, ${created} without. Ready to roll.`,
    )
  }

  return (
    <>
      <Callout kind="workflow" icon="📄">
        The TTR is the <strong>only</strong> authoritative record for reconciliation — trade
        confirmations are not separately verified. A trade flagged "2" is cancelled: it never
        updates a portfolio and never attracts a fee.
      </Callout>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={8}>
          <Card title="Upload" size="small">
            <Form layout="vertical" size="small">
              <Form.Item label="Broker">
                <Select
                  value={broker}
                  onChange={setBroker}
                  options={brokerRegister
                    .filter((b) => b.status === 'Active')
                    .map((b) => ({ value: b.name, label: `${b.name} · ${b.ttrFormat}` }))}
                />
              </Form.Item>
              <Form.Item label="Stream" tooltip="Special handling clients are kept in their own stream and mapped by CDS account">
                <Segmented
                  value={stream}
                  onChange={(v) => setStream(v as TtrStream)}
                  options={['Regular', 'Special']}
                />
              </Form.Item>
              <Form.Item label="Format">
                <Select
                  value={format}
                  onChange={setFormat}
                  options={['New TTR', 'Legacy TTR (JKCS)'].map((v) => ({ value: v, label: v }))}
                />
              </Form.Item>
            </Form>
            <Upload.Dragger beforeUpload={() => { upload(); return false }} showUploadList={false}>
              <p className="ant-upload-drag-icon"><InboxOutlined /></p>
              <p className="ant-upload-text" style={{ fontSize: 13 }}>Drop this broker's TTR</p>
              <p className="ant-upload-hint" style={{ fontSize: 12 }}>
                Saved as TTR YYYY-MM-DD-Broker-UI/HY-2
              </p>
            </Upload.Dragger>
            <Button block style={{ marginTop: 12 }} onClick={() => upload(true)}>
              Bulk upload — every broker file in the folder
            </Button>
          </Card>
        </Col>

        <Col xs={24} lg={16}>
          <Card
            title={
              <Select
                size="small"
                value={file?.id}
                onChange={setSelectedId}
                style={{ width: 320 }}
                options={files.map((f) => ({ value: f.id, label: f.fileName }))}
              />
            }
            extra={
              <Space>
                <Tag bordered={false}>{file?.stream} stream</Tag>
                <Tag bordered={false}>{file?.format}</Tag>
                <Button size="small" type="primary" onClick={rerun}>
                  Reconcile
                </Button>
              </Space>
            }
            styles={{ body: { padding: 0 } }}
            style={{ marginBottom: 16 }}
          >
            <Table
              rowKey="ref"
              size="small"
              pagination={false}
              dataSource={file?.trades ?? []}
              rowClassName={(t) => (t.statusFlag === '2' ? 'muted' : '')}
              columns={[
                { title: 'Ref', dataIndex: 'ref', width: 70, render: (v) => <span className="mono">{v}</span> },
                {
                  title: 'CDS account',
                  dataIndex: 'cdsAccountNo',
                  render: (v) => <span className="mono">{v}</span>,
                },
                { title: 'Client', dataIndex: 'clientCode', width: 100 },
                { title: 'Stock', dataIndex: 'instrument', width: 130 },
                {
                  title: 'Side',
                  dataIndex: 'side',
                  width: 70,
                  render: (v) => <Tag color={v === 'BUY' ? 'green' : 'red'} bordered={false}>{v}</Tag>,
                },
                {
                  title: 'Quantity',
                  dataIndex: 'quantity',
                  align: 'right',
                  render: (v, t) => (
                    <span className="mono" style={t.statusFlag === '2' ? { textDecoration: 'line-through' } : undefined}>
                      {num(v)}
                    </span>
                  ),
                },
                { title: 'Price', dataIndex: 'price', align: 'right', render: (v) => <span className="mono">{num(v, 2)}</span> },
                {
                  title: 'Settlement',
                  dataIndex: 'settlementDate',
                  width: 130,
                  render: (v) =>
                    v ?? <Tag color="orange" bordered={false}>trade date used</Tag>,
                },
                {
                  title: 'Status',
                  dataIndex: 'statusFlag',
                  width: 110,
                  render: (v) =>
                    v === '2' ? (
                      <Tag color="red" bordered={false}>cancelled (2)</Tag>
                    ) : (
                      <Tag color="green" bordered={false}>valid (1)</Tag>
                    ),
                },
              ]}
            />
          </Card>

          <Card
            title="Convert to deals"
            size="small"
            style={{ marginBottom: 16 }}
            extra={
              <Button
                type="primary"
                size="small"
                disabled={convertible.length === 0}
                onClick={convertToDeals}
              >
                Book {convertible.length} deal{convertible.length === 1 ? '' : 's'}
              </Button>
            }
          >
            {blockedCount > 0 && (
              <Alert
                type="warning"
                showIcon
                style={{ marginBottom: 12 }}
                message={`${blockedCount} open exception(s) on this file`}
                description="Those stocks are held back until the exception is approved or rejected on the Exceptions tab. Everything else below is clean and can be booked now."
              />
            )}
            {convertible.length === 0 ? (
              <span className="muted">
                Nothing to book — either the file has not been reconciled yet, or every group is
                still waiting on an exception decision.
              </span>
            ) : (
              <Table
                rowKey="key"
                size="small"
                pagination={false}
                dataSource={convertible}
                columns={[
                  { title: 'Client', dataIndex: 'clientCode', width: 100, render: (v) => <span className="mono">{v}</span> },
                  { title: 'Stock', dataIndex: 'instrument' },
                  {
                    title: 'Side',
                    dataIndex: 'side',
                    width: 70,
                    render: (v) => <Tag color={v === 'BUY' ? 'blue' : 'orange'} bordered={false}>{v}</Tag>,
                  },
                  {
                    title: 'Quantity',
                    dataIndex: 'quantity',
                    align: 'right',
                    width: 110,
                    render: (v) => <span className="mono">{num(v)}</span>,
                  },
                  {
                    title: 'Avg price',
                    dataIndex: 'avgPrice',
                    align: 'right',
                    width: 110,
                    render: (v) => <span className="mono">{num(v, 4)}</span>,
                  },
                  {
                    title: 'Against',
                    width: 210,
                    render: (_, c) =>
                      c.unsolicited ? (
                        <Tag color="purple" bordered={false}>
                          no instruction — §9.8
                        </Tag>
                      ) : (
                        <span className="mono" style={{ fontSize: 12 }}>{c.dealId}</span>
                      ),
                  },
                ]}
              />
            )}
          </Card>

          <Card title="Cost verification" styles={{ body: { padding: 0 } }}>
            {costIssues.length > 0 && (
              <Alert
                type="warning"
                showIcon
                style={{ margin: 12 }}
                message={`${costIssues.length} trade(s) where the broker's charge differs from the calculated amount`}
              />
            )}
            <Table
              rowKey={(r) => r.trade.ref}
              size="small"
              pagination={false}
              dataSource={costs}
              columns={[
                { title: 'Ref', render: (_, c) => <span className="mono">{c.trade.ref}</span>, width: 70 },
                { title: 'Stock', render: (_, c) => c.trade.instrument },
                {
                  title: 'Turnover',
                  dataIndex: 'turnover',
                  align: 'right',
                  render: (v) => <span className="mono">{num(v)}</span>,
                },
                {
                  title: 'Brokerage charged',
                  align: 'right',
                  render: (_, c) => <span className="mono">{num(c.trade.brokerage)}</span>,
                },
                {
                  title: 'Calculated (0.64%)',
                  align: 'right',
                  render: (_, c) => <span className="mono">{num(c.expectedBrokerage)}</span>,
                },
                {
                  title: 'Difference',
                  align: 'right',
                  render: (_, c) =>
                    c.trade.statusFlag === '2' ? (
                      <span className="muted">no fee — cancelled</span>
                    ) : (
                      <span className="mono" style={{ color: c.ok ? '#15803D' : '#B91C1C' }}>
                        {c.brokerageDiff >= 0 ? '+' : ''}
                        {num(c.brokerageDiff)}
                      </span>
                    ),
                },
              ]}
            />
          </Card>
        </Col>
      </Row>
    </>
  )
}

// ---------------------------------------------------------------- EBO-14, 23, 24
function CustodyTab() {
  const { message } = App.useApp()
  const custody = useAppSelector((s) => s.backOffice.custody)
  const files = useAppSelector((s) => s.backOffice.ttrFiles)
  const accounts = useAppSelector((s) => s.accounts)
  const [bank, setBank] = useState<string | undefined>()
  const [tradeDate, setTradeDate] = useState<dayjs.Dayjs | null>(null)
  const [processed, setProcessed] = useState(false)

  const brokerTrades = files.flatMap((f) =>
    f.trades.filter((t) => t.statusFlag === '1').map((t) => ({ ...t, broker: f.broker })),
  )

  /** Broker side against custodian side, matched on CDS account + stock + date. */
  const rows = useMemo(() => {
    if (!processed) return []
    return custody
      .filter((c) => !bank || c.custodyBank === bank)
      .filter((c) => !tradeDate || c.tradeDate === tradeDate.format('YYYY-MM-DD'))
      .map((c) => {
        const broker = brokerTrades.find(
          (t) =>
            t.cdsAccountNo === c.cdsAccountNo &&
            t.instrument === c.instrument &&
            t.side === c.side,
        )
        const qtyDiff = (broker?.quantity ?? 0) - c.quantity
        const priceDiff = (broker?.price ?? 0) - c.avgPrice
        return {
          ...c,
          brokerQty: broker?.quantity ?? 0,
          brokerPrice: broker?.price ?? 0,
          brokerName: broker?.broker ?? '—',
          qtyDiff,
          priceDiff,
          status: !broker
            ? 'No broker trade'
            : qtyDiff === 0 && Math.abs(priceDiff) < 0.005
              ? 'Matched'
              : 'Discrepancy',
        }
      })
  }, [custody, bank, tradeDate, brokerTrades, processed])

  return (
    <>
      <Callout kind="workflow" icon="🏦">
        When a broker fails to send a TTR, the custodian's own record is what operations
        reconcile against. Custodians send different formats — a TTR-style file, an Excel sheet,
        or nothing at all, in which case the figures are keyed from their portal.
      </Callout>

      <Card
        title="Custody reconciliation"
        extra={
          <Space wrap>
            <Select
              allowClear
              placeholder="Custody bank"
              style={{ width: 200 }}
              value={bank}
              onChange={setBank}
              options={[...new Set(custody.map((c) => c.custodyBank))].map((v) => ({ value: v, label: v }))}
            />
            <Select
              allowClear
              placeholder="CDS account"
              style={{ width: 190 }}
              options={accounts.filter((a) => a.kind === 'CDS').map((a) => ({ value: a.accountNo, label: a.accountNo }))}
            />
            <DatePicker placeholder="Trade date" value={tradeDate} onChange={setTradeDate} />
            <Button
              type="primary"
              onClick={() => {
                setProcessed(true)
                message.success('Custodian records matched against broker trades')
              }}
            >
              Process
            </Button>
            <Button onClick={() => { setProcessed(false); setBank(undefined); setTradeDate(null) }}>
              Clear
            </Button>
          </Space>
        }
        styles={{ body: { padding: 0 } }}
      >
        <Table
          rowKey="id"
          size="small"
          pagination={false}
          dataSource={rows}
          locale={{ emptyText: 'Set the filters and press Process — nothing is loaded until then' }}
          columns={[
            { title: 'CDS account', dataIndex: 'cdsAccountNo', render: (v) => <span className="mono">{v}</span> },
            { title: 'Client', dataIndex: 'clientCode', width: 100 },
            { title: 'Stock', dataIndex: 'instrument', width: 130 },
            {
              title: 'Side',
              dataIndex: 'side',
              width: 70,
              render: (v) => <Tag color={v === 'BUY' ? 'green' : 'red'} bordered={false}>{v}</Tag>,
            },
            {
              title: 'Broker execution',
              children: [
                { title: 'Qty', dataIndex: 'brokerQty', align: 'right', render: (v: number) => <span className="mono">{num(v)}</span> },
                { title: 'Avg price', dataIndex: 'brokerPrice', align: 'right', render: (v: number) => <span className="mono">{num(v, 2)}</span> },
              ],
            },
            {
              title: 'Custody execution',
              children: [
                { title: 'Qty', dataIndex: 'quantity', align: 'right', render: (v: number) => <span className="mono">{num(v)}</span> },
                { title: 'Avg price', dataIndex: 'avgPrice', align: 'right', render: (v: number) => <span className="mono">{num(v, 2)}</span> },
              ],
            },
            {
              title: 'Variance',
              align: 'right',
              render: (_, r) => (
                <span className="mono" style={{ color: r.qtyDiff ? '#B91C1C' : '#15803D' }}>
                  {r.qtyDiff > 0 ? '+' : ''}
                  {num(r.qtyDiff)}
                </span>
              ),
            },
            { title: 'Source', dataIndex: 'source', width: 140, responsive: ['lg'] },
            {
              title: 'Status',
              dataIndex: 'status',
              width: 130,
              render: (v: string) => (
                <Tag color={v === 'Matched' ? 'green' : v === 'Discrepancy' ? 'red' : 'orange'} bordered={false}>
                  {v}
                </Tag>
              ),
            },
          ]}
        />
      </Card>
    </>
  )
}

// ---------------------------------------------------------------- EBO-16..22, 25..27
function ExceptionsTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const { role, user } = useAppSelector((s) => s.session)
  const exceptions = useAppSelector((s) => s.backOffice.exceptions)
  const [selected, setSelected] = useState<string[]>([])
  const [decision, setDecision] = useState<'Approved' | 'Rejected'>()
  const [comment, setComment] = useState('')
  const [filter, setFilter] = useState<'Open' | 'All'>('Open')

  const isPm = role === 'Portfolio Manager'
  const rows = exceptions.filter((e) => filter === 'All' || e.status === 'Open')
  const open = exceptions.filter((e) => e.status === 'Open')

  function decide() {
    if (!decision) return
    if (decision === 'Rejected' && !comment.trim()) {
      message.warning('A rejection needs a reason — operations act on it')
      return
    }
    dispatch(exceptionsDecided({ ids: selected, decision, by: user, comment: comment.trim() }))
    message[decision === 'Approved' ? 'success' : 'warning'](
      decision === 'Approved'
        ? `${selected.length} exception(s) approved — the trades proceed into the system`
        : `${selected.length} rejected — operations notified to inform the custodian by hand`,
    )
    setSelected([])
    setDecision(undefined)
    setComment('')
  }

  return (
    <>
      <Callout kind="approval" icon="⚠">
        A Portfolio Manager can approve or reject <strong>after</strong> execution, in bulk, with
        a reason. An approved trade proceeds; a rejected one goes back to the back office, who
        tell the custodian by hand — that step is deliberately not automated.
      </Callout>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} md={6}>
          <Tile label="Open exceptions" value={open.length} foot="Blocking the roll" accent="approval" />
        </Col>
        <Col xs={12} md={6}>
          <Tile label="Price violations" value={open.filter((e) => e.kind === 'Price violation').length} foot="Whole split group flagged" accent="backend" />
        </Col>
        <Col xs={12} md={6}>
          <Tile label="Quantity" value={open.filter((e) => e.kind.startsWith('Quantity')).length} foot="More, less or not executed" accent="workflow" />
        </Col>
        <Col xs={12} md={6}>
          <Tile label="Without instruction" value={open.filter((e) => e.kind === 'Trade without instruction').length} foot="Reported by counterparty" accent="screen" />
        </Col>
      </Row>

      {!isPm && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="Only a Portfolio Manager decides an exception"
          description="Back office identifies them; the PM approves or rejects. Switch role to act."
        />
      )}

      <Card
        title={`Exception dashboard (${rows.length})`}
        extra={
          <Space>
            <Segmented value={filter} onChange={(v) => setFilter(v as 'Open' | 'All')} options={['Open', 'All']} />
            <Button
              type="primary"
              disabled={!isPm || selected.length === 0}
              onClick={() => setDecision('Approved')}
            >
              Approve {selected.length || ''}
            </Button>
            <Button danger disabled={!isPm || selected.length === 0} onClick={() => setDecision('Rejected')}>
              Reject {selected.length || ''}
            </Button>
          </Space>
        }
        styles={{ body: { padding: 0 } }}
      >
        <Table
          rowKey="id"
          size="small"
          pagination={false}
          dataSource={rows}
          rowSelection={{
            selectedRowKeys: selected,
            onChange: (keys) => setSelected(keys as string[]),
            getCheckboxProps: (r) => ({ disabled: r.status !== 'Open' }),
          }}
          expandable={{
            expandedRowRender: (e: TradeException) => (
              <Descriptions size="small" column={{ xs: 1, md: 3 }} style={{ padding: '4px 8px' }}>
                <Descriptions.Item label="File">{e.fileId}</Descriptions.Item>
                <Descriptions.Item label="TTR ref">{e.ttrRef ?? '—'}</Descriptions.Item>
                <Descriptions.Item label="Deal">{e.dealId ?? 'no instruction'}</Descriptions.Item>
                <Descriptions.Item label="Instructed">{e.instructed ?? '—'}</Descriptions.Item>
                <Descriptions.Item label="Executed">{e.executed ?? '—'}</Descriptions.Item>
                <Descriptions.Item label="Split group">{e.splitGroup ?? '—'}</Descriptions.Item>
                <Descriptions.Item label="Narrative" span={3}>{e.narrative}</Descriptions.Item>
                {e.comment && (
                  <Descriptions.Item label="Decision comment" span={3}>{e.comment}</Descriptions.Item>
                )}
              </Descriptions>
            ),
          }}
          columns={[
            { title: 'Ref', dataIndex: 'id', width: 110, render: (v) => <span className="mono">{v}</span> },
            { title: 'Client', dataIndex: 'clientCode', width: 100 },
            { title: 'Stock', dataIndex: 'instrument', width: 130 },
            {
              title: 'Exception',
              render: (_, e) => (
                <div>
                  <Tag
                    color={
                      e.kind === 'Price violation'
                        ? 'red'
                        : e.kind === 'Cancelled trade'
                          ? 'default'
                          : 'orange'
                    }
                    bordered={false}
                  >
                    {e.kind}
                  </Tag>
                  <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>{e.narrative}</div>
                </div>
              ),
            },
            {
              title: 'Status',
              dataIndex: 'status',
              width: 120,
              render: (v) => <StatusTag status={v === 'Open' ? 'Open' : v} />,
            },
            { title: 'Decided by', dataIndex: 'decidedBy', width: 130, responsive: ['lg'] },
          ]}
        />
      </Card>

      <Modal
        open={!!decision}
        title={`${decision} ${selected.length} exception(s)`}
        okText={decision}
        onOk={decide}
        onCancel={() => setDecision(undefined)}
      >
        <Alert
          type={decision === 'Approved' ? 'success' : 'warning'}
          showIcon
          style={{ marginBottom: 14 }}
          message={
            decision === 'Approved'
              ? 'Approved trades proceed into the system as normal'
              : 'Rejected trades route back to the back office, who inform the custodian manually'
          }
        />
        <Input.TextArea
          rows={3}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder={decision === 'Rejected' ? 'Reason — required' : 'Optional comment'}
        />
      </Modal>
    </>
  )
}

// ---------------------------------------------------------------- EBO-34..37
function CorporateActionsTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const user = useAppSelector((s) => s.session.user)
  const actions = useAppSelector((s) => s.backOffice.corporateActions)
  const portfolios = useAppSelector((s) => s.portfolios)
  const marketData = useAppSelector((s) => s.master.marketData)
  const [open, setOpen] = useState(false)
  const [type, setType] = useState<CorporateActionType>('Cash Dividend')
  const [form] = Form.useForm()

  /** What each portfolio receives — shares or cash — from one action. */
  function entitlement(ca: CorporateAction) {
    return portfolios
      .map((p) => {
        const h = p.holdings.find((x) => x.instrument === ca.instrument)
        if (!h) return undefined
        if (ca.type === 'Cash Dividend') {
          const gross = h.quantity * (ca.amountPerShare ?? 0)
          const tax = (gross * (ca.taxPct ?? 0)) / 100
          return { portfolio: p, held: h.quantity, gross, tax, net: gross - tax, shares: 0 }
        }
        const shares = Math.floor((h.quantity / (ca.ratioFrom ?? 1)) * (ca.ratioTo ?? 0))
        const cost = ca.type === 'Rights Issue' ? shares * (ca.rightsPrice ?? 0) : 0
        return { portfolio: p, held: h.quantity, gross: 0, tax: 0, net: -cost, shares }
      })
      .filter(Boolean) as {
      portfolio: (typeof portfolios)[0]
      held: number
      gross: number
      tax: number
      net: number
      shares: number
    }[]
  }

  function apply(ca: CorporateAction) {
    entitlement(ca).forEach((e) => {
      const holdings = e.portfolio.holdings.map((h) =>
        h.instrument === ca.instrument
          ? {
              ...h,
              quantity:
                ca.type === 'Share Split'
                  ? Math.floor((h.quantity / (ca.ratioFrom ?? 1)) * (ca.ratioTo ?? 1))
                  : h.quantity + e.shares,
              // A split divides the average cost; scrip and rights dilute it.
              avgPrice:
                ca.type === 'Share Split'
                  ? (h.avgPrice * (ca.ratioFrom ?? 1)) / (ca.ratioTo ?? 1)
                  : (h.avgPrice * h.quantity + (ca.type === 'Rights Issue' ? e.shares * (ca.rightsPrice ?? 0) : 0)) /
                    (h.quantity + e.shares || 1),
              marketPrice:
                ca.type === 'Share Split'
                  ? (h.marketPrice * (ca.ratioFrom ?? 1)) / (ca.ratioTo ?? 1)
                  : h.marketPrice,
            }
          : h,
      )
      dispatch(
        portfolioPatched({
          id: e.portfolio.id,
          patch: {
            holdings,
            cashBalance: Math.max(e.portfolio.cashBalance + e.net, 0),
          },
        }),
      )
    })
    dispatch(corporateActionApplied({ id: ca.id, by: user }))
    message.success(`${ca.type} applied to every portfolio holding ${ca.instrument}`)
  }

  function add() {
    form.validateFields().then((v) => {
      const ca: CorporateAction = {
        id: `CA-${Math.floor(Math.random() * 900 + 10)}`,
        instrument: v.instrument,
        type,
        exDate: dayjs(v.exDate).format('YYYY-MM-DD'),
        payDate: v.payDate ? dayjs(v.payDate).format('YYYY-MM-DD') : undefined,
        amountPerShare: v.amountPerShare,
        ratioFrom: v.ratioFrom,
        ratioTo: v.ratioTo,
        rightsPrice: v.rightsPrice,
        taxPct: v.taxPct,
        status: 'Announced',
        note: v.note,
      }
      dispatch(corporateActionAdded(ca))
      setOpen(false)
      form.resetFields()
      message.success(`${ca.type} on ${ca.instrument} recorded`)
    })
  }

  return (
    <>
      <Callout kind="workflow" icon="🎁">
        Corporate actions are entered when they are announced, not daily. A cash dividend nets
        withholding tax before it reaches the client; a scrip dividend and a rights issue add
        shares and dilute the average cost; a split rebases both quantity and cost.
      </Callout>

      <Card
        title="Corporate actions"
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
            Record action
          </Button>
        }
        styles={{ body: { padding: 0 } }}
      >
        <Table
          rowKey="id"
          size="small"
          pagination={false}
          dataSource={actions}
          expandable={{
            expandedRowRender: (ca) => (
              <Table
                rowKey={(e) => e.portfolio.id}
                size="small"
                pagination={false}
                dataSource={entitlement(ca)}
                locale={{ emptyText: 'No portfolio holds this stock' }}
                columns={[
                  { title: 'Portfolio', render: (_, e) => <span className="mono">{e.portfolio.code}</span> },
                  { title: 'Held', dataIndex: 'held', align: 'right', render: (v) => <span className="mono">{num(v)}</span> },
                  {
                    title: 'Shares due',
                    dataIndex: 'shares',
                    align: 'right',
                    render: (v) => <span className="mono">{v ? num(v) : '—'}</span>,
                  },
                  {
                    title: 'Gross cash',
                    dataIndex: 'gross',
                    align: 'right',
                    render: (v) => <span className="mono">{v ? num(v) : '—'}</span>,
                  },
                  {
                    title: 'Tax',
                    dataIndex: 'tax',
                    align: 'right',
                    render: (v) => <span className="mono">{v ? num(v) : '—'}</span>,
                  },
                  {
                    title: 'Net to client',
                    dataIndex: 'net',
                    align: 'right',
                    render: (v) => (
                      <strong className="mono" style={{ color: v >= 0 ? '#15803D' : '#B91C1C' }}>
                        {num(v)}
                      </strong>
                    ),
                  },
                ]}
              />
            ),
          }}
          columns={[
            { title: 'Ref', dataIndex: 'id', width: 90, render: (v) => <span className="mono">{v}</span> },
            { title: 'Stock', dataIndex: 'instrument', width: 130, render: (v) => <span className="mono">{v}</span> },
            { title: 'Type', dataIndex: 'type', width: 150, render: (v) => <Tag bordered={false}>{v}</Tag> },
            {
              title: 'Terms',
              render: (_, ca) =>
                ca.type === 'Cash Dividend'
                  ? `LKR ${ca.amountPerShare} per share, ${ca.taxPct}% withholding`
                  : ca.type === 'Rights Issue'
                    ? `${ca.ratioTo} for ${ca.ratioFrom} at LKR ${ca.rightsPrice}`
                    : `${ca.ratioTo} for ${ca.ratioFrom}`,
            },
            { title: 'Ex date', dataIndex: 'exDate', width: 120 },
            {
              title: 'Status',
              dataIndex: 'status',
              width: 120,
              render: (v) => <Tag color={v === 'Applied' ? 'green' : 'gold'} bordered={false}>{v}</Tag>,
            },
            {
              title: '',
              width: 110,
              render: (_, ca) =>
                ca.status === 'Announced' ? (
                  <Button size="small" onClick={() => apply(ca)}>
                    Apply
                  </Button>
                ) : (
                  <span className="muted" style={{ fontSize: 12 }}>{ca.appliedAt}</span>
                ),
            },
          ]}
        />
      </Card>

      <Modal open={open} title="Record a corporate action" okText="Record" onOk={add} onCancel={() => setOpen(false)}>
        <Form form={form} layout="vertical" size="small">
          <Form.Item label="Type">
            <Select
              value={type}
              onChange={setType}
              options={['Cash Dividend', 'Scrip Dividend', 'Rights Issue', 'Share Split'].map((v) => ({ value: v, label: v }))}
            />
          </Form.Item>
          <Form.Item name="instrument" label="Stock" rules={[{ required: true }]}>
            <Select options={marketData.map((m) => ({ value: m.instrument, label: `${m.instrument} — ${m.name}` }))} />
          </Form.Item>
          <Row gutter={10}>
            <Col span={12}>
              <Form.Item name="exDate" label="Ex date" rules={[{ required: true }]}>
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            {type === 'Cash Dividend' && (
              <>
                <Col span={12}>
                  <Form.Item name="payDate" label="Pay date">
                    <DatePicker style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="amountPerShare" label="Rupees per share" rules={[{ required: true }]}>
                    <InputNumber style={{ width: '100%' }} step={0.25} />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="taxPct" label="Withholding %" initialValue={15}>
                    <InputNumber style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
              </>
            )}
            {type !== 'Cash Dividend' && (
              <>
                <Col span={6}>
                  <Form.Item name="ratioTo" label="New shares" rules={[{ required: true }]}>
                    <InputNumber style={{ width: '100%' }} min={1} />
                  </Form.Item>
                </Col>
                <Col span={6}>
                  <Form.Item name="ratioFrom" label="Per held" rules={[{ required: true }]}>
                    <InputNumber style={{ width: '100%' }} min={1} />
                  </Form.Item>
                </Col>
                {type === 'Rights Issue' && (
                  <Col span={12}>
                    <Form.Item name="rightsPrice" label="Rights price" rules={[{ required: true }]}>
                      <InputNumber style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                )}
              </>
            )}
          </Row>
          <Form.Item name="note" label="Note">
            <Input />
          </Form.Item>
        </Form>
      </Modal>
    </>
  )
}

// ---------------------------------------------------------------- EBO-38..41
function RollTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const user = useAppSelector((s) => s.session.user)
  const portfolios = useAppSelector((s) => s.portfolios)
  const clients = useAppSelector((s) => s.clients)
  const fees = useAppSelector((s) => s.clientAdmin.fees)
  const rolls = useAppSelector((s) => s.backOffice.rolls)
  const ledger = useAppSelector((s) => s.backOffice.feeLedger)
  const openExceptions = useAppSelector((s) =>
    s.backOffice.exceptions.filter((e) => e.status === 'Open'),
  )

  const [action, setAction] = useState<RollAction>('Roll portfolios and mark to market')
  const [scope, setScope] = useState<string | undefined>()

  const inScope = portfolios.filter(
    (p) => p.status === 'Active' && (!scope || p.id === scope),
  )

  const preview = inScope.map((p) => {
    const value = p.holdings.reduce((s, h) => s + holdingValue(h), 0) + p.cashBalance
    const fee = fees.find((f) => f.portfolioId === p.id && f.status === 'Active')
    // EBO-41: the fee table is per client, per day, per portfolio.
    const daily = computeFee(fee, value)
    return {
      portfolioId: p.id,
      code: p.code,
      clientId: p.clientId,
      openingValue: p.marketValue,
      transactions: value - p.marketValue,
      corporateActions: 0,
      closingValue: value,
      totalCost: p.holdings.reduce((s, h) => s + holdingValue(h, 'avg'), 0),
      avgCostChange: p.holdings.length ? `${p.holdings.length} position(s) revalued` : 'no positions',
      feeAccrued: daily.gross / 365,
      vat: daily.vat / 365,
      sscl: daily.sscl / 365,
    }
  })

  function run() {
    const date = dayjs().format('YYYY-MM-DD')
    const record: RollRun = {
      id: `ROLL-${date.replace(/-/g, '')}-${Math.floor(Math.random() * 90 + 10)}`,
      date,
      action,
      portfolioId: scope,
      runBy: user,
      runAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      lines: preview.map((l) => ({
        portfolioId: l.portfolioId,
        openingValue: l.openingValue,
        transactions: l.transactions,
        corporateActions: l.corporateActions,
        closingValue: l.closingValue,
        totalCost: l.totalCost,
        avgCostChange: l.avgCostChange,
        feeAccrued: l.feeAccrued,
      })),
    }
    dispatch(rollRecorded(record))

    // A full roll marks the book to market; the other two only touch fees.
    if (action === 'Roll portfolios and mark to market') {
      preview.forEach((l) =>
        dispatch(portfolioPatched({ id: l.portfolioId, patch: { marketValue: l.closingValue } })),
      )
    }
    dispatch(
      feesPosted(
        preview.map((l) => ({
          id: `FL-${l.portfolioId}-${date}`,
          date,
          clientId: l.clientId,
          portfolioId: l.portfolioId,
          portfolioValue: l.closingValue,
          feeAccrued: l.feeAccrued,
          vat: l.vat,
          sscl: l.sscl,
        })),
      ),
    )
    message.success(
      `${record.id} — ${action.toLowerCase()} across ${preview.length} portfolio(s); fees posted to the ledger`,
    )
  }

  return (
    <>
      <Callout kind="workflow" icon="🔄">
        Rolling combines yesterday's balance, today's transactions and any corporate action, then
        recalculates cost, average price and the closing balance. It runs immediately after the
        corporate-action update — it does not wait for a PM approval.
      </Callout>

      {openExceptions.length > 0 && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message={`${openExceptions.length} reconciliation exception(s) are still open`}
          description="The roll will run, but the valuation it produces is only as good as the reconciliation behind it."
        />
      )}

      <Card
        title="Run the roll"
        style={{ marginBottom: 16 }}
        extra={
          <Space wrap>
            <Select
              value={action}
              onChange={(v) => setAction(v as RollAction)}
              style={{ width: 300 }}
              options={[
                'Roll portfolios and mark to market',
                'Update portfolio value and fees',
                'Update fees only',
              ].map((v) => ({ value: v, label: v }))}
            />
            <Select
              allowClear
              placeholder="All clients"
              style={{ width: 200 }}
              value={scope}
              onChange={setScope}
              options={portfolios.map((p) => ({ value: p.id, label: p.code }))}
            />
            <Button type="primary" icon={<ThunderboltOutlined />} onClick={run}>
              Run
            </Button>
          </Space>
        }
        styles={{ body: { padding: 0 } }}
      >
        <Table
          rowKey="portfolioId"
          size="small"
          pagination={false}
          dataSource={preview}
          columns={[
            { title: 'Portfolio', dataIndex: 'code', render: (v) => <span className="mono">{v}</span> },
            {
              title: 'Opening value',
              dataIndex: 'openingValue',
              align: 'right',
              render: (v) => <span className="mono">{num(v)}</span>,
            },
            {
              title: 'Transactions',
              dataIndex: 'transactions',
              align: 'right',
              render: (v) => (
                <span className="mono" style={{ color: v >= 0 ? '#15803D' : '#B91C1C' }}>
                  {v >= 0 ? '+' : ''}
                  {num(v)}
                </span>
              ),
            },
            {
              title: 'Corporate actions',
              dataIndex: 'corporateActions',
              align: 'right',
              render: (v) => <span className="mono">{num(v)}</span>,
            },
            {
              title: 'Closing value',
              dataIndex: 'closingValue',
              align: 'right',
              render: (v) => <strong className="mono">{num(v)}</strong>,
            },
            { title: 'Cost basis', dataIndex: 'avgCostChange', responsive: ['lg'] },
            {
              title: 'Fee accrued today',
              dataIndex: 'feeAccrued',
              align: 'right',
              render: (v) => <span className="mono">{num(v, 2)}</span>,
            },
          ]}
        />
      </Card>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card title="Roll history" styles={{ body: { padding: 0 } }}>
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={rolls}
              columns={[
                { title: 'Run', dataIndex: 'id', render: (v) => <span className="mono">{v}</span> },
                { title: 'Action', dataIndex: 'action', ellipsis: true },
                {
                  title: 'Scope',
                  dataIndex: 'portfolioId',
                  width: 120,
                  render: (v) =>
                    v ? (
                      <span className="mono">{portfolios.find((p) => p.id === v)?.code}</span>
                    ) : (
                      <span className="muted">all clients</span>
                    ),
                },
                { title: 'Lines', render: (_, r) => r.lines.length, width: 70, align: 'right' },
                { title: 'Run by', dataIndex: 'runBy', width: 130, responsive: ['lg'] },
              ]}
            />
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="Fee ledger — per client, per day, per portfolio" styles={{ body: { padding: 0 } }}>
            <Table
              rowKey="id"
              size="small"
              pagination={{ pageSize: 6, hideOnSinglePage: true }}
              dataSource={ledger}
              locale={{ emptyText: 'Run the roll to post today\'s fee accrual' }}
              columns={[
                { title: 'Date', dataIndex: 'date', width: 110 },
                {
                  title: 'Client',
                  dataIndex: 'clientId',
                  render: (v) => clients.find((c) => c.id === v)?.clientCode ?? v,
                  width: 100,
                },
                {
                  title: 'Portfolio',
                  dataIndex: 'portfolioId',
                  render: (v) => <span className="mono">{portfolios.find((p) => p.id === v)?.code}</span>,
                },
                {
                  title: 'Value',
                  dataIndex: 'portfolioValue',
                  align: 'right',
                  render: (v) => <span className="mono">{num(v)}</span>,
                },
                {
                  title: 'Fee',
                  dataIndex: 'feeAccrued',
                  align: 'right',
                  render: (v) => <span className="mono">{num(v, 2)}</span>,
                },
              ]}
            />
          </Card>
        </Col>
      </Row>
    </>
  )
}
