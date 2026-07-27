import { useMemo, useState } from 'react'
import {
  Alert,
  App,
  Button,
  Card,
  Col,
  Descriptions,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
} from 'antd'
import { MailOutlined, ThunderboltOutlined } from '@ant-design/icons'
import type { BrokerInstruction, EquityDeal } from '../../domain/types'
import { useAppDispatch, useAppSelector } from '../../store'
import { instructionGenerated, instructionPatched } from '../../store/equitySlice'
import { dealPatched, executionCaptured } from '../../store/tradingSlice'
import { exportPdf, htmlTable } from '../../domain/exportFile'
import { Callout, PageHead, Tile, lkr, num } from '../../components/common'

/**
 * Aggregation, block execution and broker instructions — EFO-07, 09, 10, 21,
 * 25, 26, 28.
 *
 * The dealing desk works in blocks: every client's buy for one stock is added
 * up and sent to the broker as a single order. What comes back is one executed
 * quantity at one average price, which is then **pro-rated back** to each
 * client in the proportion they contributed. The client lines are never netted
 * against each other (EFO-08) — a buy for one client and a sell for another are
 * two separate instructions.
 */
export default function BrokerBlock() {
  return (
    <>
      <PageHead
        title="Block Execution & Broker Instructions"
        kind="screen"
        subtitle="Aggregate approved deals into one order per broker per stock, send the instruction, then pro-rate the fill back across every client that contributed."
      />
      <Callout kind="screen" icon="📤">
        Buys and sells are aggregated <strong>separately</strong> and never netted across clients.
        One stock produces exactly one email per broker, so a broker never receives the same
        order twice in different messages.
      </Callout>
      <Tabs
        items={[
          { key: 'block', label: 'Aggregate & execute', children: <BlockTab /> },
          { key: 'instructions', label: 'Instructions sent', children: <InstructionsTab /> },
          { key: 'executions', label: 'Trade executions', children: <ExecutionsTab /> },
        ]}
      />
    </>
  )
}

// ---------------------------------------------------------------- EFO-09, 10, 21, 26
function BlockTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const user = useAppSelector((s) => s.session.user)
  const deals = useAppSelector((s) => s.trading.deals)
  const clients = useAppSelector((s) => s.clients)
  const accounts = useAppSelector((s) => s.accounts)
  const portfolios = useAppSelector((s) => s.portfolios)

  const [selectedKey, setSelectedKey] = useState<string>()
  const [blockQty, setBlockQty] = useState<number>(0)
  const [blockPrice, setBlockPrice] = useState<number>(0)
  const [preview, setPreview] = useState<BrokerInstruction | undefined>()

  /** EFO-09/21: one group per broker + stock + side. */
  const blocks = useMemo(() => {
    const map = new Map<string, EquityDeal[]>()
    deals
      .filter((d) => d.status === 'Approved' || d.status === 'Instruction_Sent')
      .forEach((d) => {
        const key = `${d.broker}||${d.instrument}||${d.side}`
        map.set(key, [...(map.get(key) ?? []), d])
      })
    return [...map.entries()].map(([key, list]) => {
      const [broker, instrument, side] = key.split('||')
      return {
        key,
        broker,
        instrument,
        side: side as 'Buy' | 'Sell',
        deals: list,
        quantity: list.reduce((s, d) => s + d.quantity, 0),
        value: list.reduce((s, d) => s + d.quantity * d.price, 0),
        sent: list.every((d) => d.status === 'Instruction_Sent'),
      }
    })
  }, [deals])

  const block = blocks.find((b) => b.key === selectedKey) ?? blocks[0]

  /** EFO-10: the fill is split in the proportion each client contributed. */
  const proRata = useMemo(() => {
    if (!block || blockQty <= 0) return []
    const total = block.quantity || 1
    let allocated = 0
    return block.deals.map((d, i) => {
      const share = d.quantity / total
      // The last line takes the rounding remainder so the block reconciles exactly.
      const qty =
        i === block.deals.length - 1
          ? blockQty - allocated
          : Math.round((blockQty * share) / 10) * 10
      allocated += qty
      return {
        deal: d,
        client: clients.find((c) => c.id === d.clientId)?.legalName ?? d.clientId,
        portfolio: portfolios.find((p) => p.id === d.portfolioId)?.code ?? '',
        ordered: d.quantity,
        sharePct: share * 100,
        allocatedQty: qty,
        consideration: qty * blockPrice,
      }
    })
  }, [block, blockQty, blockPrice, clients, portfolios])

  function generate() {
    if (!block) return
    const instruction: BrokerInstruction = {
      id: `BI-${Math.floor(Math.random() * 9000 + 1000)}`,
      broker: block.broker,
      instrument: block.instrument,
      side: block.side,
      dealIds: block.deals.map((d) => d.id),
      lines: block.deals.map((d) => ({
        cdsAccountNo: accounts.find((a) => a.id === d.cdsAccountId)?.accountNo ?? '—',
        cdsAccountName:
          accounts.find((a) => a.id === d.cdsAccountId)?.accountName ??
          clients.find((c) => c.id === d.clientId)?.legalName ??
          '—',
        quantity: d.quantity,
        price: d.price,
      })),
      totalQuantity: block.quantity,
      price: block.deals[0]?.price ?? 0,
      generatedBy: user,
      generatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      status: 'Generated',
    }
    dispatch(instructionGenerated(instruction))
    block.deals.forEach((d) =>
      dispatch(
        dealPatched({
          id: d.id,
          patch: { status: 'Instruction_Sent' },
          note: `Included in broker instruction ${instruction.id}`,
        }),
      ),
    )
    setPreview(instruction)
    setBlockQty(block.quantity)
    setBlockPrice(block.deals[0]?.price ?? 0)
    message.success(`${instruction.id} generated — one email to ${block.broker} for ${block.instrument}`)
  }

  /** Apply the pro-rated fill to every underlying deal. */
  function applyFill() {
    if (!block || proRata.length === 0) return
    proRata.forEach((r) => {
      if (r.allocatedQty <= 0) return
      dispatch(
        executionCaptured({
          id: r.deal.id,
          portfolioId: r.deal.portfolioId,
          instrument: r.deal.instrument,
          side: r.deal.side,
          execution: {
            quantity: r.allocatedQty,
            avgPrice: blockPrice,
            broker: block.broker,
            contractNote: `BLOCK/${block.broker.split(' ')[0]}/${new Date().toISOString().slice(0, 10)}`,
            tradeDate: new Date().toISOString().slice(0, 10),
            capturedBy: user,
            capturedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
          },
        }),
      )
    })
    message.success(
      `${num(blockQty)} ${block.instrument} at ${num(blockPrice, 2)} allocated across ${proRata.length} client line(s)`,
    )
  }

  function printInstruction(i: BrokerInstruction) {
    exportPdf(
      `Broker instruction ${i.id}`,
      `<h1>Dealing instruction — ${i.side.toUpperCase()} ${i.instrument}</h1>
       <div class="sub">To: ${i.broker} · Reference ${i.id} · ${i.generatedAt} · Lynear Wealth Management</div>
       ${htmlTable(
         ['CDS account', 'Account name', 'Stock', 'Buy / Sell', 'Quantity', 'Price'],
         i.lines.map((l) => [
           l.cdsAccountNo,
           l.cdsAccountName,
           i.instrument,
           i.side,
           l.quantity.toLocaleString(),
           l.price.toFixed(2),
         ]),
         [4, 5],
       )}
       <p><strong>Total ${i.side.toLowerCase()} quantity: ${i.totalQuantity.toLocaleString()}</strong> at an indicative ${i.price.toFixed(2)}.
       Price to be confirmed on execution.</p>`,
    )
  }

  return (
    <>
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} md={6}>
          <Tile label="Blocks ready" value={blocks.filter((b) => !b.sent).length} foot="Approved and not yet instructed" accent="workflow" />
        </Col>
        <Col xs={12} md={6}>
          <Tile label="Client lines" value={blocks.reduce((s, b) => s + b.deals.length, 0)} foot="Never netted against each other" accent="screen" />
        </Col>
        <Col xs={12} md={6}>
          <Tile label="Buy value" value={lkr(blocks.filter((b) => b.side === 'Buy').reduce((s, b) => s + b.value, 0))} foot="Aggregated separately" accent="approval" />
        </Col>
        <Col xs={12} md={6}>
          <Tile label="Sell value" value={lkr(blocks.filter((b) => b.side === 'Sell').reduce((s, b) => s + b.value, 0))} foot="Aggregated separately" accent="backend" />
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={11}>
          <Card title="Aggregated blocks" styles={{ body: { padding: 0 } }}>
            <Table
              rowKey="key"
              size="small"
              pagination={false}
              dataSource={blocks}
              rowClassName={(r) => (r.key === block?.key ? 'hl-row clickable' : 'clickable')}
              onRow={(r) => ({
                onClick: () => {
                  setSelectedKey(r.key)
                  setBlockQty(r.quantity)
                  setBlockPrice(r.deals[0]?.price ?? 0)
                },
              })}
              locale={{ emptyText: 'No approved deals waiting — approve a bucket first' }}
              columns={[
                {
                  title: 'Block',
                  render: (_, b) => (
                    <div>
                      <Space size={6}>
                        <Tag color={b.side === 'Buy' ? 'green' : 'red'} bordered={false}>{b.side}</Tag>
                        <span className="mono" style={{ fontWeight: 600 }}>{b.instrument}</span>
                      </Space>
                      <div className="muted" style={{ fontSize: 12 }}>{b.broker}</div>
                    </div>
                  ),
                },
                { title: 'Lines', render: (_, b) => b.deals.length, width: 70, align: 'right' },
                {
                  title: 'Quantity',
                  dataIndex: 'quantity',
                  align: 'right',
                  render: (v) => <span className="mono">{num(v)}</span>,
                },
                {
                  title: 'Value',
                  dataIndex: 'value',
                  align: 'right',
                  render: (v) => <span className="mono">{num(v)}</span>,
                },
                {
                  title: '',
                  width: 90,
                  render: (_, b) =>
                    b.sent ? <Tag color="gold" bordered={false}>sent</Tag> : null,
                },
              ]}
            />
          </Card>
        </Col>

        <Col xs={24} lg={13}>
          {block ? (
            <>
              <Card
                title={`${block.side} ${block.instrument} · ${block.broker}`}
                extra={
                  <Space>
                    <Button icon={<MailOutlined />} onClick={generate} disabled={block.sent}>
                      {block.sent ? 'Instruction sent' : 'Generate instruction'}
                    </Button>
                  </Space>
                }
                style={{ marginBottom: 16 }}
              >
                <Descriptions size="small" column={{ xs: 1, md: 3 }}>
                  <Descriptions.Item label="Client lines">{block.deals.length}</Descriptions.Item>
                  <Descriptions.Item label="Ordered quantity">{num(block.quantity)}</Descriptions.Item>
                  <Descriptions.Item label="Indicative value">{lkr(block.value)}</Descriptions.Item>
                </Descriptions>

                <div className="section-title" style={{ marginTop: 16 }}>
                  Broker came back with
                </div>
                <Space wrap align="end">
                  <div>
                    <div className="muted" style={{ fontSize: 12 }}>Executed quantity</div>
                    <InputNumber
                      value={blockQty}
                      step={100}
                      min={0}
                      max={block.quantity}
                      style={{ width: 160 }}
                      onChange={(v) => setBlockQty(v ?? 0)}
                    />
                  </div>
                  <div>
                    <div className="muted" style={{ fontSize: 12 }}>Average price</div>
                    <InputNumber
                      value={blockPrice}
                      step={0.25}
                      style={{ width: 140 }}
                      onChange={(v) => setBlockPrice(v ?? 0)}
                    />
                  </div>
                  <Button type="primary" icon={<ThunderboltOutlined />} onClick={applyFill} disabled={blockQty <= 0}>
                    Pro-rate across clients
                  </Button>
                </Space>

                {blockQty < block.quantity && blockQty > 0 && (
                  <Alert
                    type="warning"
                    showIcon
                    style={{ marginTop: 12 }}
                    message={`Partial fill — ${num(block.quantity - blockQty)} of ${num(block.quantity)} unexecuted`}
                    description="Each client receives their share of what was filled, in the proportion they ordered."
                  />
                )}
              </Card>

              <Card title="Pro-rata allocation" styles={{ body: { padding: 0 } }}>
                <Table
                  rowKey={(r) => r.deal.id}
                  size="small"
                  pagination={false}
                  dataSource={proRata}
                  locale={{ emptyText: 'Enter the executed quantity to see the split' }}
                  summary={(rows) => (
                    <Table.Summary.Row>
                      <Table.Summary.Cell index={0} colSpan={3}><strong>Total</strong></Table.Summary.Cell>
                      <Table.Summary.Cell index={3} align="right">
                        <strong className="mono">{num(rows.reduce((s, r) => s + r.allocatedQty, 0))}</strong>
                      </Table.Summary.Cell>
                      <Table.Summary.Cell index={4} align="right">
                        <strong className="mono">{num(rows.reduce((s, r) => s + r.consideration, 0))}</strong>
                      </Table.Summary.Cell>
                    </Table.Summary.Row>
                  )}
                  columns={[
                    { title: 'Deal', render: (_, r) => <span className="mono">{r.deal.id}</span>, width: 110 },
                    {
                      title: 'Client · portfolio',
                      render: (_, r) => (
                        <div>
                          <div style={{ fontSize: 13 }}>{r.client}</div>
                          <span className="mono muted">{r.portfolio}</span>
                        </div>
                      ),
                    },
                    {
                      title: 'Ordered',
                      dataIndex: 'ordered',
                      align: 'right',
                      render: (v, r) => (
                        <div>
                          <div className="mono">{num(v)}</div>
                          <span className="muted" style={{ fontSize: 11 }}>{r.sharePct.toFixed(1)}%</span>
                        </div>
                      ),
                    },
                    {
                      title: 'Allocated',
                      dataIndex: 'allocatedQty',
                      align: 'right',
                      render: (v) => <strong className="mono">{num(v)}</strong>,
                    },
                    {
                      title: 'Consideration',
                      dataIndex: 'consideration',
                      align: 'right',
                      render: (v) => <span className="mono">{num(v)}</span>,
                    },
                  ]}
                />
              </Card>
            </>
          ) : (
            <Card>
              <span className="muted">Approve a deal bucket to see blocks here.</span>
            </Card>
          )}
        </Col>
      </Row>

      <Modal
        open={!!preview}
        title={`Broker instruction — ${preview?.id}`}
        onCancel={() => setPreview(undefined)}
        okText="Print / save as PDF"
        onOk={() => preview && printInstruction(preview)}
        width={680}
      >
        {preview && (
          <>
            <Descriptions size="small" column={2} style={{ marginBottom: 12 }}>
              <Descriptions.Item label="To">{preview.broker}</Descriptions.Item>
              <Descriptions.Item label="Stock">{preview.instrument}</Descriptions.Item>
              <Descriptions.Item label="Side">{preview.side}</Descriptions.Item>
              <Descriptions.Item label="Total quantity">{num(preview.totalQuantity)}</Descriptions.Item>
            </Descriptions>
            <Table
              rowKey="cdsAccountNo"
              size="small"
              pagination={false}
              dataSource={preview.lines}
              columns={[
                { title: 'CDS account', dataIndex: 'cdsAccountNo', render: (v) => <span className="mono">{v}</span> },
                { title: 'Account name', dataIndex: 'cdsAccountName' },
                { title: 'Quantity', dataIndex: 'quantity', align: 'right', render: (v) => num(v) },
                { title: 'Price', dataIndex: 'price', align: 'right', render: (v) => num(v, 2) },
              ]}
            />
          </>
        )}
      </Modal>
    </>
  )
}

// ---------------------------------------------------------------- EFO-25, 28
function InstructionsTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const instructions = useAppSelector((s) => s.equityFo.instructions)
  const [amendFor, setAmendFor] = useState<BrokerInstruction | undefined>()
  const [newPrice, setNewPrice] = useState(0)

  return (
    <>
      <Callout kind="screen" icon="✉">
        The price on an instruction is expected to change once the broker responds — amending it
        keeps the original on the record with the time it was revised.
      </Callout>

      <Card styles={{ body: { padding: 0 } }}>
        <Table
          rowKey="id"
          size="small"
          pagination={false}
          dataSource={instructions}
          expandable={{
            expandedRowRender: (i) => (
              <Table
                rowKey="cdsAccountNo"
                size="small"
                pagination={false}
                dataSource={i.lines}
                columns={[
                  { title: 'CDS account', dataIndex: 'cdsAccountNo', render: (v) => <span className="mono">{v}</span> },
                  { title: 'Account name', dataIndex: 'cdsAccountName' },
                  { title: 'Quantity', dataIndex: 'quantity', align: 'right', render: (v) => num(v) },
                  { title: 'Price', dataIndex: 'price', align: 'right', render: (v) => num(v, 2) },
                ]}
              />
            ),
          }}
          columns={[
            { title: 'Ref', dataIndex: 'id', width: 110, render: (v) => <span className="mono">{v}</span> },
            { title: 'Broker', dataIndex: 'broker' },
            { title: 'Stock', dataIndex: 'instrument', width: 130, render: (v) => <span className="mono">{v}</span> },
            {
              title: 'Side',
              dataIndex: 'side',
              width: 80,
              render: (v) => <Tag color={v === 'Buy' ? 'green' : 'red'} bordered={false}>{v}</Tag>,
            },
            {
              title: 'Quantity',
              dataIndex: 'totalQuantity',
              align: 'right',
              render: (v) => <span className="mono">{num(v)}</span>,
            },
            {
              title: 'Price',
              width: 150,
              render: (_, i) =>
                i.amendedPrice ? (
                  <Space size={4}>
                    <span className="mono muted" style={{ textDecoration: 'line-through' }}>{num(i.price, 2)}</span>
                    <strong className="mono">{num(i.amendedPrice, 2)}</strong>
                  </Space>
                ) : (
                  <span className="mono">{num(i.price, 2)}</span>
                ),
            },
            { title: 'Lines', render: (_, i) => i.lines.length, width: 70, align: 'right' },
            {
              title: 'Status',
              dataIndex: 'status',
              width: 110,
              render: (v) => <Tag bordered={false}>{v}</Tag>,
            },
            {
              title: '',
              width: 200,
              render: (_, i) => (
                <Space size={6}>
                  <Button
                    size="small"
                    onClick={() => {
                      setAmendFor(i)
                      setNewPrice(i.amendedPrice ?? i.price)
                    }}
                  >
                    Amend price
                  </Button>
                  <Button
                    size="small"
                    danger
                    onClick={() => {
                      dispatch(instructionPatched({ id: i.id, patch: { status: 'Cancelled' } }))
                      message.success(`${i.id} cancelled — a cancellation notice goes to ${i.broker}`)
                    }}
                  >
                    Cancel
                  </Button>
                </Space>
              ),
            },
          ]}
        />
      </Card>

      <Modal
        open={!!amendFor}
        title={`Amend price — ${amendFor?.id}`}
        okText="Send amendment"
        onOk={() => {
          if (!amendFor) return
          dispatch(
            instructionPatched({
              id: amendFor.id,
              patch: {
                amendedPrice: newPrice,
                amendedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
                status: 'Amended',
              },
            }),
          )
          setAmendFor(undefined)
          message.success(
            `Amendment emailed — subject "Lynear Order Amendment - ${amendFor.id}"`,
          )
        }}
        onCancel={() => setAmendFor(undefined)}
      >
        <div className="callout callout-screen" style={{ marginBottom: 14 }}>
          <span className="ico">✉</span>
          <div>
            The amendment email follows a fixed template — subject{' '}
            <span className="mono">Lynear Order Amendment - {amendFor?.id}</span>, body listing the
            revised price and quantity.
          </div>
        </div>
        <Space>
          <div>
            <div className="muted" style={{ fontSize: 12 }}>Revised price</div>
            <InputNumber value={newPrice} step={0.25} onChange={(v) => setNewPrice(v ?? 0)} />
          </div>
          <div>
            <div className="muted" style={{ fontSize: 12 }}>Quantity (unchanged)</div>
            <Input value={num(amendFor?.totalQuantity ?? 0)} disabled style={{ width: 140 }} />
          </div>
        </Space>
      </Modal>
    </>
  )
}

// ---------------------------------------------------------------- EFO-28
function ExecutionsTab() {
  const deals = useAppSelector((s) => s.trading.deals)
  const clients = useAppSelector((s) => s.clients)
  const accounts = useAppSelector((s) => s.accounts)
  const [clientFilter, setClientFilter] = useState<string | undefined>()
  const [instrumentFilter, setInstrumentFilter] = useState<string | undefined>()

  const rows = deals
    .filter((d) => d.status === 'Instruction_Sent' || d.status === 'Executed')
    .filter((d) => !clientFilter || d.clientId === clientFilter)
    .filter((d) => !instrumentFilter || d.instrument === instrumentFilter)

  return (
    <Card
      title="Orders sent to brokers"
      extra={
        <Space wrap>
          <Select
            allowClear
            placeholder="Filter by client"
            style={{ width: 220 }}
            value={clientFilter}
            onChange={setClientFilter}
            options={clients.map((c) => ({ value: c.id, label: c.legalName }))}
          />
          <Select
            allowClear
            placeholder="Filter by company"
            style={{ width: 200 }}
            value={instrumentFilter}
            onChange={setInstrumentFilter}
            options={[...new Set(deals.map((d) => d.instrument))].map((v) => ({ value: v, label: v }))}
          />
        </Space>
      }
      styles={{ body: { padding: 0 } }}
    >
      <Table
        rowKey="id"
        size="small"
        pagination={{ pageSize: 10, hideOnSinglePage: true }}
        dataSource={rows}
        columns={[
          {
            title: 'Account name',
            render: (_, d) => clients.find((c) => c.id === d.clientId)?.legalName ?? d.clientId,
          },
          {
            title: 'CDS account',
            render: (_, d) => (
              <span className="mono">
                {accounts.find((a) => a.id === d.cdsAccountId)?.accountNo ?? '—'}
              </span>
            ),
          },
          { title: 'Ticker', dataIndex: 'instrument', width: 130, render: (v) => <span className="mono">{v}</span> },
          {
            title: 'Buy / Sell',
            dataIndex: 'side',
            width: 90,
            render: (v) => <Tag color={v === 'Buy' ? 'green' : 'red'} bordered={false}>{v}</Tag>,
          },
          {
            title: 'Quantity',
            dataIndex: 'quantity',
            align: 'right',
            render: (v) => <span className="mono">{num(v)}</span>,
          },
          {
            title: 'Price',
            align: 'right',
            render: (_, d) => (
              <span className="mono">{num(d.execution?.avgPrice ?? d.price, 2)}</span>
            ),
          },
          { title: 'Broker', dataIndex: 'broker', responsive: ['lg'] },
          {
            title: 'Remarks',
            dataIndex: 'pmNote',
            ellipsis: true,
            render: (v) => <span className="muted" style={{ fontSize: 12 }}>{v || '—'}</span>,
          },
          {
            title: 'Status',
            dataIndex: 'status',
            width: 140,
            render: (v: string) => <Tag bordered={false}>{v.replace('_', ' ')}</Tag>,
          },
        ]}
      />
    </Card>
  )
}
