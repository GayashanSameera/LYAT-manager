import { useMemo, useState } from 'react'
import {
  Alert,
  App,
  Button,
  Card,
  Col,
  Form,
  Input,
  InputNumber,
  Radio,
  Row,
  Segmented,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
} from 'antd'
import { CalculatorOutlined, SaveOutlined, ThunderboltOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import type { AllocationScope, AssetAllocation, TargetAllocation } from '../../domain/types'
import { useAppDispatch, useAppSelector } from '../../store'
import { assetAllocationSet, evaluateRules, targetsSet } from '../../store/equitySlice'
import { Callout, PageHead, Tile, holdingValue, lkr, num } from '../../components/common'
import { StackedShareBar } from '../../components/charts'

/**
 * The planning bridge between a mandate and a trade — EFO-01..06, 18, 19, 22.
 *
 * The rule that shapes every field here: **the rupee value is what is saved**.
 * Percentages are calculator conveniences and are never persisted, because a
 * percentage stops describing the agreed amount the moment prices move.
 */
export default function AllocationScreen() {
  return (
    <>
      <PageHead
        title="Asset & Target Allocation"
        kind="screen"
        subtitle="Split the client's money between equity and fixed income, set a target rupee amount per share, and read off exactly what has to be bought or sold to get there. The rupee figure is the one that is saved."
      />

      <Callout kind="screen" icon="🧮">
        Percentages on this screen are a <strong>calculator</strong>. What is stored against the
        client is the rupee amount, so tomorrow's price move changes the deviation — not the
        agreement.
      </Callout>

      <Tabs
        items={[
          { key: 'asset', label: '1 · Asset allocation', children: <AssetAllocationTab /> },
          { key: 'target', label: '2 · Target allocation', children: <TargetAllocationTab /> },
          { key: 'summary', label: '3 · Allocation summary', children: <SummaryTab /> },
        ]}
      />
    </>
  )
}

// ---------------------------------------------------------------- 1 · asset allocation
function AssetAllocationTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const user = useAppSelector((s) => s.session.user)
  const clients = useAppSelector((s) => s.clients)
  const portfolios = useAppSelector((s) => s.portfolios)
  const allocations = useAppSelector((s) => s.equityFo.assetAllocations)

  const [clientId, setClientId] = useState(clients[0]?.id)
  const [mode, setMode] = useState<'percent' | 'rupee'>('percent')
  const [equityPct, setEquityPct] = useState(55)
  const [fiPct, setFiPct] = useState(40)
  const [utPct, setUtPct] = useState(0)
  const [equityLkr, setEquityLkr] = useState(0)
  const [fiLkr, setFiLkr] = useState(0)
  const [utLkr, setUtLkr] = useState(0)

  const mine = portfolios.filter((p) => p.clientId === clientId && p.status === 'Active')
  const basis = mine.reduce(
    (s, p) => s + p.holdings.reduce((t, h) => t + holdingValue(h), 0) + p.cashBalance,
    0,
  )
  const current = allocations.find((a) => a.clientId === clientId)

  // Two input paths: total value + percentages, or rupee amounts typed directly.
  const computed =
    mode === 'percent'
      ? {
          equity: Math.round((basis * equityPct) / 100),
          fi: Math.round((basis * fiPct) / 100),
          ut: Math.round((basis * utPct) / 100),
        }
      : { equity: equityLkr, fi: fiLkr, ut: utLkr }
  const cash = Math.max(basis - computed.equity - computed.fi - computed.ut, 0)
  const over = computed.equity + computed.fi + computed.ut > basis

  function save() {
    const record: AssetAllocation = {
      id: `AA-${Math.floor(Math.random() * 900 + 100)}`,
      clientId: clientId!,
      basisValue: basis,
      equityLkr: computed.equity,
      fixedIncomeLkr: computed.fi,
      unitTrustLkr: computed.ut,
      cashLkr: cash,
      setBy: user,
      setAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    }
    dispatch(assetAllocationSet(record))
    message.success(
      `Saved as rupee amounts — equity ${lkr(record.equityLkr)}, fixed income ${lkr(record.fixedIncomeLkr)}`,
    )
  }

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} lg={10}>
        <Card title="Set the split" size="small">
          <Form layout="vertical" size="small">
            <Form.Item label="Client">
              <Select
                value={clientId}
                onChange={setClientId}
                options={clients.map((c) => ({ value: c.id, label: `${c.clientCode} — ${c.legalName}` }))}
              />
            </Form.Item>
            <Form.Item label="Total portfolio value">
              <Input value={lkr(basis)} disabled />
            </Form.Item>
            <Form.Item label="How would you like to enter it?">
              <Segmented
                value={mode}
                onChange={(v) => setMode(v as 'percent' | 'rupee')}
                options={[
                  { value: 'percent', label: 'By percentage' },
                  { value: 'rupee', label: 'By rupee amount' },
                ]}
              />
            </Form.Item>

            {mode === 'percent' ? (
              <Row gutter={10}>
                <Col span={8}>
                  <Form.Item label="Equity %">
                    <InputNumber style={{ width: '100%' }} value={equityPct} min={0} max={100} onChange={(v) => setEquityPct(v ?? 0)} />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item label="Fixed income %">
                    <InputNumber style={{ width: '100%' }} value={fiPct} min={0} max={100} onChange={(v) => setFiPct(v ?? 0)} />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item label="Unit trust %">
                    <InputNumber style={{ width: '100%' }} value={utPct} min={0} max={100} onChange={(v) => setUtPct(v ?? 0)} />
                  </Form.Item>
                </Col>
              </Row>
            ) : (
              <Row gutter={10}>
                <Col span={8}>
                  <Form.Item label="Equity LKR">
                    <InputNumber style={{ width: '100%' }} value={equityLkr} step={1_000_000} onChange={(v) => setEquityLkr(v ?? 0)} />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item label="Fixed income LKR">
                    <InputNumber style={{ width: '100%' }} value={fiLkr} step={1_000_000} onChange={(v) => setFiLkr(v ?? 0)} />
                  </Form.Item>
                </Col>
                <Col span={8}>
                  <Form.Item label="Unit trust LKR">
                    <InputNumber style={{ width: '100%' }} value={utLkr} step={1_000_000} onChange={(v) => setUtLkr(v ?? 0)} />
                  </Form.Item>
                </Col>
              </Row>
            )}

            {over && (
              <Alert
                type="error"
                showIcon
                style={{ marginBottom: 12 }}
                message="The split exceeds the portfolio value"
              />
            )}

            <Table
              size="small"
              pagination={false}
              rowKey="k"
              style={{ marginBottom: 12 }}
              dataSource={[
                { k: 'Equity', v: computed.equity } as { k: string; v: number },
                { k: 'Fixed income', v: computed.fi },
                { k: 'Unit trust', v: computed.ut },
                { k: 'Cash (residual)', v: cash },
              ]}
              columns={[
                { title: 'Asset class', dataIndex: 'k' },
                {
                  title: 'Amount saved',
                  dataIndex: 'v',
                  align: 'right',
                  render: (v: number) => <strong className="mono">{num(v)}</strong>,
                },
                {
                  title: 'Implied %',
                  align: 'right',
                  width: 100,
                  render: (_: unknown, r: { v: number }) => (
                    <span className="muted">{basis ? ((r.v / basis) * 100).toFixed(1) : '0.0'}%</span>
                  ),
                },
              ]}
            />

            <Button type="primary" icon={<SaveOutlined />} onClick={save} disabled={over || !basis}>
              Save allocation
            </Button>
          </Form>
        </Card>
      </Col>

      <Col xs={24} lg={14}>
        {current && (
          <Card title="Allocation in force" style={{ marginBottom: 16 }}>
            <StackedShareBar
              data={[
                { label: 'Equity', value: current.equityLkr },
                { label: 'Fixed income', value: current.fixedIncomeLkr },
                { label: 'Unit trust', value: current.unitTrustLkr },
                { label: 'Cash', value: current.cashLkr },
              ].filter((d) => d.value > 0)}
              format={(v) => lkr(v)}
            />
            <div className="muted" style={{ fontSize: 12.5, marginTop: 12 }}>
              Agreed on a basis of {lkr(current.basisValue)} by {current.setBy} on {current.setAt}.
              The rupee amounts above are what the system holds — the percentages under the bar are
              recalculated from them each time you look.
            </div>
          </Card>
        )}

        <Card title="Every client's split" styles={{ body: { padding: 0 } }}>
          <Table
            rowKey="id"
            size="small"
            pagination={false}
            dataSource={allocations}
            columns={[
              {
                title: 'Client',
                dataIndex: 'clientId',
                render: (v) => clients.find((c) => c.id === v)?.legalName ?? v,
              },
              {
                title: 'Equity',
                dataIndex: 'equityLkr',
                align: 'right',
                render: (v) => <span className="mono">{num(v)}</span>,
              },
              {
                title: 'Fixed income',
                dataIndex: 'fixedIncomeLkr',
                align: 'right',
                render: (v) => <span className="mono">{num(v)}</span>,
              },
              {
                title: 'Cash',
                dataIndex: 'cashLkr',
                align: 'right',
                render: (v) => <span className="mono">{num(v)}</span>,
              },
              { title: 'Set by', dataIndex: 'setBy', width: 130, responsive: ['lg'] },
            ]}
          />
        </Card>
      </Col>
    </Row>
  )
}

// ---------------------------------------------------------------- 2 · target allocation
function TargetAllocationTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const user = useAppSelector((s) => s.session.user)
  const clients = useAppSelector((s) => s.clients)
  const marketData = useAppSelector((s) => s.master.marketData)
  const targets = useAppSelector((s) => s.equityFo.targets)
  const allocations = useAppSelector((s) => s.equityFo.assetAllocations)
  const advisorCodes = useAppSelector((s) => s.users.advisorCodes)

  const [scope, setScope] = useState<AllocationScope>('Single client')
  const [clientId, setClientId] = useState(clients[0]?.id)
  const [groupId, setGroupId] = useState(advisorCodes[0]?.id)
  const [instrument, setInstrument] = useState(marketData[0]?.instrument)
  const [mode, setMode] = useState<'percent' | 'rupee'>('rupee')
  const [amount, setAmount] = useState(5_000_000)
  const [pct, setPct] = useState(10)

  /** Which clients this write will touch. */
  const scopedClients = useMemo(() => {
    if (scope === 'All clients') return clients.map((c) => c.id)
    if (scope === 'Client group')
      return advisorCodes.find((a) => a.id === groupId)?.clientIds ?? []
    return clientId ? [clientId] : []
  }, [scope, clients, advisorCodes, groupId, clientId])

  function amountFor(cid: string) {
    if (mode === 'rupee') return amount
    // The percentage is applied to that client's equity allocation, then saved
    // as rupees — the percentage itself is discarded.
    const equity = allocations.find((a) => a.clientId === cid)?.equityLkr ?? 0
    return Math.round((equity * pct) / 100)
  }

  function apply() {
    const rows: TargetAllocation[] = scopedClients.map((cid) => ({
      id: `TA-${Math.floor(Math.random() * 9000 + 100)}`,
      clientId: cid,
      instrument,
      targetLkr: amountFor(cid),
      setBy: user,
      setAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    }))
    dispatch(targetsSet(rows))
    const zeroed = rows.filter((r) => r.targetLkr === 0).length
    message.success(
      `${instrument} target written for ${rows.length} client(s)${
        zeroed ? ` — ${zeroed} left uninvested today (target 0)` : ''
      }`,
    )
  }

  const rows = targets.map((t) => ({
    ...t,
    clientName: clients.find((c) => c.id === t.clientId)?.legalName ?? t.clientId,
    equityLkr: allocations.find((a) => a.clientId === t.clientId)?.equityLkr ?? 0,
  }))

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} lg={9}>
        <Card title="Set a target" size="small">
          <Form layout="vertical" size="small">
            <Form.Item label="Apply to">
              <Radio.Group
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                optionType="button"
                buttonStyle="solid"
                options={['Single client', 'All clients', 'Client group']}
              />
            </Form.Item>

            {scope === 'Single client' && (
              <Form.Item label="Client">
                <Select
                  value={clientId}
                  onChange={setClientId}
                  options={clients.map((c) => ({ value: c.id, label: c.legalName }))}
                />
              </Form.Item>
            )}
            {scope === 'Client group' && (
              <Form.Item label="Group (Investment Advisor Code)">
                <Select
                  value={groupId}
                  onChange={setGroupId}
                  options={advisorCodes.map((a) => ({
                    value: a.id,
                    label: `${a.code} — ${a.name} (${a.clientIds.length} clients)`,
                  }))}
                />
              </Form.Item>
            )}

            <Form.Item label="Stock">
              <Select
                value={instrument}
                onChange={setInstrument}
                options={marketData.map((m) => ({ value: m.instrument, label: `${m.instrument} — ${m.name}` }))}
              />
            </Form.Item>

            <Form.Item label="Target">
              <Segmented
                value={mode}
                onChange={(v) => setMode(v as 'percent' | 'rupee')}
                options={[
                  { value: 'rupee', label: 'Rupee amount' },
                  { value: 'percent', label: '% of equity book' },
                ]}
              />
            </Form.Item>

            {mode === 'rupee' ? (
              <Form.Item label="Target amount (LKR)">
                <InputNumber style={{ width: '100%' }} value={amount} step={500_000} min={0} onChange={(v) => setAmount(v ?? 0)} />
              </Form.Item>
            ) : (
              <Form.Item label="Target % of the equity allocation" extra="Converted to rupees per client and saved as rupees">
                <InputNumber style={{ width: '100%' }} value={pct} min={0} max={100} onChange={(v) => setPct(v ?? 0)} />
              </Form.Item>
            )}

            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 12 }}
              message={`Writes ${scopedClients.length} target row(s)`}
              description="A target of zero means no investment in that stock today — that is a valid instruction, not an error."
            />

            <Button type="primary" icon={<CalculatorOutlined />} onClick={apply} disabled={scopedClients.length === 0}>
              Apply target
            </Button>
          </Form>
        </Card>
      </Col>

      <Col xs={24} lg={15}>
        <Card title="Targets on file" styles={{ body: { padding: 0 } }}>
          <Table
            rowKey="id"
            size="small"
            pagination={{ pageSize: 12, hideOnSinglePage: true }}
            dataSource={rows}
            columns={[
              { title: 'Client', dataIndex: 'clientName' },
              { title: 'Stock', dataIndex: 'instrument', width: 140, render: (v) => <span className="mono">{v}</span> },
              {
                title: 'Target (saved)',
                dataIndex: 'targetLkr',
                align: 'right',
                render: (v) => <strong className="mono">{num(v)}</strong>,
              },
              {
                title: 'Implied % of equity',
                align: 'right',
                width: 150,
                render: (_, r) => (
                  <span className="muted">
                    {r.equityLkr ? ((r.targetLkr / r.equityLkr) * 100).toFixed(1) : '—'}%
                  </span>
                ),
              },
              { title: 'Set by', dataIndex: 'setBy', width: 120, responsive: ['lg'] },
              { title: 'When', dataIndex: 'setAt', width: 150, responsive: ['xl'] },
            ]}
          />
        </Card>
      </Col>
    </Row>
  )
}

// ---------------------------------------------------------------- 3 · summary
function SummaryTab() {
  const navigate = useNavigate()
  const clients = useAppSelector((s) => s.clients)
  const portfolios = useAppSelector((s) => s.portfolios)
  const marketData = useAppSelector((s) => s.master.marketData)
  const targets = useAppSelector((s) => s.equityFo.targets)
  const rules = useAppSelector((s) => s.equityFo.rules)
  const [instrument, setInstrument] = useState(marketData[0]?.instrument)

  const md = marketData.find((m) => m.instrument === instrument)
  const price = md?.price ?? 0

  /**
   * EFO-05/06/19/22: for one stock, every client's current and target position
   * side by side, with the deviation in rupees and the quantity to trade.
   */
  const rows = useMemo(() => {
    return clients
      .map((c) => {
        const mine = portfolios.filter((p) => p.clientId === c.id && p.status === 'Active')
        const portfolioValue = mine.reduce(
          (s, p) => s + p.holdings.reduce((t, h) => t + holdingValue(h), 0) + p.cashBalance,
          0,
        )
        const heldQty = mine.reduce(
          (s, p) => s + (p.holdings.find((h) => h.instrument === instrument)?.quantity ?? 0),
          0,
        )
        const currentLkr = heldQty * price
        const target = targets.find((t) => t.clientId === c.id && t.instrument === instrument)
        const targetLkr = target?.targetLkr ?? 0
        const deviation = targetLkr - currentLkr
        const qty = price ? Math.round(deviation / price / 100) * 100 : 0
        const cash = mine.reduce((s, p) => s + p.cashBalance, 0)
        const breaches = evaluateRules(rules, {
          clientId: c.id,
          instrument,
          sector: md?.sector,
          rating: md?.rating,
          side: qty > 0 ? 'Buy' : 'Sell',
          quantity: Math.abs(qty),
          price,
          portfolioValue,
          heldQuantity: heldQty,
          issuedShares: md?.issuedShares,
        })
        return {
          key: c.id,
          clientId: c.id,
          client: c.legalName,
          portfolioValue,
          heldQty,
          currentLkr,
          currentPct: portfolioValue ? (currentLkr / portfolioValue) * 100 : 0,
          targetLkr,
          targetPct: portfolioValue ? (targetLkr / portfolioValue) * 100 : 0,
          deviation,
          qty,
          cash,
          breaches,
          hasTarget: !!target,
        }
      })
      .filter((r) => r.portfolioValue > 0)
  }, [clients, portfolios, instrument, price, targets, rules, md])

  const buys = rows.filter((r) => r.qty > 0)
  const sells = rows.filter((r) => r.qty < 0)

  return (
    <>
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} md={6}>
          <Tile label="Clients with a target" value={rows.filter((r) => r.hasTarget).length} foot={`${rows.length} active books`} accent="workflow" />
        </Col>
        <Col xs={12} md={6}>
          <Tile label="To buy" value={lkr(buys.reduce((s, r) => s + r.deviation, 0))} foot={`${buys.length} client(s)`} accent="screen" />
        </Col>
        <Col xs={12} md={6}>
          <Tile label="To sell" value={lkr(Math.abs(sells.reduce((s, r) => s + r.deviation, 0)))} foot={`${sells.length} client(s)`} accent="approval" />
        </Col>
        <Col xs={12} md={6}>
          <Tile
            label="Compliance blocks"
            value={rows.filter((r) => r.breaches.some((b) => b.enforced)).length}
            foot="Cannot be dealt"
            accent="backend"
          />
        </Col>
      </Row>

      <Card
        title="Current vs target, every client, one stock"
        extra={
          <Select
            value={instrument}
            onChange={setInstrument}
            style={{ width: 260 }}
            options={marketData.map((m) => ({ value: m.instrument, label: `${m.instrument} — ${m.name}` }))}
          />
        }
        styles={{ body: { padding: 0 } }}
      >
        <Table
          rowKey="key"
          size="small"
          pagination={false}
          dataSource={rows}
          columns={[
            { title: 'Client', dataIndex: 'client' },
            {
              title: 'Held',
              dataIndex: 'heldQty',
              align: 'right',
              render: (v) => <span className="mono">{num(v)}</span>,
            },
            {
              title: 'Current',
              align: 'right',
              render: (_, r) => (
                <div>
                  <div className="mono">{num(r.currentLkr)}</div>
                  <span className="muted" style={{ fontSize: 11.5 }}>{r.currentPct.toFixed(1)}%</span>
                </div>
              ),
            },
            {
              title: 'Target',
              align: 'right',
              render: (_, r) =>
                r.hasTarget ? (
                  <div>
                    <div className="mono">{num(r.targetLkr)}</div>
                    <span className="muted" style={{ fontSize: 11.5 }}>{r.targetPct.toFixed(1)}%</span>
                  </div>
                ) : (
                  <span className="muted">no target — not invested today</span>
                ),
            },
            {
              title: 'Deviation',
              align: 'right',
              render: (_, r) =>
                r.hasTarget ? (
                  <span className="mono" style={{ color: r.deviation > 0 ? '#15803D' : r.deviation < 0 ? '#B91C1C' : undefined }}>
                    {r.deviation > 0 ? '+' : ''}
                    {num(r.deviation)}
                  </span>
                ) : (
                  <span className="muted">—</span>
                ),
            },
            {
              title: 'Quantity',
              align: 'right',
              render: (_, r) =>
                r.qty === 0 ? (
                  <span className="muted">—</span>
                ) : (
                  <Space size={4}>
                    <Tag color={r.qty > 0 ? 'green' : 'red'} bordered={false}>
                      {r.qty > 0 ? 'BUY' : 'SELL'}
                    </Tag>
                    <span className="mono">{num(Math.abs(r.qty))}</span>
                  </Space>
                ),
            },
            {
              title: 'Compliance',
              render: (_, r) =>
                r.breaches.length === 0 ? (
                  <span className="muted">clear</span>
                ) : (
                  <Space direction="vertical" size={2}>
                    {r.breaches.map((b) => (
                      <Tag key={b.ruleId} color={b.enforced ? 'red' : 'orange'} bordered={false}>
                        {b.enforced ? 'blocked' : 'note'} · {b.detail}
                      </Tag>
                    ))}
                  </Space>
                ),
            },
            {
              title: '',
              width: 110,
              render: (_, r) =>
                r.qty !== 0 && !r.breaches.some((b) => b.enforced) ? (
                  <Button
                    size="small"
                    onClick={() =>
                      navigate(
                        `/equity/deals?client=${r.clientId}&instrument=${instrument}&qty=${Math.abs(r.qty)}&side=${r.qty > 0 ? 'Buy' : 'Sell'}`,
                      )
                    }
                  >
                    Deal
                  </Button>
                ) : null,
            },
          ]}
        />
      </Card>

      <Card style={{ marginTop: 16 }}>
        <Space wrap>
          <Button
            type="primary"
            icon={<ThunderboltOutlined />}
            onClick={() => navigate('/equity/deals')}
          >
            Take all of these to Deal Entry
          </Button>
          <span className="muted" style={{ fontSize: 12.5 }}>
            Buys and sells are never netted across clients — each client's line is dealt and
            tracked separately, even when they are sent to the broker as one block.
          </span>
        </Space>
      </Card>
    </>
  )
}
