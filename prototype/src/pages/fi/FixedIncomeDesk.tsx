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
  Segmented,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
} from 'antd'
import { FileTextOutlined, PlusOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import type {
  FiDayCount,
  FiDeal,
  FiLetter,
  FiLetterType,
  MaturityInstruction,
  RepoCollateral,
} from '../../domain/types'
import { useAppDispatch, useAppSelector } from '../../store'
import {
  collateralAdded,
  collateralCover,
  coverMarginChanged,
  dayCount,
  haircutChanged,
  haircutFor,
  interestFor,
  isinsRefreshed,
  letterGenerated,
  letterPatched,
  maturityInstructed,
  placementRowsAdded,
  prematureAmount,
  settlementValueFor,
} from '../../store/fixedIncomeSlice'
import { dealAdded, dealHistoryAdded, dealPatched } from '../../store/entitiesSlice'
import { submitForApproval } from '../../store/approvalsSlice'
import { exportPdf, htmlTable } from '../../domain/exportFile'
import { Callout, PageHead, StatusTag, Tile, lkr, num } from '../../components/common'

/**
 * The fixed income desk. Each security type gets its own entry interface
 * because the mechanics genuinely differ — a repo needs collateral and a
 * haircut, a T-Bill needs an ISIN and a settlement value, a deposit needs a
 * day-count convention that varies by counterparty.
 */
export default function FixedIncomeDesk() {
  return (
    <>
      <PageHead
        title="Fixed Income Desk"
        kind="workflow"
        subtitle="Repo, treasury bills and bonds, and deposits — each with its own deal entry, its own settlement mechanics and its own maturity handling."
      />
      <Tabs
        items={[
          { key: 'repo', label: 'Repo', children: <RepoTab /> },
          { key: 'tbill', label: 'T-Bill / T-Bond', children: <TreasuryTab /> },
          { key: 'fd', label: 'Fixed deposits', children: <DepositTab /> },
          { key: 'maturity', label: 'Maturity & rollover', children: <MaturityTab /> },
          { key: 'settlement', label: 'Settlement outputs', children: <SettlementTab /> },
        ]}
      />
    </>
  )
}

// ---------------------------------------------------------------- FI-REP
function RepoTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const { role, user } = useAppSelector((s) => s.session)
  const deals = useAppSelector((s) => s.fixedIncome.filter((d) => d.instrument === 'Repo'))
  const portfolios = useAppSelector((s) => s.portfolios)
  const clients = useAppSelector((s) => s.clients)
  const counterparties = useAppSelector((s) => s.master.counterparties)
  const { collateral, haircuts, isins, coverMarginPct } = useAppSelector((s) => s.fiDesk)

  const [selectedId, setSelectedId] = useState(deals[0]?.id)
  const [open, setOpen] = useState(false)
  const [form] = Form.useForm()
  const [colForm] = Form.useForm()

  const deal = deals.find((d) => d.id === selectedId) ?? deals[0]
  const mine = collateral.filter((c) => c.dealId === deal?.id)
  const maturityValue = deal
    ? deal.faceValue + interestFor(deal.faceValue, deal.rate, deal.tradeDate, deal.maturityDate)
    : 0
  const totalMarket = mine.reduce((s, c) => s + c.marketValue, 0)
  const worstHaircut = mine.length ? Math.max(...mine.map((c) => c.haircutPct)) : 0
  const cover = collateralCover(totalMarket, maturityValue, worstHaircut, coverMarginPct)

  function create() {
    form.validateFields().then((v) => {
      const id = `FID-${Math.floor(Math.random() * 900 + 100)}`
      const maturity = dayjs(v.tradeDate).add(v.tenureDays, 'day')
      const fresh: FiDeal = {
        id,
        instrument: 'Repo',
        clientId: portfolios.find((p) => p.id === v.portfolioId)?.clientId,
        portfolioId: v.portfolioId,
        counterparty: v.counterparty,
        custodian: v.custodian,
        faceValue: v.amount,
        rate: v.rate,
        tradeDate: dayjs(v.tradeDate).format('YYYY-MM-DD'),
        maturityDate: maturity.format('YYYY-MM-DD'),
        stage: 1,
        status: 'Draft',
        securityId: `SEC-REP-${Math.floor(Math.random() * 9000)}`,
        history: [
          {
            at: new Date().toISOString().slice(0, 16).replace('T', ' '),
            text: `Repo entered — ${lkr(v.amount)} for ${v.tenureDays} days at ${v.rate}%`,
          },
        ],
      }
      dispatch(dealAdded(fresh))
      setSelectedId(id)
      setOpen(false)
      form.resetFields()
      message.success(`${id} entered — add collateral before it can be released`)
    })
  }

  function addCollateral() {
    colForm.validateFields().then((v) => {
      if (!deal) return
      const isin = isins.find((i) => i.isin === v.isin)
      // An ISIN the CBSL list does not carry is refused outright.
      if (!isin) {
        message.error(`${v.isin} is not in the government securities database`)
        return
      }
      if (isin.status === 'Matured') {
        message.error(`${v.isin} has matured and cannot be pledged`)
        return
      }
      const marketValue = (v.faceValue * v.price) / 100
      const haircutPct = haircutFor(haircuts, isin.maturityDate)
      const c = collateralCover(marketValue, maturityValue, haircutPct, coverMarginPct)
      const record: RepoCollateral = {
        id: `COL-${Math.floor(Math.random() * 900 + 10)}`,
        dealId: deal.id,
        isin: v.isin,
        faceValue: v.faceValue,
        price: v.price,
        marketValue,
        custodian: deal.custodian,
        haircutPct,
        coverPct: c.coverPct,
        compliant: c.compliant,
      }
      dispatch(collateralAdded(record))
      colForm.resetFields()
      message.success(
        `${v.isin} pledged — ${haircutPct}% haircut applied for its remaining term`,
      )
    })
  }

  function release() {
    if (!deal) return
    if (!cover.compliant && role !== 'Portfolio Manager') {
      message.error(
        `Collateral covers only ${cover.coverPct.toFixed(1)}% — a Portfolio Manager or Head of Operations must approve the shortfall`,
      )
      return
    }
    dispatch(dealPatched({ id: deal.id, patch: { status: 'Awaiting Confirmation', stage: 3, authorisedBy: user } }))
    dispatch(
      dealHistoryAdded({
        id: deal.id,
        text: cover.compliant
          ? `Released by ${user} — collateral covers ${cover.coverPct.toFixed(1)}%`
          : `Released by ${user} with a collateral shortfall of ${(100 + coverMarginPct - cover.coverPct).toFixed(1)}%`,
      }),
    )
    const letter: FiLetter = {
      id: `LTR-${Math.floor(Math.random() * 900 + 10)}`,
      type: 'Deal instruction',
      dealIds: [deal.id],
      counterparty: deal.counterparty,
      generatedBy: user,
      generatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      requiresPhysicalSignature: false,
      status: 'Generated',
    }
    dispatch(letterGenerated(letter))
    message.success(`${deal.id} released — one instruction letter to ${deal.counterparty}`)
  }

  return (
    <>
      <Callout kind="workflow" icon="🔐">
        A repo is secured lending: the counterparty pledges government securities worth more than
        the maturity value. The excess is the regulatory <strong>haircut</strong>, which rises with
        the remaining term, and Compliance sets the margin on top of it.
      </Callout>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={9}>
          <Card
            title="Repo deals"
            size="small"
            styles={{ body: { padding: 0 } }}
            extra={
              <Button size="small" type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
                New repo
              </Button>
            }
          >
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={deals}
              rowClassName={(r) => (r.id === deal?.id ? 'hl-row clickable' : 'clickable')}
              onRow={(r) => ({ onClick: () => setSelectedId(r.id) })}
              columns={[
                { title: 'Deal', dataIndex: 'id', render: (v) => <span className="mono">{v}</span> },
                { title: 'Counterparty', dataIndex: 'counterparty', ellipsis: true },
                {
                  title: 'Amount',
                  dataIndex: 'faceValue',
                  align: 'right',
                  render: (v) => <span className="mono">{num(v)}</span>,
                },
                { title: 'Rate', dataIndex: 'rate', width: 70, align: 'right', render: (v) => `${v}%` },
                {
                  title: 'Status',
                  dataIndex: 'status',
                  width: 150,
                  render: (v) => <StatusTag status={v} />,
                },
              ]}
            />
          </Card>
        </Col>

        <Col xs={24} lg={15}>
          {deal && (
            <>
              <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
                <Col xs={12} md={6}>
                  <Tile label="Investment" value={lkr(deal.faceValue)} foot={`${dayCount(deal.tradeDate, deal.maturityDate, 'Actual/365')} days at ${deal.rate}%`} accent="workflow" />
                </Col>
                <Col xs={12} md={6}>
                  <Tile label="Maturity value" value={lkr(maturityValue)} foot={deal.maturityDate} accent="screen" />
                </Col>
                <Col xs={12} md={6}>
                  <Tile label="Collateral market value" value={lkr(totalMarket)} foot={`${mine.length} security(ies)`} accent="backend" />
                </Col>
                <Col xs={12} md={6}>
                  <Tile
                    label="Cover after haircut"
                    value={`${cover.coverPct.toFixed(1)}%`}
                    foot={`Needs ${100 + coverMarginPct}%`}
                    accent={cover.compliant ? 'screen' : 'approval'}
                  />
                </Col>
              </Row>

              {!cover.compliant && (
                <Alert
                  type="error"
                  showIcon
                  style={{ marginBottom: 16 }}
                  message={`Collateral is short — ${cover.coverPct.toFixed(1)}% against a required ${100 + coverMarginPct}%`}
                  description="Add collateral, or have a Portfolio Manager or Head of Operations approve the shortfall before release."
                />
              )}

              <Card
                title="Collateral"
                extra={
                  <Button type="primary" size="small" onClick={release} disabled={deal.status !== 'Draft'}>
                    {deal.status === 'Draft' ? 'Authorise & generate instruction' : 'Released'}
                  </Button>
                }
                style={{ marginBottom: 16 }}
                styles={{ body: { padding: 0 } }}
              >
                <Table
                  rowKey="id"
                  size="small"
                  pagination={false}
                  dataSource={mine}
                  locale={{ emptyText: 'No collateral pledged yet' }}
                  columns={[
                    { title: 'ISIN', dataIndex: 'isin', render: (v) => <span className="mono">{v}</span> },
                    {
                      title: 'Face value',
                      dataIndex: 'faceValue',
                      align: 'right',
                      render: (v) => <span className="mono">{num(v)}</span>,
                    },
                    { title: 'Price', dataIndex: 'price', width: 90, align: 'right', render: (v) => num(v, 2) },
                    {
                      title: 'Market value',
                      dataIndex: 'marketValue',
                      align: 'right',
                      render: (v) => <span className="mono">{num(v)}</span>,
                    },
                    {
                      title: 'Haircut',
                      dataIndex: 'haircutPct',
                      width: 90,
                      align: 'right',
                      render: (v) => <Tag bordered={false}>{v}%</Tag>,
                    },
                    { title: 'Custodian', dataIndex: 'custodian', responsive: ['lg'] },
                  ]}
                />
                <Form form={colForm} layout="inline" size="small" style={{ padding: 12 }}>
                  <Form.Item name="isin" rules={[{ required: true }]}>
                    <Select
                      showSearch
                      placeholder="ISIN"
                      style={{ width: 190 }}
                      options={isins
                        .filter((i) => i.status !== 'Matured')
                        .map((i) => ({ value: i.isin, label: `${i.isin} · ${i.type}` }))}
                    />
                  </Form.Item>
                  <Form.Item name="faceValue" rules={[{ required: true }]}>
                    <InputNumber placeholder="Face value" step={1_000_000} style={{ width: 150 }} />
                  </Form.Item>
                  <Form.Item name="price" rules={[{ required: true }]} initialValue={98}>
                    <InputNumber placeholder="Price" step={0.05} style={{ width: 100 }} />
                  </Form.Item>
                  <Form.Item>
                    <Button icon={<PlusOutlined />} onClick={addCollateral}>
                      Pledge
                    </Button>
                  </Form.Item>
                </Form>
              </Card>

              <Card title="Haircut bands & margin" size="small">
                <Space wrap align="center" style={{ marginBottom: 12 }}>
                  <span className="muted" style={{ fontSize: 12.5 }}>Compliance margin above maturity value</span>
                  <InputNumber
                    size="small"
                    value={coverMarginPct}
                    min={0}
                    max={50}
                    addonAfter="%"
                    onChange={(v) => v != null && dispatch(coverMarginChanged(v))}
                  />
                </Space>
                <Table
                  rowKey="id"
                  size="small"
                  pagination={false}
                  dataSource={haircuts}
                  columns={[
                    {
                      title: 'Remaining term',
                      render: (_, h) => (h.maxYears >= 99 ? 'Over 8 years' : `Up to ${h.maxYears} year(s)`),
                    },
                    {
                      title: 'Minimum haircut',
                      dataIndex: 'pct',
                      width: 160,
                      render: (v, h) => (
                        <InputNumber
                          size="small"
                          value={v}
                          min={0}
                          max={50}
                          addonAfter="%"
                          onChange={(nv) => nv != null && dispatch(haircutChanged({ id: h.id, pct: nv }))}
                        />
                      ),
                    },
                  ]}
                />
              </Card>
            </>
          )}
        </Col>
      </Row>

      <Modal open={open} title="New repo deal" okText="Enter deal" onOk={create} onCancel={() => setOpen(false)} width={620}>
        <Form
          form={form}
          layout="vertical"
          size="small"
          initialValues={{
            portfolioId: portfolios[0]?.id,
            counterparty: counterparties.find((c) => c.types.includes('Bank'))?.name,
            custodian: 'Central Bank of Sri Lanka',
            amount: 10_000_000,
            rate: 8.4,
            tenureDays: 30,
            tradeDate: dayjs(),
          }}
        >
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="counterparty" label="Counterparty" rules={[{ required: true }]} extra="Existing repo account holders only">
                <Select options={counterparties.filter((c) => !c.types.includes('Custodian')).map((c) => ({ value: c.name, label: `${c.name} (${c.types.join(', ')})` }))} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="portfolioId" label="Client portfolio" rules={[{ required: true }]}>
                <Select
                  options={portfolios.map((p) => ({
                    value: p.id,
                    label: `${p.code} — ${clients.find((c) => c.id === p.clientId)?.clientCode}`,
                  }))}
                />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="amount" label="Amount" rules={[{ required: true }]}>
                <InputNumber style={{ width: '100%' }} step={1_000_000} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="tenureDays" label="Tenure (days)" rules={[{ required: true }]}>
                <InputNumber style={{ width: '100%' }} min={1} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="rate" label="Rate %" rules={[{ required: true }]}>
                <InputNumber style={{ width: '100%' }} step={0.05} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="tradeDate" label="Trade date">
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="custodian" label="Custodian">
                <Select options={counterparties.filter((c) => c.types.includes('Custodian') || c.types.includes('Bank')).map((c) => ({ value: c.name, label: c.name }))} />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </>
  )
}

// ---------------------------------------------------------------- FI-TB
function TreasuryTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const { role, user } = useAppSelector((s) => s.session)
  const deals = useAppSelector((s) =>
    s.fixedIncome.filter((d) => d.instrument === 'T-Bill' || d.instrument === 'T-Bond'),
  )
  const portfolios = useAppSelector((s) => s.portfolios)
  const clients = useAppSelector((s) => s.clients)
  const counterparties = useAppSelector((s) => s.master.counterparties)
  const isins = useAppSelector((s) => s.fiDesk.isins)

  const [type, setType] = useState<'T-Bill' | 'T-Bond'>('T-Bill')
  const [market, setMarket] = useState<'Primary' | 'Secondary'>('Primary')
  const [phase, setPhase] = useState<'1st phase' | '2nd phase'>('1st phase')
  const [isin, setIsin] = useState<string>()
  const [faceValue, setFaceValue] = useState(20_000_000)
  const [yieldPct, setYieldPct] = useState(9.15)
  const [portfolioId, setPortfolioId] = useState(portfolios[0]?.id)
  const [counterparty, setCounterparty] = useState(
    counterparties.find((c) => c.types.includes('Primary Dealer'))?.name,
  )

  const record = isins.find((i) => i.isin === isin)
  const days = record ? dayCount(dayjs().format('YYYY-MM-DD'), record.maturityDate, 'Actual/365') : 0
  const { settlementValue, pricePer100 } = settlementValueFor(faceValue, yieldPct, Math.max(days, 1))
  const staleIsins = isins.filter((i) => dayjs().diff(dayjs(i.updatedOn), 'day') > 7)

  function book() {
    if (!record) {
      message.error('Select an ISIN from the CBSL list')
      return
    }
    if (record.status === 'Matured') {
      message.error(`${record.isin} has matured`)
      return
    }
    if (market === 'Primary' && record.status !== 'Auction notice' && type === 'T-Bill') {
      message.warning(`${record.isin} is not an open auction — booking as a secondary purchase`)
    }
    const id = `FID-${Math.floor(Math.random() * 900 + 100)}`
    const fresh: FiDeal = {
      id,
      instrument: type,
      clientId: portfolios.find((p) => p.id === portfolioId)?.clientId,
      portfolioId: portfolioId!,
      counterparty: counterparty!,
      custodian: 'Central Bank of Sri Lanka',
      faceValue,
      rate: yieldPct,
      tradeDate: dayjs().format('YYYY-MM-DD'),
      maturityDate: record.maturityDate,
      settlementDate: dayjs().add(3, 'day').format('YYYY-MM-DD'),
      stage: 1,
      status: 'Draft',
      market,
      phase: market === 'Primary' ? phase : undefined,
      isin: record.isin,
      settlementValue,
      pricePer100,
      securityId: `SEC-${record.isin.slice(-6)}`,
      history: [
        {
          at: new Date().toISOString().slice(0, 16).replace('T', ' '),
          text: `${type} ${market.toLowerCase()} ${market === 'Primary' ? phase : ''} — face ${num(faceValue)} at ${yieldPct}% yield, settlement ${num(settlementValue)}`,
        },
      ],
    }
    dispatch(dealAdded(fresh))
    const result = dispatch(
      submitForApproval(
        {
          entity: 'FixedIncomeDeal',
          entityId: id,
          entityLabel: `${type} ${record.isin} — ${lkr(faceValue)} face`,
          action: 'SUBMIT',
          payload: { status: 'Awaiting Confirmation' },
          source: 'Fixed income desk',
          sourceKind: 'workflow',
          value: settlementValue,
        },
        { name: user, role },
      ),
    )
    message.success(`${id} booked — ${result.approvalId}`)
  }

  return (
    <>
      <Callout kind="workflow" icon="🏛">
        A treasury purchase is priced from its yield: the settlement value is the face value
        discounted over the days to maturity. Bonds need their own handling because they carry a
        coupon, so a partial sale changes the coupon entitlement.
      </Callout>

      {staleIsins.length > 0 && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message={`${staleIsins.length} ISIN(s) have not been refreshed from the CBSL list this week`}
          action={
            <Button size="small" onClick={() => { dispatch(isinsRefreshed(dayjs().format('YYYY-MM-DD'))); message.success('ISIN database refreshed from CBSL') }}>
              Refresh now
            </Button>
          }
        />
      )}

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={10}>
          <Card title="Deal entry" size="small">
            <Form layout="vertical" size="small">
              <Space size={12} wrap style={{ marginBottom: 12 }}>
                <Segmented value={type} onChange={(v) => setType(v as 'T-Bill' | 'T-Bond')} options={['T-Bill', 'T-Bond']} />
                <Segmented value={market} onChange={(v) => setMarket(v as 'Primary' | 'Secondary')} options={['Primary', 'Secondary']} />
                {market === 'Primary' && (
                  <Segmented value={phase} onChange={(v) => setPhase(v as '1st phase' | '2nd phase')} options={['1st phase', '2nd phase']} />
                )}
              </Space>

              <Form.Item label="Counterparty">
                <Select
                  value={counterparty}
                  onChange={setCounterparty}
                  options={counterparties
                    .filter((c) => c.types.includes('Primary Dealer') || c.types.includes('Bank'))
                    .map((c) => ({ value: c.name, label: `${c.name} (${c.types.join(', ')})` }))}
                />
              </Form.Item>
              <Form.Item label="ISIN" extra="From the CBSL list, refreshed weekly">
                <Select
                  showSearch
                  value={isin}
                  onChange={setIsin}
                  placeholder="Select an ISIN"
                  options={isins
                    .filter((i) => i.type === type)
                    .map((i) => ({
                      value: i.isin,
                      label: `${i.isin} · matures ${i.maturityDate}${i.status === 'Auction notice' ? ' · auction' : i.status === 'Matured' ? ' · matured' : ''}`,
                      disabled: i.status === 'Matured',
                    }))}
                />
              </Form.Item>
              <Form.Item label="Client portfolio">
                <Select
                  value={portfolioId}
                  onChange={setPortfolioId}
                  options={portfolios.map((p) => ({
                    value: p.id,
                    label: `${p.code} — ${clients.find((c) => c.id === p.clientId)?.clientCode}`,
                  }))}
                />
              </Form.Item>
              <Row gutter={10}>
                <Col span={12}>
                  <Form.Item label="Face value">
                    <InputNumber style={{ width: '100%' }} value={faceValue} step={1_000_000} onChange={(v) => setFaceValue(v ?? 0)} />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item label={type === 'T-Bill' ? 'Purchase yield %' : 'Yield to maturity %'}>
                    <InputNumber style={{ width: '100%' }} value={yieldPct} step={0.05} onChange={(v) => setYieldPct(v ?? 0)} />
                  </Form.Item>
                </Col>
              </Row>

              <Descriptions size="small" column={1} styles={{ label: { fontSize: 12 } }}>
                <Descriptions.Item label="Days to maturity">{days}</Descriptions.Item>
                <Descriptions.Item label="Price per 100">{num(pricePer100, 4)}</Descriptions.Item>
                <Descriptions.Item label="Settlement value">
                  <strong>{lkr(settlementValue)}</strong>
                </Descriptions.Item>
                {record?.couponPct && (
                  <Descriptions.Item label="Coupon">{record.couponPct}%</Descriptions.Item>
                )}
              </Descriptions>

              <Button type="primary" onClick={book} style={{ marginTop: 10 }}>
                Book deal
              </Button>
            </Form>
          </Card>
        </Col>

        <Col xs={24} lg={14}>
          <Card title="Treasury deals" styles={{ body: { padding: 0 } }} style={{ marginBottom: 16 }}>
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={deals}
              columns={[
                { title: 'Deal', dataIndex: 'id', width: 100, render: (v) => <span className="mono">{v}</span> },
                { title: 'Type', dataIndex: 'instrument', width: 90 },
                {
                  title: 'ISIN',
                  dataIndex: 'isin',
                  render: (v) => (v ? <span className="mono">{v}</span> : <span className="muted">—</span>),
                },
                {
                  title: 'Market',
                  width: 130,
                  render: (_, d) => (
                    <span className="muted" style={{ fontSize: 12 }}>
                      {d.market ?? '—'} {d.phase ?? ''}
                    </span>
                  ),
                },
                {
                  title: 'Face value',
                  dataIndex: 'faceValue',
                  align: 'right',
                  render: (v) => <span className="mono">{num(v)}</span>,
                },
                { title: 'Yield', dataIndex: 'rate', width: 80, align: 'right', render: (v) => `${v}%` },
                {
                  title: 'Settlement',
                  dataIndex: 'settlementValue',
                  align: 'right',
                  render: (v) => <span className="mono">{v ? num(v) : '—'}</span>,
                },
                { title: 'Status', dataIndex: 'status', width: 150, render: (v) => <StatusTag status={v} /> },
              ]}
            />
          </Card>

          <Card title="CBSL security list" styles={{ body: { padding: 0 } }}>
            <Table
              rowKey="isin"
              size="small"
              pagination={false}
              dataSource={isins}
              columns={[
                { title: 'ISIN', dataIndex: 'isin', render: (v) => <span className="mono">{v}</span> },
                { title: 'Type', dataIndex: 'type', width: 90 },
                { title: 'Matures', dataIndex: 'maturityDate', width: 120 },
                {
                  title: 'Coupon',
                  dataIndex: 'couponPct',
                  width: 90,
                  align: 'right',
                  render: (v) => (v ? `${v}%` : '—'),
                },
                {
                  title: 'Status',
                  dataIndex: 'status',
                  width: 140,
                  render: (v) => (
                    <Tag color={v === 'Active' ? 'green' : v === 'Auction notice' ? 'gold' : 'default'} bordered={false}>
                      {v}
                    </Tag>
                  ),
                },
                { title: 'Updated', dataIndex: 'updatedOn', width: 120, responsive: ['lg'] },
              ]}
            />
          </Card>
        </Col>
      </Row>
    </>
  )
}

// ---------------------------------------------------------------- FI-FD
function DepositTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const { role, user } = useAppSelector((s) => s.session)
  const deals = useAppSelector((s) => s.fixedIncome.filter((d) => d.instrument === 'Fixed Deposit'))
  const portfolios = useAppSelector((s) => s.portfolios)
  const clients = useAppSelector((s) => s.clients)
  const counterparties = useAppSelector((s) => s.master.counterparties)

  const [form] = Form.useForm()
  const [kind, setKind] = useState<'Interest at maturity' | 'Regular interest (RID)'>('Interest at maturity')
  const [basis, setBasis] = useState<FiDayCount>('Actual/365')
  const [clientId, setClientId] = useState(clients[0]?.id)

  const client = clients.find((c) => c.id === clientId)
  /** FI-FD-02: a senior citizen qualifies for a differentiated rate. */
  const age = client?.dob ? dayjs().diff(dayjs(client.dob), 'year') : undefined
  const senior = (age ?? 0) >= 60

  function book() {
    form.validateFields().then((v) => {
      const id = `FID-${Math.floor(Math.random() * 900 + 100)}`
      const maturity = dayjs(v.tradeDate).add(v.tenureDays, 'day')
      const fresh: FiDeal = {
        id,
        instrument: 'Fixed Deposit',
        clientId,
        portfolioId: v.portfolioId,
        counterparty: v.counterparty,
        custodian: v.counterparty,
        faceValue: v.amount,
        rate: senior && v.seniorRate ? v.seniorRate : v.rate,
        tradeDate: dayjs(v.tradeDate).format('YYYY-MM-DD'),
        maturityDate: maturity.format('YYYY-MM-DD'),
        stage: 1,
        status: 'Draft',
        securityId: `SEC-FD-${Math.floor(Math.random() * 9000)}`,
        fd: {
          kind,
          payoutFrequency: kind === 'Regular interest (RID)' ? v.frequency : undefined,
          dayCount: basis,
          fdNumber: v.fdNumber,
          seniorCitizen: senior,
          seniorRatePct: senior ? v.seniorRate : undefined,
        },
        history: [
          {
            at: new Date().toISOString().slice(0, 16).replace('T', ' '),
            text: `${kind} deposit — ${lkr(v.amount)} for ${v.tenureDays} days on ${basis}${senior ? ', senior citizen rate' : ''}`,
          },
        ],
      }
      dispatch(dealAdded(fresh))
      // FI-FD-05: only a PM may release a deposit instruction.
      const result = dispatch(
        submitForApproval(
          {
            entity: 'FixedIncomeDeal',
            entityId: id,
            entityLabel: `Fixed deposit — ${v.counterparty} ${lkr(v.amount)}`,
            action: 'SUBMIT',
            payload: { status: 'Awaiting Confirmation' },
            source: 'Fixed income desk',
            sourceKind: 'workflow',
            value: v.amount,
          },
          { name: user, role },
        ),
      )
      form.resetFields()
      message.success(`${id} booked — ${result.approvalId} for Portfolio Manager release`)
    })
  }

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} lg={10}>
        <Card title="New deposit" size="small">
          <Callout kind="workflow" icon="🏦">
            Counterparties count days differently — some on actual days over 365, some over 360,
            some on a 30-day month. The convention is part of the deal, not an afterthought.
          </Callout>
          <Form
            form={form}
            layout="vertical"
            size="small"
            initialValues={{
              portfolioId: portfolios[0]?.id,
              counterparty: counterparties.find((c) => c.types.includes('Bank'))?.name,
              amount: 15_000_000,
              rate: 10.25,
              seniorRate: 11.0,
              tenureDays: 365,
              tradeDate: dayjs(),
              frequency: 'Quarterly',
            }}
          >
            <Space size={10} wrap style={{ marginBottom: 12 }}>
              <Segmented
                value={kind}
                onChange={(v) => setKind(v as typeof kind)}
                options={['Interest at maturity', 'Regular interest (RID)']}
              />
            </Space>
            <Form.Item label="Client">
              <Select
                value={clientId}
                onChange={setClientId}
                options={clients.map((c) => ({ value: c.id, label: c.legalName }))}
              />
            </Form.Item>
            {senior && (
              <Alert
                type="info"
                showIcon
                style={{ marginBottom: 12 }}
                message={`Client is ${age} — a senior citizen rate may apply`}
              />
            )}
            <Row gutter={10}>
              <Col span={12}>
                <Form.Item name="portfolioId" label="Portfolio" rules={[{ required: true }]}>
                  <Select options={portfolios.filter((p) => p.clientId === clientId).map((p) => ({ value: p.id, label: p.code }))} />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="counterparty" label="Bank" rules={[{ required: true }]}>
                  <Select options={counterparties.filter((c) => c.types.includes('Bank') || c.types.includes('Custodian')).map((c) => ({ value: c.name, label: c.name }))} />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="amount" label="Deposit amount" rules={[{ required: true }]}>
                  <InputNumber style={{ width: '100%' }} step={1_000_000} />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="tenureDays" label="Tenure (days)" rules={[{ required: true }]}>
                  <InputNumber style={{ width: '100%' }} min={1} />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="rate" label="Rate %" rules={[{ required: true }]}>
                  <InputNumber style={{ width: '100%' }} step={0.05} />
                </Form.Item>
              </Col>
              {senior && (
                <Col span={12}>
                  <Form.Item name="seniorRate" label="Senior citizen rate %">
                    <InputNumber style={{ width: '100%' }} step={0.05} />
                  </Form.Item>
                </Col>
              )}
              {kind === 'Regular interest (RID)' && (
                <Col span={12}>
                  <Form.Item name="frequency" label="Interest paid">
                    <Select options={['Monthly', 'Quarterly', 'Semi-annual', 'Annual'].map((v) => ({ value: v, label: v }))} />
                  </Form.Item>
                </Col>
              )}
              <Col span={12}>
                <Form.Item label="Day-count basis">
                  <Select
                    value={basis}
                    onChange={(v) => setBasis(v as FiDayCount)}
                    options={['Actual/365', 'Actual/360', '30/360 (per year)'].map((v) => ({ value: v, label: v }))}
                  />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="fdNumber" label="FD number">
                  <Input placeholder="Issued by the bank" />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="tradeDate" label="Value date">
                  <DatePicker style={{ width: '100%' }} />
                </Form.Item>
              </Col>
            </Row>
            <Button type="primary" onClick={book}>Book deposit</Button>
          </Form>
        </Card>
      </Col>

      <Col xs={24} lg={14}>
        <Card title="Deposits" styles={{ body: { padding: 0 } }}>
          <Table
            rowKey="id"
            size="small"
            pagination={false}
            dataSource={deals}
            locale={{ emptyText: 'No deposits booked yet' }}
            columns={[
              { title: 'Deal', dataIndex: 'id', width: 100, render: (v) => <span className="mono">{v}</span> },
              { title: 'Bank', dataIndex: 'counterparty', ellipsis: true },
              {
                title: 'Type',
                render: (_, d) => (
                  <Space direction="vertical" size={0}>
                    <span style={{ fontSize: 12.5 }}>{d.fd?.kind ?? '—'}</span>
                    {d.fd?.payoutFrequency && (
                      <span className="muted" style={{ fontSize: 11.5 }}>{d.fd.payoutFrequency}</span>
                    )}
                  </Space>
                ),
              },
              {
                title: 'Amount',
                dataIndex: 'faceValue',
                align: 'right',
                render: (v) => <span className="mono">{num(v)}</span>,
              },
              {
                title: 'Rate',
                width: 100,
                align: 'right',
                render: (_, d) => (
                  <Space size={4}>
                    <span className="mono">{d.rate}%</span>
                    {d.fd?.seniorCitizen && <Tag color="gold" bordered={false}>senior</Tag>}
                  </Space>
                ),
              },
              { title: 'Basis', render: (_, d) => d.fd?.dayCount ?? '—', width: 130, responsive: ['lg'] },
              {
                title: 'Interest at maturity',
                align: 'right',
                render: (_, d) => (
                  <span className="mono">
                    {num(
                      interestFor(d.faceValue, d.rate, d.tradeDate, d.maturityDate, d.fd?.dayCount ?? 'Actual/365'),
                    )}
                  </span>
                ),
              },
              { title: 'Matures', dataIndex: 'maturityDate', width: 120 },
            ]}
          />
        </Card>
      </Col>
    </Row>
  )
}

// ---------------------------------------------------------------- FI-REP-05/08, FI-FD-03/06
function MaturityTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const user = useAppSelector((s) => s.session.user)
  const deals = useAppSelector((s) => s.fixedIncome)
  const instructions = useAppSelector((s) => s.fiDesk.maturities)
  const [range, setRange] = useState<[dayjs.Dayjs, dayjs.Dayjs]>([dayjs(), dayjs().add(90, 'day')])
  const [typeFilter, setTypeFilter] = useState<string | undefined>()
  const [action, setAction] = useState<MaturityInstruction['action']>('Rollover')
  const [selected, setSelected] = useState<string>()
  const [form] = Form.useForm()

  const rows = deals
    .filter((d) => !typeFilter || d.instrument === typeFilter)
    .filter((d) => dayjs(d.maturityDate).isAfter(range[0]) && dayjs(d.maturityDate).isBefore(range[1]))

  const deal = deals.find((d) => d.id === selected)
  const premature = deal
    ? prematureAmount(
        deal.faceValue,
        deal.rate,
        deal.tradeDate,
        dayjs().format('YYYY-MM-DD'),
        2,
        deal.fd?.dayCount ?? 'Actual/365',
      )
    : undefined

  function instruct() {
    form.validateFields().then((v) => {
      if (!deal) return
      const record: MaturityInstruction = {
        id: `MI-${Math.floor(Math.random() * 900 + 100)}`,
        dealId: deal.id,
        action,
        additionAmount: v.additionAmount,
        redemptionAmount: v.redemptionAmount,
        newAmount:
          (deal.faceValue + (v.additionAmount ?? 0) - (v.redemptionAmount ?? 0)) || deal.faceValue,
        newTenureDays: v.newTenureDays,
        newRatePct: v.newRatePct,
        interestFrequency: v.interestFrequency,
        splitInto: v.splitInto,
        prematureDate: action === 'Pre-mature' ? dayjs().format('YYYY-MM-DD') : undefined,
        prematureAmount: action === 'Pre-mature' ? premature?.total : undefined,
        penaltyPct: action === 'Pre-mature' ? 2 : undefined,
        status: 'Instructed',
        by: user,
        at: new Date().toISOString().slice(0, 16).replace('T', ' '),
      }
      dispatch(maturityInstructed(record))
      dispatch(
        dealPatched({
          id: deal.id,
          patch: {
            status:
              action === 'Rollover' ? 'Rolled' : action === 'Pre-mature' ? 'Pre-matured' : 'Matured',
            stage: 5,
          },
        }),
      )
      dispatch(
        dealHistoryAdded({
          id: deal.id,
          text:
            action === 'Rollover'
              ? `Rolled — new amount ${num(record.newAmount ?? 0)} for ${v.newTenureDays} days at ${v.newRatePct}%${v.splitInto ? `, split into ${v.splitInto} deposits` : ''}`
              : action === 'Pre-mature'
                ? `Pre-matured — ${num(premature?.total ?? 0)} after a ${num(premature?.penalty ?? 0)} penalty`
                : 'Redeemed at maturity',
        }),
      )
      message.success(`${record.id} instructed`)
      form.resetFields()
    })
  }

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} lg={14}>
        <Card
          title="Maturing in the window"
          extra={
            <Space wrap>
              <Select
                allowClear
                placeholder="Security type"
                style={{ width: 170 }}
                value={typeFilter}
                onChange={setTypeFilter}
                options={[...new Set(deals.map((d) => d.instrument))].map((v) => ({ value: v, label: v }))}
              />
              <DatePicker.RangePicker value={range} onChange={(v) => v && setRange(v as [dayjs.Dayjs, dayjs.Dayjs])} />
            </Space>
          }
          styles={{ body: { padding: 0 } }}
        >
          <Table
            rowKey="id"
            size="small"
            pagination={false}
            dataSource={rows}
            rowClassName={(r) => (r.id === selected ? 'hl-row clickable' : 'clickable')}
            onRow={(r) => ({ onClick: () => setSelected(r.id) })}
            columns={[
              { title: 'Deal', dataIndex: 'id', width: 100, render: (v) => <span className="mono">{v}</span> },
              { title: 'Type', dataIndex: 'instrument', width: 120 },
              { title: 'Counterparty', dataIndex: 'counterparty', ellipsis: true },
              {
                title: 'Amount',
                dataIndex: 'faceValue',
                align: 'right',
                render: (v) => <span className="mono">{num(v)}</span>,
              },
              { title: 'Rate', dataIndex: 'rate', width: 70, align: 'right', render: (v) => `${v}%` },
              { title: 'Matures', dataIndex: 'maturityDate', width: 115 },
              {
                title: 'Days',
                width: 70,
                align: 'right',
                render: (_, d) => dayjs(d.maturityDate).diff(dayjs(), 'day'),
              },
              {
                title: 'Status',
                width: 130,
                render: (_, d) =>
                  instructions.some((i) => i.dealId === d.id) ? (
                    <Tag color="green" bordered={false}>Instructed</Tag>
                  ) : (
                    <Tag bordered={false}>Pending</Tag>
                  ),
              },
            ]}
          />
        </Card>
      </Col>

      <Col xs={24} lg={10}>
        <Card title={deal ? `Instruct ${deal.id}` : 'Select a deal'} size="small">
          {deal ? (
            <Form form={form} layout="vertical" size="small">
              <Segmented
                value={action}
                onChange={(v) => setAction(v as MaturityInstruction['action'])}
                options={['Rollover', 'Redeem', 'Pre-mature', 'Not required']}
                style={{ marginBottom: 12 }}
              />

              {action === 'Rollover' && (
                <Row gutter={10}>
                  <Col span={12}>
                    <Form.Item name="additionAmount" label="Addition">
                      <InputNumber style={{ width: '100%' }} step={500_000} />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name="redemptionAmount" label="Redemption">
                      <InputNumber style={{ width: '100%' }} step={500_000} />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name="newTenureDays" label="New tenure (days)" initialValue={90}>
                      <InputNumber style={{ width: '100%' }} min={1} />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name="newRatePct" label="New rate %" initialValue={deal.rate}>
                      <InputNumber style={{ width: '100%' }} step={0.05} />
                    </Form.Item>
                  </Col>
                  {deal.instrument === 'Fixed Deposit' && (
                    <>
                      <Col span={12}>
                        <Form.Item name="interestFrequency" label="Interest frequency">
                          <Select allowClear options={['Monthly', 'Quarterly', 'Annual'].map((v) => ({ value: v, label: v }))} />
                        </Form.Item>
                      </Col>
                      <Col span={12}>
                        <Form.Item name="splitInto" label="Split into" tooltip="Split the rollover into several deposits">
                          <InputNumber style={{ width: '100%' }} min={1} max={5} placeholder="1" />
                        </Form.Item>
                      </Col>
                    </>
                  )}
                </Row>
              )}

              {action === 'Pre-mature' && premature && (
                <Descriptions size="small" column={1} style={{ marginBottom: 12 }}>
                  <Descriptions.Item label="Days held">{premature.days}</Descriptions.Item>
                  <Descriptions.Item label="Interest earned">{lkr(premature.gross)}</Descriptions.Item>
                  <Descriptions.Item label="Penalty (2%)">{lkr(premature.penalty)}</Descriptions.Item>
                  <Descriptions.Item label="Amount payable">
                    <strong>{lkr(premature.total)}</strong>
                  </Descriptions.Item>
                </Descriptions>
              )}

              {action === 'Not required' && (
                <Alert
                  type="info"
                  showIcon
                  style={{ marginBottom: 12 }}
                  message="No instruction needed"
                  description="Debentures and treasury securities redeem automatically — the deal is marked NR."
                />
              )}

              <Button type="primary" onClick={instruct}>
                Instruct {action.toLowerCase()}
              </Button>
            </Form>
          ) : (
            <span className="muted">Pick a maturing deal on the left.</span>
          )}
        </Card>

        {instructions.length > 0 && (
          <Card title="Instructions given" size="small" style={{ marginTop: 16 }} styles={{ body: { padding: 0 } }}>
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={instructions}
              columns={[
                { title: 'Ref', dataIndex: 'id', render: (v) => <span className="mono">{v}</span> },
                { title: 'Deal', dataIndex: 'dealId', render: (v) => <span className="mono">{v}</span> },
                { title: 'Action', dataIndex: 'action' },
                {
                  title: 'New amount',
                  dataIndex: 'newAmount',
                  align: 'right',
                  render: (v) => <span className="mono">{v ? num(v) : '—'}</span>,
                },
              ]}
            />
          </Card>
        )}
      </Col>
    </Row>
  )
}

// ---------------------------------------------------------------- FI-REP-13, FI-TB-16, FI-FD-12
function SettlementTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const user = useAppSelector((s) => s.session.user)
  const deals = useAppSelector((s) => s.fixedIncome)
  const clients = useAppSelector((s) => s.clients)
  const portfolios = useAppSelector((s) => s.portfolios)
  const { placement, letters } = useAppSelector((s) => s.fiDesk)
  const [dealId, setDealId] = useState(deals[0]?.id)

  const deal = deals.find((d) => d.id === dealId)

  function generate(type: FiLetterType) {
    if (!deal) return
    const letter: FiLetter = {
      id: `LTR-${Math.floor(Math.random() * 900 + 10)}`,
      type,
      dealIds: [deal.id],
      counterparty: deal.counterparty,
      generatedBy: user,
      generatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      // FD maturity letters and debenture instructions need a wet signature.
      requiresPhysicalSignature: type === 'Maturity letter' || type === 'Premature withdrawal letter',
      status: 'Generated',
    }
    dispatch(letterGenerated(letter))

    if (type === 'RVP instruction' || type === 'DVP instruction') {
      dispatch(
        placementRowsAdded([
          {
            id: `PL-${Math.floor(Math.random() * 900 + 10)}`,
            date: deal.settlementDate ?? deal.tradeDate,
            dealId: deal.id,
            securityType: deal.instrument,
            counterparty: deal.counterparty,
            clientCode: clients.find((c) => c.id === portfolios.find((p) => p.id === deal.portfolioId)?.clientId)?.clientCode ?? '',
            direction: type === 'RVP instruction' ? 'Investment' : 'Maturity',
            amount: deal.settlementValue ?? deal.faceValue,
            onDft: type === 'RVP instruction',
          },
        ]),
      )
    }
    message.success(
      `${letter.id} generated${letter.requiresPhysicalSignature ? ' — needs a physical signature before it goes out' : ''}`,
    )
  }

  function printLetter(l: FiLetter) {
    const d = deals.find((x) => x.id === l.dealIds[0])
    exportPdf(
      `${l.type} ${l.id}`,
      `<h1>${l.type}</h1>
       <div class="sub">To: ${l.counterparty} · Reference ${l.id} · ${l.generatedAt}<br>Lynear Wealth Management</div>
       ${
         d
           ? htmlTable(
               ['Deal', 'Security', 'ISIN', 'Amount', 'Rate', 'Trade date', 'Maturity'],
               [[d.id, d.instrument, d.isin ?? '—', d.faceValue.toLocaleString(), `${d.rate}%`, d.tradeDate, d.maturityDate]],
               [3],
             )
           : ''
       }
       <p>Please confirm the above by return.</p>
       ${l.requiresPhysicalSignature ? '<p><strong>Requires two authorised signatures before dispatch.</strong></p>' : ''}`,
    )
  }

  const dft = placement.filter((p) => p.onDft)

  return (
    <>
      <Callout kind="workflow" icon="📑">
        Every settlement produces paper: an RVP tells the custodian to pay against receipt of the
        security, a DVP to deliver against payment, and both land on the placement sheet — the
        desk's cash-flow schedule. Investments also appear on the DFT sheet.
      </Callout>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={9}>
          <Card title="Generate a document" size="small">
            <Select
              value={dealId}
              onChange={setDealId}
              style={{ width: '100%', marginBottom: 12 }}
              options={deals.map((d) => ({ value: d.id, label: `${d.id} — ${d.instrument} ${d.counterparty}` }))}
            />
            <Space direction="vertical" style={{ width: '100%' }}>
              {(
                [
                  'Deal instruction',
                  'Confirmation letter',
                  'RVP instruction',
                  'DVP instruction',
                  'Maturity letter',
                  'Premature withdrawal letter',
                ] as FiLetterType[]
              ).map((t) => (
                <Button key={t} block icon={<FileTextOutlined />} onClick={() => generate(t)}>
                  {t}
                </Button>
              ))}
            </Space>
          </Card>
        </Col>

        <Col xs={24} lg={15}>
          <Card title="Documents" styles={{ body: { padding: 0 } }} style={{ marginBottom: 16 }}>
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={letters}
              columns={[
                { title: 'Ref', dataIndex: 'id', width: 100, render: (v) => <span className="mono">{v}</span> },
                { title: 'Type', dataIndex: 'type' },
                { title: 'Counterparty', dataIndex: 'counterparty', ellipsis: true, responsive: ['lg'] },
                {
                  title: 'Signature',
                  dataIndex: 'requiresPhysicalSignature',
                  width: 130,
                  render: (v) => (v ? <Tag color="gold" bordered={false}>physical</Tag> : <span className="muted">digital</span>),
                },
                { title: 'Status', dataIndex: 'status', width: 110, render: (v) => <Tag bordered={false}>{v}</Tag> },
                {
                  title: '',
                  width: 170,
                  render: (_, l) => (
                    <Space size={6}>
                      <Button size="small" onClick={() => printLetter(l)}>Print</Button>
                      {l.status === 'Generated' && (
                        <Button
                          size="small"
                          onClick={() => {
                            dispatch(letterPatched({ id: l.id, patch: { status: l.requiresPhysicalSignature ? 'Signed' : 'Sent' } }))
                            message.success(l.requiresPhysicalSignature ? 'Signed copy uploaded' : `${l.id} sent`)
                          }}
                        >
                          {l.requiresPhysicalSignature ? 'Upload signed' : 'Send'}
                        </Button>
                      )}
                    </Space>
                  ),
                },
              ]}
            />
          </Card>

          <Card title="Placement sheet" styles={{ body: { padding: 0 } }} extra={<Tag bordered={false}>{dft.length} on DFT</Tag>}>
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={placement}
              columns={[
                { title: 'Date', dataIndex: 'date', width: 115 },
                { title: 'Deal', dataIndex: 'dealId', width: 100, render: (v) => <span className="mono">{v}</span> },
                { title: 'Security', dataIndex: 'securityType', width: 120 },
                { title: 'Counterparty', dataIndex: 'counterparty', ellipsis: true, responsive: ['lg'] },
                { title: 'Client', dataIndex: 'clientCode', width: 100 },
                {
                  title: 'Direction',
                  dataIndex: 'direction',
                  width: 120,
                  render: (v) => (
                    <Tag color={v === 'Investment' ? 'red' : 'green'} bordered={false}>{v}</Tag>
                  ),
                },
                {
                  title: 'Amount',
                  dataIndex: 'amount',
                  align: 'right',
                  render: (v) => <span className="mono">{num(v)}</span>,
                },
                {
                  title: 'DFT',
                  dataIndex: 'onDft',
                  width: 70,
                  render: (v) => (v ? <Tag bordered={false}>yes</Tag> : <span className="muted">—</span>),
                },
              ]}
            />
          </Card>
        </Col>
      </Row>
    </>
  )
}
