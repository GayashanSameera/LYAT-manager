import { useState } from 'react'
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
  Select,
  Space,
  Switch,
  Table,
  Tabs,
  Tag,
} from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import type {
  Client,
  CounterpartyCheck,
  FeeAssetClass,
  FeeTier,
  Nominee,
  PortfolioFee,
  ValuationMethod,
  WhtRate,
} from '../../domain/types'
import { VALUATION_METHODS } from '../../domain/types'
import { useAppDispatch, useAppSelector } from '../../store'
import { submitForApproval } from '../../store/approvalsSlice'
import { clientPatched } from '../../store/entitiesSlice'
import {
  computeFee,
  feeAdded,
  feeSuperseded,
  valuationSet,
  whtAdded,
  whtSuperseded,
} from '../../store/clientAdminSlice'
import { Callout, StatusTag, holdingValue, lkr, num } from '../../components/common'

const ASSET_CLASSES: FeeAssetClass[] = ['Equity', 'Fixed Income', 'Unit Trust']
const TAX_TYPES = [
  'WHT — Interest income',
  'WHT — Dividend',
  'WHT — Dividend (foreign holder)',
  'WHT — Capital gain',
  'AIT — Advance income tax',
]

/**
 * The client-administration records that sit outside the client record itself:
 * fees (SC-11), withholding tax (SC-12), security valuation method (SC-07),
 * nominees (SC-15) and counterparty checks (SC-14).
 */
export default function ClientAdmin({ client }: { client: Client }) {
  return (
    <Tabs
      items={[
        { key: 'fees', label: 'Fees', children: <FeesTab client={client} /> },
        { key: 'wht', label: 'Withholding tax', children: <WhtTab client={client} /> },
        { key: 'valuation', label: 'Security valuation', children: <ValuationTab client={client} /> },
        { key: 'nominees', label: `Nominees (${client.nominees.length})`, children: <NomineeTab client={client} /> },
        {
          key: 'counterparty',
          label: `Counterparty checks (${client.counterpartyChecks.length})`,
          children: <CounterpartyTab client={client} />,
        },
      ]}
    />
  )
}

// ---------------------------------------------------------------- fees (SC-11)
function FeesTab({ client }: { client: Client }) {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const { role, user } = useAppSelector((s) => s.session)
  const portfolios = useAppSelector((s) => s.portfolios.filter((p) => p.clientId === client.id))
  const fees = useAppSelector((s) => s.clientAdmin.fees.filter((f) => f.clientId === client.id))
  const [open, setOpen] = useState(false)
  const [form] = Form.useForm()
  const [tiers, setTiers] = useState<FeeTier[]>([])
  const [portfolioId, setPortfolioId] = useState(portfolios[0]?.id)

  const portfolio = portfolios.find((p) => p.id === portfolioId)
  const live = fees.find((f) => f.portfolioId === portfolioId && f.status === 'Active')
  const value = portfolio
    ? portfolio.holdings.reduce((s, h) => s + holdingValue(h), 0) + portfolio.cashBalance
    : 0
  const computed = computeFee(live, value)

  function addTier() {
    form.validateFields(['assetClass', 'instrumentType', 'fromAmount', 'ratePct']).then((v) => {
      setTiers([
        ...tiers,
        {
          id: `T-${tiers.length + 1}-${Math.floor(Math.random() * 900)}`,
          assetClass: v.assetClass,
          instrumentType: v.instrumentType,
          fromAmount: v.fromAmount ?? 0,
          toAmount: v.toAmount,
          ratePct: v.ratePct,
        },
      ])
      form.setFieldsValue({ fromAmount: v.toAmount ?? undefined, toAmount: undefined })
    })
  }

  function save() {
    form.validateFields(['portfolioId', 'fromDate']).then((v) => {
      if (tiers.length === 0) {
        message.warning('Add at least one fee tier')
        return
      }
      const existing = fees.find((f) => f.portfolioId === v.portfolioId && f.status === 'Active')
      const fee: PortfolioFee = {
        id: `PFEE-${Math.floor(Math.random() * 900 + 100)}`,
        clientId: client.id,
        portfolioId: v.portfolioId,
        fromDate: dayjs(v.fromDate).format('YYYY-MM-DD'),
        toDate: v.toDate ? dayjs(v.toDate).format('YYYY-MM-DD') : undefined,
        minPortfolio: v.minPortfolio ?? 0,
        maxPortfolio: v.maxPortfolio,
        tiers,
        vatPct: v.vatPct ?? 18,
        ssclPct: v.ssclPct ?? 2.5,
        status: 'Pending Approval',
        createdBy: user,
        createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      }
      // CO-36: the superseded schedule is closed, never deleted.
      if (existing) {
        dispatch(
          feeSuperseded({
            oldId: existing.id,
            replacement: fee,
            asOf: dayjs(v.fromDate).format('YYYY-MM-DD'),
          }),
        )
      } else {
        dispatch(feeAdded(fee))
      }
      const result = dispatch(
        submitForApproval(
          {
            entity: 'PortfolioFee',
            entityId: fee.id,
            entityLabel: `Fee schedule — ${portfolios.find((p) => p.id === v.portfolioId)?.code}`,
            action: existing ? 'UPDATE' : 'CREATE',
            payload: { status: 'Active', tiers: tiers.length },
            source: 'Client fees screen',
            sourceKind: 'screen',
          },
          { name: user, role },
        ),
      )
      setOpen(false)
      setTiers([])
      form.resetFields()
      message.info(
        existing
          ? `${fee.id} raised (${result.approvalId}). The previous schedule is closed at ${dayjs(v.fromDate).format('DD MMM YYYY')} and retained.`
          : `${fee.id} raised — ${result.approvalId}`,
      )
    })
  }

  return (
    <>
      <Callout kind="screen" icon="💰">
        Fees are tiered: each band of portfolio value is charged at its own rate, per instrument
        type and asset class, and VAT and SSCL are added on top. Amending a schedule closes the
        old one with a To Date — historical fees are never overwritten.
      </Callout>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={13}>
          <Card
            title="Fee schedules"
            styles={{ body: { padding: 0 } }}
            extra={
              <Button type="primary" size="small" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
                Add fee schedule
              </Button>
            }
          >
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={fees}
              expandable={{
                expandedRowRender: (f) => (
                  <Table
                    rowKey="id"
                    size="small"
                    pagination={false}
                    dataSource={f.tiers}
                    columns={[
                      { title: 'Asset class', dataIndex: 'assetClass', width: 120 },
                      { title: 'Instrument type', dataIndex: 'instrumentType' },
                      {
                        title: 'Band',
                        render: (_, t) => (
                          <span className="mono">
                            {num(t.fromAmount)} – {t.toAmount ? num(t.toAmount) : '∞'}
                          </span>
                        ),
                      },
                      {
                        title: 'Rate',
                        dataIndex: 'ratePct',
                        width: 80,
                        align: 'right',
                        render: (v) => `${v}%`,
                      },
                    ]}
                  />
                ),
              }}
              columns={[
                { title: 'Ref', dataIndex: 'id', width: 100, render: (v) => <span className="mono">{v}</span> },
                {
                  title: 'Portfolio',
                  dataIndex: 'portfolioId',
                  width: 120,
                  render: (v) => (
                    <span className="mono">{portfolios.find((p) => p.id === v)?.code ?? v}</span>
                  ),
                },
                { title: 'From', dataIndex: 'fromDate', width: 110 },
                {
                  title: 'To',
                  dataIndex: 'toDate',
                  width: 110,
                  render: (v) => v ?? <span className="muted">open</span>,
                },
                { title: 'Tiers', render: (_, f) => f.tiers.length, width: 70, align: 'right' },
                {
                  title: 'Status',
                  dataIndex: 'status',
                  width: 130,
                  render: (v) => <StatusTag status={v} />,
                },
              ]}
            />
          </Card>
        </Col>

        <Col xs={24} lg={11}>
          <Card
            title="What this portfolio is charged"
            extra={
              <Select
                size="small"
                value={portfolioId}
                onChange={setPortfolioId}
                style={{ width: 160 }}
                options={portfolios.map((p) => ({ value: p.id, label: p.code }))}
              />
            }
          >
            {live ? (
              <>
                <Descriptions size="small" column={1}>
                  <Descriptions.Item label="Portfolio value">{lkr(value)}</Descriptions.Item>
                  <Descriptions.Item label="Schedule">
                    <span className="mono">{live.id}</span> from {live.fromDate}
                  </Descriptions.Item>
                </Descriptions>
                <Table
                  rowKey="tier"
                  size="small"
                  pagination={false}
                  dataSource={computed.lines}
                  columns={[
                    { title: 'Tier', dataIndex: 'tier' },
                    {
                      title: 'Value in band',
                      dataIndex: 'base',
                      align: 'right',
                      render: (v) => <span className="mono">{num(v)}</span>,
                    },
                    {
                      title: 'Annual fee',
                      dataIndex: 'amount',
                      align: 'right',
                      render: (v) => <span className="mono">{num(v)}</span>,
                    },
                  ]}
                  summary={() => (
                    <>
                      <Table.Summary.Row>
                        <Table.Summary.Cell index={0} colSpan={2}><strong>Gross fee</strong></Table.Summary.Cell>
                        <Table.Summary.Cell index={2} align="right">
                          <span className="mono">{num(computed.gross)}</span>
                        </Table.Summary.Cell>
                      </Table.Summary.Row>
                      <Table.Summary.Row>
                        <Table.Summary.Cell index={0} colSpan={2}>VAT {live.vatPct}%</Table.Summary.Cell>
                        <Table.Summary.Cell index={2} align="right">
                          <span className="mono">{num(computed.vat)}</span>
                        </Table.Summary.Cell>
                      </Table.Summary.Row>
                      <Table.Summary.Row>
                        <Table.Summary.Cell index={0} colSpan={2}>SSCL {live.ssclPct}%</Table.Summary.Cell>
                        <Table.Summary.Cell index={2} align="right">
                          <span className="mono">{num(computed.sscl)}</span>
                        </Table.Summary.Cell>
                      </Table.Summary.Row>
                      <Table.Summary.Row>
                        <Table.Summary.Cell index={0} colSpan={2}><strong>Total payable</strong></Table.Summary.Cell>
                        <Table.Summary.Cell index={2} align="right">
                          <strong className="mono">{num(computed.total)}</strong>
                        </Table.Summary.Cell>
                      </Table.Summary.Row>
                    </>
                  )}
                />
              </>
            ) : (
              <Alert
                type="warning"
                showIcon
                message="No active fee schedule for this portfolio"
                description="Fees cannot accrue until a schedule is added and approved."
              />
            )}
          </Card>
        </Col>
      </Row>

      <Modal
        open={open}
        title="Add fee schedule"
        okText="Save & submit"
        onOk={save}
        onCancel={() => setOpen(false)}
        width={760}
      >
        <Form
          form={form}
          layout="vertical"
          size="small"
          initialValues={{
            portfolioId: portfolios[0]?.id,
            fromDate: portfolios[0]?.activationDate ? dayjs(portfolios[0].activationDate) : dayjs(),
            minPortfolio: 0,
            vatPct: 18,
            ssclPct: 2.5,
            assetClass: 'Equity',
            instrumentType: 'Listed equity',
            fromAmount: 0,
            ratePct: 1.5,
          }}
        >
          <Row gutter={12}>
            <Col span={8}>
              <Form.Item name="portfolioId" label="Portfolio" rules={[{ required: true }]}>
                <Select
                  options={portfolios.map((p) => ({ value: p.id, label: `${p.code} — ${p.name}` }))}
                  onChange={(v) => {
                    const p = portfolios.find((x) => x.id === v)
                    // CO-36: From Date defaults to the portfolio start date.
                    if (p?.activationDate) form.setFieldValue('fromDate', dayjs(p.activationDate))
                    // CO-37: the asset class follows the portfolio, it is not re-picked.
                    const detected: FeeAssetClass =
                      p?.portfolioType === 'Fixed Income' || p?.portfolioType === 'Cash Management'
                        ? 'Fixed Income'
                        : 'Equity'
                    form.setFieldsValue({
                      assetClass: detected,
                      instrumentType: detected === 'Fixed Income' ? 'T-Bill / T-Bond' : 'Listed equity',
                    })
                  }}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="fromDate" label="From date" rules={[{ required: true }]} tooltip="Defaults to the portfolio start date (CO-36)">
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="toDate" label="To date">
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="minPortfolio" label="Minimum portfolio">
                <InputNumber style={{ width: '100%' }} step={1_000_000} />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="maxPortfolio" label="Maximum portfolio">
                <InputNumber style={{ width: '100%' }} step={1_000_000} />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="vatPct" label="VAT %">
                <InputNumber style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="ssclPct" label="SSCL %">
                <InputNumber style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>

          <div className="section-title">Tiers — each band charged at its own rate</div>
          <Row gutter={8} align="bottom">
            <Col span={5}>
              <Form.Item name="assetClass" label="Asset class">
                <Select options={ASSET_CLASSES.map((v) => ({ value: v, label: v }))} />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="instrumentType" label="Instrument type">
                <Select
                  options={[
                    'Listed equity',
                    'T-Bill / T-Bond',
                    'Repo',
                    'Fixed Deposit',
                    'Debenture',
                    'Commercial Paper',
                    'Unit Trust',
                  ].map((v) => ({ value: v, label: v }))}
                />
              </Form.Item>
            </Col>
            <Col span={4}>
              <Form.Item name="fromAmount" label="From">
                <InputNumber style={{ width: '100%' }} step={1_000_000} />
              </Form.Item>
            </Col>
            <Col span={4}>
              <Form.Item name="toAmount" label="To">
                <InputNumber style={{ width: '100%' }} step={1_000_000} />
              </Form.Item>
            </Col>
            <Col span={3}>
              <Form.Item name="ratePct" label="Rate %">
                <InputNumber style={{ width: '100%' }} step={0.05} />
              </Form.Item>
            </Col>
            <Col span={2}>
              <Form.Item>
                <Button onClick={addTier} icon={<PlusOutlined />} />
              </Form.Item>
            </Col>
          </Row>

          <Table
            rowKey="id"
            size="small"
            pagination={false}
            dataSource={tiers}
            locale={{ emptyText: 'No tiers yet — e.g. first 20M at 1.75%, next 20M at 1.5%' }}
            columns={[
              { title: 'Asset class', dataIndex: 'assetClass' },
              { title: 'Instrument', dataIndex: 'instrumentType' },
              {
                title: 'Band',
                render: (_, t) => (
                  <span className="mono">
                    {num(t.fromAmount)} – {t.toAmount ? num(t.toAmount) : '∞'}
                  </span>
                ),
              },
              { title: 'Rate', dataIndex: 'ratePct', render: (v) => `${v}%`, width: 70 },
              {
                title: '',
                width: 60,
                render: (_, t) => (
                  <Button size="small" type="text" danger onClick={() => setTiers(tiers.filter((x) => x.id !== t.id))}>
                    remove
                  </Button>
                ),
              },
            ]}
          />
        </Form>
      </Modal>
    </>
  )
}

// ---------------------------------------------------------------- WHT (SC-12)
function WhtTab({ client }: { client: Client }) {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const { role, user } = useAppSelector((s) => s.session)
  const rates = useAppSelector((s) => s.clientAdmin.wht.filter((w) => w.clientId === client.id))
  const [form] = Form.useForm()

  const current = rates.filter((r) => !r.supersededBy)
  const historic = rates.filter((r) => r.supersededBy)

  function add() {
    form.validateFields().then((v) => {
      // Duplicate check: one live rate per tax type.
      const existing = current.find((r) => r.taxType === v.taxType)
      const rate: WhtRate = {
        id: `WHT-${Math.floor(Math.random() * 900 + 100)}`,
        clientId: client.id,
        taxType: v.taxType,
        ratePct: v.exempt ? 0 : v.ratePct,
        fromDate: dayjs(v.fromDate).format('YYYY-MM-DD'),
        toDate: v.toDate ? dayjs(v.toDate).format('YYYY-MM-DD') : undefined,
        exempt: !!v.exempt,
        note: v.note,
        createdBy: user,
        createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      }
      if (existing) {
        dispatch(
          whtSuperseded({
            oldId: existing.id,
            replacement: rate,
            asOf: dayjs(v.fromDate).subtract(1, 'day').format('YYYY-MM-DD'),
          }),
        )
      } else {
        dispatch(whtAdded(rate))
      }
      const result = dispatch(
        submitForApproval(
          {
            entity: 'WhtRate',
            entityId: rate.id,
            entityLabel: `WHT — ${client.legalName} · ${v.taxType}`,
            action: existing ? 'UPDATE' : 'CREATE',
            payload: { ratePct: rate.ratePct, exempt: rate.exempt },
            source: 'Client WHT screen',
            sourceKind: 'screen',
          },
          { name: user, role },
        ),
      )
      form.resetFields()
      message.info(
        existing
          ? `${rate.id} raised (${result.approvalId}) — the previous rate is retained with a To Date`
          : `${rate.id} raised — ${result.approvalId}`,
      )
    })
  }

  return (
    <>
      <Callout kind="screen" icon="🧾">
        Withholding tax is held at <strong>client</strong> level, not portfolio level, because
        the rate follows who the client is — a foreign holder is exempt on equity dividends
        regardless of which portfolio holds the share.
      </Callout>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={9}>
          <Card title="Add / amend a rate" size="small">
            <Form
              form={form}
              layout="vertical"
              size="small"
              initialValues={{ taxType: TAX_TYPES[0], ratePct: 5, fromDate: dayjs(), exempt: false }}
            >
              <Form.Item name="taxType" label="Tax type" rules={[{ required: true }]}>
                <Select options={TAX_TYPES.map((v) => ({ value: v, label: v }))} />
              </Form.Item>
              <Row gutter={10}>
                <Col span={12}>
                  <Form.Item name="ratePct" label="Rate %" rules={[{ required: true }]}>
                    <InputNumber style={{ width: '100%' }} step={0.05} />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="exempt" label="Exempt" valuePropName="checked">
                    <Switch size="small" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="fromDate" label="From date" rules={[{ required: true }]}>
                    <DatePicker style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="toDate" label="To date">
                    <DatePicker style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
              </Row>
              <Form.Item name="note" label="Note">
                <Input.TextArea rows={2} placeholder="Foreign clients are exempt from WHT on equity dividends" />
              </Form.Item>
              <Space>
                <Button onClick={() => form.resetFields()}>Clear</Button>
                <Button type="primary" onClick={add}>Save</Button>
              </Space>
            </Form>
          </Card>
        </Col>

        <Col xs={24} lg={15}>
          <Card title="Rates in force" styles={{ body: { padding: 0 } }} style={{ marginBottom: 16 }}>
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={current}
              columns={[
                { title: 'Ref', dataIndex: 'id', width: 100, render: (v) => <span className="mono">{v}</span> },
                { title: 'Tax type', dataIndex: 'taxType' },
                {
                  title: 'Rate',
                  width: 110,
                  align: 'right',
                  render: (_, r) =>
                    r.exempt ? (
                      <Tag color="green" bordered={false}>exempt</Tag>
                    ) : (
                      <span className="mono">{r.ratePct}%</span>
                    ),
                },
                { title: 'From', dataIndex: 'fromDate', width: 110 },
                { title: 'To', dataIndex: 'toDate', width: 110, render: (v) => v ?? <span className="muted">open</span> },
              ]}
            />
          </Card>

          <Card title="Superseded rates — retained for history" styles={{ body: { padding: 0 } }}>
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={historic}
              locale={{ emptyText: 'Nothing superseded yet' }}
              columns={[
                { title: 'Ref', dataIndex: 'id', width: 100, render: (v) => <span className="mono">{v}</span> },
                { title: 'Tax type', dataIndex: 'taxType' },
                { title: 'Rate', dataIndex: 'ratePct', width: 90, align: 'right', render: (v) => `${v}%` },
                { title: 'Applied', render: (_, r) => `${r.fromDate} → ${r.toDate ?? '—'}` },
                { title: 'Replaced by', dataIndex: 'supersededBy', width: 120, render: (v) => <span className="mono">{v}</span> },
              ]}
            />
          </Card>
        </Col>
      </Row>
    </>
  )
}

// ---------------------------------------------------------------- valuation (SC-07)
function ValuationTab({ client }: { client: Client }) {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const { role, user } = useAppSelector((s) => s.session)
  const portfolios = useAppSelector((s) => s.portfolios.filter((p) => p.clientId === client.id))
  const valuations = useAppSelector((s) => s.clientAdmin.valuations)
  const [portfolioId, setPortfolioId] = useState(portfolios[0]?.id)
  const [method, setMethod] = useState<ValuationMethod>(VALUATION_METHODS[0])

  const existing = valuations.find((v) => v.portfolioId === portfolioId)

  function apply() {
    if (!portfolioId) return
    if (existing?.method === method) {
      message.warning(`${method} is already applied to this portfolio`)
      return
    }
    const record = {
      id: `SV-${Math.floor(Math.random() * 900 + 100)}`,
      portfolioId,
      method,
      fromDate: dayjs().format('YYYY-MM-DD'),
      createdBy: user,
    }
    dispatch(valuationSet(record))
    const result = dispatch(
      submitForApproval(
        {
          entity: 'SecurityValuation',
          entityId: record.id,
          entityLabel: `Valuation method — ${portfolios.find((p) => p.id === portfolioId)?.code}`,
          action: existing ? 'UPDATE' : 'CREATE',
          payload: { method },
          source: 'Security valuation screen',
          sourceKind: 'screen',
        },
        { name: user, role },
      ),
    )
    message.info(`${method} set — ${result.approvalId}`)
  }

  return (
    <>
      <Callout kind="screen" icon="⚖">
        One valuation method governs <strong>every security in a portfolio</strong> — mixing
        methods inside one portfolio is not allowed, because the resulting valuation would not
        be comparable with itself.
      </Callout>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={10}>
          <Card title="Apply a valuation method" size="small">
            <Form layout="vertical" size="small">
              <Form.Item label="Portfolio">
                <Select
                  value={portfolioId}
                  onChange={setPortfolioId}
                  options={portfolios.map((p) => ({ value: p.id, label: `${p.code} — ${p.name}` }))}
                />
              </Form.Item>
              <Form.Item label="Valuation method">
                <Select
                  value={method}
                  onChange={setMethod}
                  options={VALUATION_METHODS.map((v) => ({ value: v, label: v }))}
                />
              </Form.Item>
              {existing && (
                <Alert
                  type="info"
                  showIcon
                  style={{ marginBottom: 12 }}
                  message={`Currently ${existing.method}, applied from ${existing.fromDate}`}
                />
              )}
              <Button type="primary" onClick={apply}>Apply</Button>
            </Form>
          </Card>
        </Col>
        <Col xs={24} lg={14}>
          <Card title="Methods by portfolio" styles={{ body: { padding: 0 } }}>
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={valuations.filter((v) => portfolios.some((p) => p.id === v.portfolioId))}
              columns={[
                {
                  title: 'Portfolio',
                  dataIndex: 'portfolioId',
                  render: (v) => <span className="mono">{portfolios.find((p) => p.id === v)?.code ?? v}</span>,
                },
                { title: 'Method', dataIndex: 'method' },
                { title: 'From', dataIndex: 'fromDate', width: 120 },
                { title: 'Set by', dataIndex: 'createdBy', width: 140 },
              ]}
            />
          </Card>
        </Col>
      </Row>
    </>
  )
}

// ---------------------------------------------------------------- nominees (SC-15)
function NomineeTab({ client }: { client: Client }) {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const { role, user } = useAppSelector((s) => s.session)
  const [form] = Form.useForm()

  const total = client.nominees.reduce((s, n) => s + n.nominationPct, 0)

  function add() {
    form.validateFields().then((v) => {
      if (client.nominees.some((n) => n.nic === v.nic)) {
        message.error('This nominee is already in the profile')
        return
      }
      if (total + Number(v.nominationPct) > 100) {
        message.error(`Nomination percentages would total ${total + Number(v.nominationPct)}% — the maximum is 100%`)
        return
      }
      const nominee: Nominee = {
        id: `NOM-${Math.floor(Math.random() * 900 + 100)}`,
        name: v.name,
        contactNo: v.contactNo,
        nic: v.nic,
        address: v.address,
        nominationPct: Number(v.nominationPct),
        poaAllowsNomination: v.poaAllowsNomination === 'yes',
        documents: [],
      }
      dispatch(
        clientPatched({ id: client.id, patch: { nominees: [...client.nominees, nominee] } }),
      )
      const result = dispatch(
        submitForApproval(
          {
            entity: 'Nominee',
            entityId: nominee.id,
            entityLabel: `Nominee — ${nominee.name} for ${client.legalName}`,
            action: 'CREATE',
            payload: { name: nominee.name, pct: nominee.nominationPct },
            source: 'Nominee screen',
            sourceKind: 'screen',
          },
          { name: user, role },
        ),
      )
      form.resetFields()
      message.info(`${nominee.name} added — ${result.approvalId}`)
    })
  }

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} lg={9}>
        <Card title="Add nominee" size="small">
          <Form form={form} layout="vertical" size="small" initialValues={{ poaAllowsNomination: 'yes' }}>
            <Form.Item name="name" label="Nominee name" rules={[{ required: true }]}>
              <Input />
            </Form.Item>
            <Row gutter={10}>
              <Col span={12}>
                <Form.Item name="nic" label="NIC" rules={[{ required: true }]}>
                  <Input />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="contactNo" label="Contact number" rules={[{ required: true }]}>
                  <Input />
                </Form.Item>
              </Col>
            </Row>
            <Form.Item name="address" label="Address">
              <Input.TextArea rows={2} />
            </Form.Item>
            <Row gutter={10}>
              <Col span={12}>
                <Form.Item name="nominationPct" label="Nomination %" rules={[{ required: true }]}>
                  <InputNumber style={{ width: '100%' }} min={1} max={100} />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="poaAllowsNomination" label="POA allows nomination">
                  <Select options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]} />
                </Form.Item>
              </Col>
            </Row>
            <Space>
              <Button onClick={() => form.resetFields()}>Clear</Button>
              <Button type="primary" onClick={add}>Add</Button>
            </Space>
          </Form>
        </Card>
      </Col>
      <Col xs={24} lg={15}>
        <Card
          title="Nominees"
          styles={{ body: { padding: 0 } }}
          extra={
            <Tag color={total === 100 ? 'green' : total > 100 ? 'red' : 'default'} bordered={false}>
              {total}% nominated
            </Tag>
          }
        >
          <Table
            rowKey="id"
            size="small"
            pagination={false}
            dataSource={client.nominees}
            locale={{ emptyText: 'No nominees recorded' }}
            columns={[
              { title: 'Name', dataIndex: 'name', render: (v) => <strong>{v}</strong> },
              { title: 'NIC', dataIndex: 'nic', render: (v) => <span className="mono">{v}</span> },
              { title: 'Contact', dataIndex: 'contactNo' },
              { title: 'Address', dataIndex: 'address', ellipsis: true, responsive: ['lg'] },
              {
                title: 'Share',
                dataIndex: 'nominationPct',
                width: 80,
                align: 'right',
                render: (v) => `${v}%`,
              },
              {
                title: 'POA allows',
                dataIndex: 'poaAllowsNomination',
                width: 110,
                render: (v) => (v ? <Tag color="green" bordered={false}>yes</Tag> : <Tag bordered={false}>no</Tag>),
              },
            ]}
          />
        </Card>
      </Col>
    </Row>
  )
}

// ---------------------------------------------------------------- counterparty checks (SC-14)
function CounterpartyTab({ client }: { client: Client }) {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const { role, user } = useAppSelector((s) => s.session)
  const counterparties = useAppSelector((s) => s.master.counterparties)
  const [kind, setKind] = useState<CounterpartyCheck['kind']>('Repo / T-Bill / T-Bond')
  const [form] = Form.useForm()

  function add() {
    form.validateFields().then((v) => {
      if (client.counterpartyChecks.some((c) => c.accountNo === v.accountNo && c.kind === kind)) {
        message.error('This counterparty account is already recorded')
        return
      }
      const check: CounterpartyCheck = {
        id: `CPC-${Math.floor(Math.random() * 900 + 100)}`,
        kind,
        counterparty: v.counterparty,
        identificationNo: v.identificationNo,
        accountNo: v.accountNo,
        bank: v.bank,
        branch: v.branch,
        currency: v.currency,
        approvalLevel: v.approvalLevel,
        status: 'Active',
      }
      dispatch(
        clientPatched({
          id: client.id,
          patch: { counterpartyChecks: [...client.counterpartyChecks, check] },
        }),
      )
      const result = dispatch(
        submitForApproval(
          {
            entity: 'CounterpartyCheck',
            entityId: check.id,
            entityLabel: `Counterparty check — ${check.counterparty} (${kind})`,
            action: 'CREATE',
            payload: { accountNo: check.accountNo },
            source: 'Counterparty checks screen',
            sourceKind: 'screen',
          },
          { name: user, role },
        ),
      )
      form.resetFields()
      message.info(`${check.counterparty} recorded — ${result.approvalId}`)
    })
  }

  const rows = client.counterpartyChecks.filter((c) => c.kind === kind)

  return (
    <>
      <Callout kind="screen" icon="🔗">
        Before a client can deal with a counterparty, the account they will settle through has to
        exist and be checked. The three tabs cover government securities and repo, unit trust, and
        savings accounts.
      </Callout>

      <Tabs
        activeKey={kind}
        onChange={(k) => setKind(k as CounterpartyCheck['kind'])}
        items={(['Repo / T-Bill / T-Bond', 'Unit Trust', 'Savings Account'] as const).map((k) => ({
          key: k,
          label: k,
          children: (
            <Row gutter={[16, 16]}>
              <Col xs={24} lg={9}>
                <Card title={`Add — ${k}`} size="small">
                  <Form form={form} layout="vertical" size="small">
                    <Form.Item name="counterparty" label="Counterparty" rules={[{ required: true }]}>
                      <Select
                        showSearch
                        options={counterparties.map((c) => ({ value: c.name, label: `${c.name} (${c.types.join(', ')})` }))}
                      />
                    </Form.Item>
                    {k === 'Unit Trust' && (
                      <Form.Item name="identificationNo" label="Identification number">
                        <Input placeholder="UT-IDN-4471" />
                      </Form.Item>
                    )}
                    <Form.Item name="accountNo" label="Account number" rules={[{ required: true }]}>
                      <Input />
                    </Form.Item>
                    {k === 'Savings Account' && (
                      <>
                        <Row gutter={10}>
                          <Col span={12}>
                            <Form.Item name="bank" label="Bank">
                              <Input />
                            </Form.Item>
                          </Col>
                          <Col span={12}>
                            <Form.Item name="branch" label="Branch">
                              <Input />
                            </Form.Item>
                          </Col>
                          <Col span={12}>
                            <Form.Item name="currency" label="Currency">
                              <Select options={['LKR', 'USD', 'EUR'].map((v) => ({ value: v, label: v }))} />
                            </Form.Item>
                          </Col>
                          <Col span={12}>
                            <Form.Item name="approvalLevel" label="Approval level">
                              <Select
                                options={['Operations', 'Head of Operations', 'CEO / Director'].map((v) => ({
                                  value: v,
                                  label: v,
                                }))}
                              />
                            </Form.Item>
                          </Col>
                        </Row>
                      </>
                    )}
                    <Space>
                      <Button onClick={() => form.resetFields()}>Clear</Button>
                      <Button type="primary" onClick={add}>Save</Button>
                    </Space>
                  </Form>
                </Card>
              </Col>
              <Col xs={24} lg={15}>
                <Card title={`${k} accounts`} styles={{ body: { padding: 0 } }}>
                  <Table
                    rowKey="id"
                    size="small"
                    pagination={false}
                    dataSource={rows}
                    locale={{ emptyText: 'None recorded for this client' }}
                    columns={[
                      { title: 'Counterparty', dataIndex: 'counterparty' },
                      {
                        title: 'Account no.',
                        dataIndex: 'accountNo',
                        render: (v) => <span className="mono">{v}</span>,
                      },
                      ...(k === 'Unit Trust'
                        ? [{ title: 'Identification', dataIndex: 'identificationNo' }]
                        : []),
                      ...(k === 'Savings Account'
                        ? [
                            { title: 'Bank', dataIndex: 'bank' },
                            { title: 'Currency', dataIndex: 'currency', width: 90 },
                            { title: 'Approval level', dataIndex: 'approvalLevel' },
                          ]
                        : []),
                      {
                        title: 'Status',
                        dataIndex: 'status',
                        width: 100,
                        render: (v: string) => <StatusTag status={v} />,
                      },
                    ]}
                  />
                </Card>
              </Col>
            </Row>
          ),
        }))}
      />
    </>
  )
}
