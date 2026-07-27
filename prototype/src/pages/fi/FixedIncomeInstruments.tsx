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
  Switch,
  Table,
  Tabs,
  Tag,
} from 'antd'
import { PlusOutlined, SwapOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import type { FiConfirmation, FiDeal, SavingsSecurity } from '../../domain/types'
import { useAppDispatch, useAppSelector } from '../../store'
import {
  confirmationAuthorised,
  confirmationRecorded,
  interestFor,
  savingsAdded,
  savingsRateChanged,
  settlementValueFor,
  sweepRuleSet,
  swept,
} from '../../store/fixedIncomeSlice'
import { dealAdded, dealHistoryAdded, dealPatched, portfolioPatched } from '../../store/entitiesSlice'
import { Callout, PageHead, StatusTag, Tile, lkr, num } from '../../components/common'

/**
 * The security types whose mechanics differ most from a plain deposit:
 * debentures that only exist once allotted, securitizations that settle into a
 * trust, savings accounts that sweep automatically, and the confirmation
 * matching that closes every one of them.
 */
export default function FixedIncomeInstruments() {
  return (
    <>
      <PageHead
        title="Debentures, Structured & Savings"
        kind="workflow"
        subtitle="Debenture allotment, securitizations and commercial paper, the sweeping account mechanic, treasury sales, and counterparty confirmation matching."
      />
      <Tabs
        items={[
          { key: 'deb', label: 'Debentures', children: <DebentureTab /> },
          { key: 'sec', label: 'Securitization & CP', children: <StructuredTab /> },
          { key: 'sav', label: 'Savings & sweeping', children: <SavingsTab /> },
          { key: 'sale', label: 'Treasury sales', children: <SaleTab /> },
          { key: 'conf', label: 'Confirmations', children: <ConfirmationTab /> },
        ]}
      />
    </>
  )
}

// ---------------------------------------------------------------- FI-DEB
function DebentureTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const deals = useAppSelector((s) => s.fixedIncome.filter((d) => d.instrument === 'Debenture'))
  const portfolios = useAppSelector((s) => s.portfolios)
  const counterparties = useAppSelector((s) => s.master.counterparties)
  const [open, setOpen] = useState(false)
  const [allotFor, setAllotFor] = useState<FiDeal | undefined>()
  const [form] = Form.useForm()
  const [allotForm] = Form.useForm()

  function apply() {
    form.validateFields().then((v) => {
      const id = `FID-${Math.floor(Math.random() * 900 + 400)}`
      const fresh: FiDeal = {
        id,
        instrument: 'Debenture',
        clientId: portfolios.find((p) => p.id === v.portfolioId)?.clientId,
        portfolioId: v.portfolioId,
        counterparty: v.issuer,
        custodian: v.custodian,
        faceValue: v.appliedFaceValue,
        rate: v.zeroCoupon ? 0 : v.couponPct,
        tradeDate: dayjs(v.applicationDate).format('YYYY-MM-DD'),
        maturityDate: dayjs(v.maturityDate).format('YYYY-MM-DD'),
        stage: 1,
        status: 'Draft',
        market: v.market,
        securityId: `SEC-DEB-${Math.floor(Math.random() * 9000)}`,
        debenture: {
          issuer: v.issuer,
          appliedFaceValue: v.appliedFaceValue,
          couponPct: v.zeroCoupon ? undefined : v.couponPct,
          zeroCoupon: !!v.zeroCoupon,
          interestPayable: !v.zeroCoupon,
          status: v.market === 'Primary' ? 'Applied' : 'Allotted',
        },
        history: [
          {
            at: new Date().toISOString().slice(0, 16).replace('T', ' '),
            text:
              v.market === 'Primary'
                ? `IPO application for ${lkr(v.appliedFaceValue)} — RTGS required above LKR 100M`
                : `Secondary purchase — instruction letter needs two director signatures before dispatch`,
          },
        ],
      }
      dispatch(dealAdded(fresh))
      setOpen(false)
      form.resetFields()
      message.success(
        v.market === 'Primary'
          ? `${id} applied — tracked as a receivable until allotment`
          : `${id} entered — the instruction letter needs physical director signatures`,
      )
    })
  }

  /** FI-DEB-04/05: partial allotments are normal; the balance is refunded. */
  function allot() {
    allotForm.validateFields().then((v) => {
      if (!allotFor) return
      const received = v.receivedFaceValue as number
      const refund = allotFor.debenture!.appliedFaceValue - received
      dispatch(
        dealPatched({
          id: allotFor.id,
          patch: {
            faceValue: received,
            status: 'Settled',
            stage: 4,
            debenture: {
              ...allotFor.debenture!,
              receivedFaceValue: received,
              allotmentDate: dayjs(v.allotmentDate).format('YYYY-MM-DD'),
              status: refund > 0 ? 'Refunded' : 'Allotted',
              refundAmount: refund > 0 ? refund : undefined,
            },
          },
        }),
      )
      dispatch(
        dealHistoryAdded({
          id: allotFor.id,
          text:
            refund > 0
              ? `Partial allotment — ${num(received)} received, ${num(refund)} refunded to the cash account`
              : `Full allotment of ${num(received)} — coupons now generate`,
        }),
      )
      if (refund > 0) {
        const p = portfolios.find((x) => x.id === allotFor.portfolioId)
        if (p) dispatch(portfolioPatched({ id: p.id, patch: { cashBalance: p.cashBalance + refund } }))
      }
      setAllotFor(undefined)
      allotForm.resetFields()
      message.success('Allotment recorded — the position and its coupon schedule are live')
    })
  }

  return (
    <>
      <Callout kind="workflow" icon="📜">
        A debenture is only <strong>created as a security once it is allotted</strong>. Until then
        the application is carried as a receivable, and a partial allotment refunds the balance to
        the client's cash account.
      </Callout>

      <Card
        title="Debentures"
        extra={
          <Button type="primary" size="small" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
            New application / purchase
          </Button>
        }
        styles={{ body: { padding: 0 } }}
      >
        <Table
          rowKey="id"
          size="small"
          pagination={false}
          dataSource={deals}
          expandable={{
            expandedRowRender: (d) => (
              <Descriptions size="small" column={{ xs: 1, md: 3 }} style={{ padding: '4px 8px' }}>
                <Descriptions.Item label="Issuer">{d.debenture?.issuer}</Descriptions.Item>
                <Descriptions.Item label="Applied">{num(d.debenture?.appliedFaceValue ?? 0)}</Descriptions.Item>
                <Descriptions.Item label="Received">
                  {d.debenture?.receivedFaceValue ? num(d.debenture.receivedFaceValue) : '—'}
                </Descriptions.Item>
                <Descriptions.Item label="Coupon">
                  {d.debenture?.zeroCoupon ? 'Zero coupon' : `${d.debenture?.couponPct}%`}
                </Descriptions.Item>
                <Descriptions.Item label="Allotment date">{d.debenture?.allotmentDate ?? '—'}</Descriptions.Item>
                <Descriptions.Item label="Refund">
                  {d.debenture?.refundAmount ? num(d.debenture.refundAmount) : '—'}
                </Descriptions.Item>
                <Descriptions.Item label="Valuation basis" span={3}>
                  {d.debenture?.zeroCoupon ? 'Interest accrued' : 'Mark to market — last traded price'}
                </Descriptions.Item>
              </Descriptions>
            ),
          }}
          columns={[
            { title: 'Deal', dataIndex: 'id', width: 100, render: (v) => <span className="mono">{v}</span> },
            { title: 'Issuer', render: (_, d) => d.debenture?.issuer ?? d.counterparty },
            {
              title: 'Applied / received',
              align: 'right',
              render: (_, d) => (
                <span className="mono">
                  {num(d.debenture?.appliedFaceValue ?? 0)}
                  {d.debenture?.receivedFaceValue !== undefined && ` → ${num(d.debenture.receivedFaceValue)}`}
                </span>
              ),
            },
            {
              title: 'Coupon',
              width: 110,
              render: (_, d) =>
                d.debenture?.zeroCoupon ? <Tag bordered={false}>zero coupon</Tag> : `${d.rate}%`,
            },
            { title: 'Matures', dataIndex: 'maturityDate', width: 120 },
            {
              title: 'Stage',
              width: 130,
              render: (_, d) => (
                <Tag
                  color={
                    d.debenture?.status === 'Allotted'
                      ? 'green'
                      : d.debenture?.status === 'Refunded'
                        ? 'gold'
                        : 'default'
                  }
                  bordered={false}
                >
                  {d.debenture?.status}
                </Tag>
              ),
            },
            {
              title: '',
              width: 130,
              render: (_, d) =>
                d.debenture?.status === 'Applied' || d.debenture?.status === 'Receivable' ? (
                  <Button
                    size="small"
                    onClick={() => {
                      setAllotFor(d)
                      allotForm.setFieldsValue({
                        receivedFaceValue: d.debenture?.appliedFaceValue,
                        allotmentDate: dayjs(),
                      })
                    }}
                  >
                    Record allotment
                  </Button>
                ) : null,
            },
          ]}
        />
      </Card>

      <Modal open={open} title="Debenture application or purchase" okText="Record" onOk={apply} onCancel={() => setOpen(false)} width={600}>
        <Form
          form={form}
          layout="vertical"
          size="small"
          initialValues={{
            market: 'Primary',
            portfolioId: portfolios[0]?.id,
            appliedFaceValue: 10_000_000,
            couponPct: 12.5,
            applicationDate: dayjs(),
            maturityDate: dayjs().add(5, 'year'),
            custodian: 'Bank of Ceylon',
          }}
        >
          <Form.Item name="market" label="Market">
            <Segmented options={['Primary', 'Secondary']} />
          </Form.Item>
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="issuer" label="Issuer" rules={[{ required: true }]}>
                <Select
                  showSearch
                  options={counterparties.map((c) => ({ value: c.name, label: c.name }))}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="portfolioId" label="Portfolio" rules={[{ required: true }]}>
                <Select options={portfolios.map((p) => ({ value: p.id, label: p.code }))} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="appliedFaceValue" label="Face value applied" rules={[{ required: true }]}>
                <InputNumber style={{ width: '100%' }} step={1_000_000} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="couponPct" label="Coupon %">
                <InputNumber style={{ width: '100%' }} step={0.25} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="applicationDate" label="Application date">
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="maturityDate" label="Maturity date">
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="custodian" label="Custodian">
                <Select options={counterparties.filter((c) => c.types.includes('Custodian') || c.types.includes('Bank')).map((c) => ({ value: c.name, label: c.name }))} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="zeroCoupon" label="Zero coupon" valuePropName="checked">
                <Switch size="small" />
              </Form.Item>
            </Col>
          </Row>
          <Alert
            type="info"
            showIcon
            message="Transfers above LKR 100,000,000 must go by RTGS on the notified opening date"
          />
        </Form>
      </Modal>

      <Modal open={!!allotFor} title={`Allotment — ${allotFor?.id}`} okText="Record allotment" onOk={allot} onCancel={() => setAllotFor(undefined)}>
        <Form form={allotForm} layout="vertical" size="small">
          <Form.Item label="Applied for">
            <Input value={num(allotFor?.debenture?.appliedFaceValue ?? 0)} disabled />
          </Form.Item>
          <Form.Item name="receivedFaceValue" label="Received face value" rules={[{ required: true }]}>
            <InputNumber style={{ width: '100%' }} step={100_000} />
          </Form.Item>
          <Form.Item name="allotmentDate" label="Allotment date" rules={[{ required: true }]}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Alert
            type="warning"
            showIcon
            message="A shortfall is refunded to the client's cash account and the coupon schedule is recalculated on what was actually received."
          />
        </Form>
      </Modal>
    </>
  )
}

// ---------------------------------------------------------------- FI-SEC
function StructuredTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const deals = useAppSelector((s) =>
    s.fixedIncome.filter((d) => d.instrument === 'Securitization' || d.instrument === 'Commercial Paper'),
  )
  const portfolios = useAppSelector((s) => s.portfolios)
  const clients = useAppSelector((s) => s.clients)
  const counterparties = useAppSelector((s) => s.master.counterparties)
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<'Securitization' | 'Commercial Paper'>('Securitization')
  const [form] = Form.useForm()
  const [selectedClients, setSelectedClients] = useState<string[]>([])

  function create() {
    form.validateFields().then((v) => {
      const perClient = (v.totalAmount as number) / (selectedClients.length || 1)
      selectedClients.forEach((pid) => {
        const id = `FID-${Math.floor(Math.random() * 900 + 400)}`
        dispatch(
          dealAdded({
            id,
            instrument: kind,
            clientId: portfolios.find((p) => p.id === pid)?.clientId,
            portfolioId: pid,
            counterparty: v.issuer,
            custodian: v.trustee ?? v.issuer,
            faceValue: Math.round(perClient),
            rate: v.rate,
            tradeDate: dayjs().format('YYYY-MM-DD'),
            maturityDate: dayjs().add(v.tenureDays, 'day').format('YYYY-MM-DD'),
            stage: 2,
            status: 'Awaiting Confirmation',
            securityId: `SEC-${kind === 'Securitization' ? 'SEC' : 'CP'}-${Math.floor(Math.random() * 9000)}`,
            history: [
              {
                at: new Date().toISOString().slice(0, 16).replace('T', ' '),
                text:
                  kind === 'Securitization'
                    ? `Trust "${v.trustName}" — trustee ${v.trustee}, ${v.tenureDays} days at ${v.rate}%`
                    : `Commercial paper — ${v.tenureDays} days at ${v.rate}%`,
              },
              {
                at: new Date().toISOString().slice(0, 16).replace('T', ' '),
                text: 'Letter generated and routed for signature; cash settles to the trust account',
              },
            ],
          }),
        )
      })
      setOpen(false)
      form.resetFields()
      message.success(
        `${kind} placed across ${selectedClients.length} portfolio(s) — certificates reconcile up to a week later`,
      )
    })
  }

  return (
    <>
      <Callout kind="workflow" icon="🏗">
        A securitization settles cash into a <strong>trust account</strong> and the certificate
        arrives up to a week later — reconciliation matches maturity date, maturity amount, rate,
        trust name and client name, and a missing field needs Head of Operations authorisation.
        Commercial paper follows the identical process without the trustee.
      </Callout>

      <Card
        title="Securitizations & commercial paper"
        extra={
          <Space>
            <Segmented value={kind} onChange={(v) => setKind(v as typeof kind)} options={['Securitization', 'Commercial Paper']} />
            <Button type="primary" size="small" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
              New placement
            </Button>
          </Space>
        }
        styles={{ body: { padding: 0 } }}
      >
        <Table
          rowKey="id"
          size="small"
          pagination={false}
          dataSource={deals}
          columns={[
            { title: 'Deal', dataIndex: 'id', width: 100, render: (v) => <span className="mono">{v}</span> },
            { title: 'Type', dataIndex: 'instrument', width: 160 },
            { title: 'Issuer / trust', dataIndex: 'counterparty' },
            {
              title: 'Client',
              render: (_, d) => clients.find((c) => c.id === d.clientId)?.clientCode ?? '—',
              width: 100,
            },
            {
              title: 'Amount',
              dataIndex: 'faceValue',
              align: 'right',
              render: (v) => <span className="mono">{num(v)}</span>,
            },
            { title: 'Rate', dataIndex: 'rate', width: 80, align: 'right', render: (v) => `${v}%` },
            { title: 'Matures', dataIndex: 'maturityDate', width: 120 },
            { title: 'Status', dataIndex: 'status', width: 160, render: (v) => <StatusTag status={v} /> },
          ]}
        />
      </Card>

      <Modal open={open} title={`New ${kind.toLowerCase()}`} okText="Place" onOk={create} onCancel={() => setOpen(false)} width={620}>
        <Form
          form={form}
          layout="vertical"
          size="small"
          initialValues={{ totalAmount: 20_000_000, rate: 13.25, tenureDays: 365 }}
        >
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="issuer" label="Issuer" rules={[{ required: true }]}>
                <Select showSearch options={counterparties.map((c) => ({ value: c.name, label: c.name }))} />
              </Form.Item>
            </Col>
            {kind === 'Securitization' && (
              <>
                <Col span={12}>
                  <Form.Item name="trustName" label="Trust name" rules={[{ required: true }]}>
                    <Input placeholder="LOLC Receivables Trust 14" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="trustee" label="Trustee" rules={[{ required: true }]}>
                    <Select options={counterparties.filter((c) => c.types.includes('Custodian') || c.types.includes('Bank')).map((c) => ({ value: c.name, label: c.name }))} />
                  </Form.Item>
                </Col>
              </>
            )}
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
            <Col span={12}>
              <Form.Item name="totalAmount" label="Total amount" rules={[{ required: true }]}>
                <InputNumber style={{ width: '100%' }} step={1_000_000} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item label="Portfolios to allocate across" required>
                <Select
                  mode="multiple"
                  value={selectedClients}
                  onChange={setSelectedClients}
                  placeholder="Select one or more"
                  options={portfolios.map((p) => ({
                    value: p.id,
                    label: `${p.code} — ${clients.find((c) => c.id === p.clientId)?.clientCode}`,
                  }))}
                />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </>
  )
}

// ---------------------------------------------------------------- FI-SAV
function SavingsTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const clients = useAppSelector((s) => s.clients)
  const portfolios = useAppSelector((s) => s.portfolios)
  const accounts = useAppSelector((s) => s.accounts)
  const counterparties = useAppSelector((s) => s.master.counterparties)
  const { savings, sweepRules, sweeps } = useAppSelector((s) => s.fiDesk)
  const [form] = Form.useForm()

  /** FI-SAV-05: keep LKR 5,000 in the custody account, sweep the excess out. */
  function runSweep() {
    sweepRules
      .filter((r) => r.active)
      .forEach((rule) => {
        const account = accounts.find((a) => a.id === rule.custodyAccountId)
        const savingsRow = savings.find((s) => s.id === rule.savingsSecurityId)
        const portfolio = portfolios.find((p) => p.id === savingsRow?.portfolioId)
        if (!account || !savingsRow || !portfolio) return
        const excess = portfolio.cashBalance - rule.minimumBalance
        if (excess > 0) {
          dispatch(
            swept({
              id: `SW-${Math.floor(Math.random() * 900 + 10)}`,
              at: '',
              clientId: rule.clientId,
              direction: 'To savings',
              amount: excess,
              reason: `Excess over the LKR ${num(rule.minimumBalance)} float swept to ${savingsRow.accountNo}`,
              savingsId: savingsRow.id,
            }),
          )
          dispatch(portfolioPatched({ id: portfolio.id, patch: { cashBalance: rule.minimumBalance } }))
          message.success(`${lkr(excess)} swept into the interest-bearing account`)
        } else {
          message.info('Nothing to sweep — the custody account is already at its float')
        }
      })
  }

  function sweepBack(row: SavingsSecurity, amount: number) {
    const portfolio = portfolios.find((p) => p.id === row.portfolioId)
    if (!portfolio || amount <= 0 || amount > row.balance) {
      message.error('Amount exceeds the savings balance')
      return
    }
    dispatch(
      swept({
        id: `SW-${Math.floor(Math.random() * 900 + 10)}`,
        at: '',
        clientId: row.clientId,
        direction: 'To custody',
        amount,
        reason: 'Cash needed for an investment settling today',
        savingsId: row.id,
      }),
    )
    dispatch(portfolioPatched({ id: portfolio.id, patch: { cashBalance: portfolio.cashBalance + amount } }))
    message.success(`${lkr(amount)} returned to the custody account`)
  }

  function addSavings() {
    form.validateFields().then((v) => {
      const record: SavingsSecurity = {
        id: `SAV-${Math.floor(Math.random() * 900 + 10)}`,
        // FI-SAV-04: every savings deposit gets its own security id.
        securityId: `SAV-${clients.find((c) => c.id === v.clientId)?.clientCode}-${v.counterparty.split(' ')[0].toUpperCase()}`,
        clientId: v.clientId,
        portfolioId: v.portfolioId,
        counterparty: v.counterparty,
        accountNo: v.accountNo,
        accountName: `${clients.find((c) => c.id === v.clientId)?.legalName} — savings`,
        accountType: v.accountType,
        issuerDate: dayjs().format('YYYY-MM-DD'),
        balance: 0,
        ratePct: v.ratePct,
        rateFrom: dayjs().format('YYYY-MM-DD'),
      }
      dispatch(savingsAdded(record))
      dispatch(
        sweepRuleSet({
          id: `SWP-${Math.floor(Math.random() * 900 + 10)}`,
          clientId: v.clientId,
          custodyAccountId: accounts.find((a) => a.clientId === v.clientId && a.isDefault)?.id ?? '',
          savingsSecurityId: record.id,
          minimumBalance: v.minimumBalance,
          active: true,
        }),
      )
      form.resetFields()
      message.success(`${record.securityId} opened with a LKR ${num(v.minimumBalance)} float`)
    })
  }

  return (
    <>
      <Callout kind="workflow" icon="🔁">
        The custodian's current account pays nothing, so anything above a small float is swept
        into an interest-bearing savings account and swept back when cash is needed to invest.
        One counterparty account can carry several internal securities — one per portfolio.
      </Callout>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} md={6}>
          <Tile label="Savings balance" value={lkr(savings.reduce((s, r) => s + r.balance, 0))} foot={`${savings.length} security(ies)`} accent="workflow" />
        </Col>
        <Col xs={12} md={6}>
          <Tile
            label="Custody float"
            value={lkr(sweepRules.reduce((s, r) => s + r.minimumBalance, 0))}
            foot="Retained, non-interest bearing"
            accent="backend"
          />
        </Col>
        <Col xs={12} md={6}>
          <Tile label="Sweeps today" value={sweeps.length} foot="Both directions" accent="screen" />
        </Col>
        <Col xs={12} md={6}>
          <Tile
            label="Weighted rate"
            value={`${(savings.reduce((s, r) => s + r.ratePct * r.balance, 0) / (savings.reduce((s, r) => s + r.balance, 0) || 1)).toFixed(2)}%`}
            foot="Across savings accounts"
            accent="approval"
          />
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={9}>
          <Card title="Open a savings security" size="small">
            <Form
              form={form}
              layout="vertical"
              size="small"
              initialValues={{
                clientId: clients[0]?.id,
                accountType: 'Savings',
                ratePct: 7.25,
                minimumBalance: 5_000,
              }}
            >
              <Form.Item name="clientId" label="Client" rules={[{ required: true }]}>
                <Select options={clients.map((c) => ({ value: c.id, label: c.legalName }))} />
              </Form.Item>
              <Form.Item name="portfolioId" label="Portfolio" rules={[{ required: true }]}>
                <Select options={portfolios.map((p) => ({ value: p.id, label: p.code }))} />
              </Form.Item>
              <Form.Item name="counterparty" label="Bank" rules={[{ required: true }]}>
                <Select options={counterparties.filter((c) => c.types.includes('Bank') || c.types.includes('Custodian')).map((c) => ({ value: c.name, label: c.name }))} />
              </Form.Item>
              <Row gutter={10}>
                <Col span={12}>
                  <Form.Item name="accountNo" label="Account number" rules={[{ required: true }]}>
                    <Input />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="accountType" label="Type">
                    <Select options={['Savings', 'Sweeping'].map((v) => ({ value: v, label: v }))} />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="ratePct" label="Rate %" tooltip="Rates can change monthly within the counterparty's slab">
                    <InputNumber style={{ width: '100%' }} step={0.05} />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="minimumBalance" label="Custody float">
                    <InputNumber style={{ width: '100%' }} step={1_000} />
                  </Form.Item>
                </Col>
              </Row>
              <Button type="primary" onClick={addSavings}>Open account</Button>
            </Form>
          </Card>
        </Col>

        <Col xs={24} lg={15}>
          <Card
            title="Savings securities"
            extra={
              <Button type="primary" size="small" icon={<SwapOutlined />} onClick={runSweep}>
                Run sweep
              </Button>
            }
            styles={{ body: { padding: 0 } }}
            style={{ marginBottom: 16 }}
          >
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={savings}
              columns={[
                { title: 'Security ID', dataIndex: 'securityId', render: (v) => <span className="mono">{v}</span> },
                { title: 'Account', dataIndex: 'accountNo', render: (v) => <span className="mono">{v}</span> },
                {
                  title: 'Portfolio',
                  dataIndex: 'portfolioId',
                  width: 120,
                  render: (v) => <span className="mono">{portfolios.find((p) => p.id === v)?.code}</span>,
                },
                {
                  title: 'Balance',
                  dataIndex: 'balance',
                  align: 'right',
                  render: (v) => <span className="mono">{num(v)}</span>,
                },
                {
                  title: 'Rate',
                  width: 130,
                  render: (_, r) => (
                    <InputNumber
                      size="small"
                      value={r.ratePct}
                      step={0.05}
                      addonAfter="%"
                      style={{ width: 110 }}
                      onChange={(v) =>
                        v != null &&
                        dispatch(savingsRateChanged({ id: r.id, ratePct: v, from: dayjs().format('YYYY-MM-DD') }))
                      }
                    />
                  ),
                },
                {
                  title: '',
                  width: 140,
                  render: (_, r) => (
                    <Button size="small" onClick={() => sweepBack(r, Math.min(r.balance, 1_000_000))}>
                      Sweep back 1M
                    </Button>
                  ),
                },
              ]}
            />
          </Card>

          <Card title="Sweep movements" styles={{ body: { padding: 0 } }}>
            <Table
              rowKey="id"
              size="small"
              pagination={{ pageSize: 6, hideOnSinglePage: true }}
              dataSource={sweeps}
              locale={{ emptyText: 'No sweeps yet — press Run sweep' }}
              columns={[
                { title: 'When', dataIndex: 'at', width: 150 },
                {
                  title: 'Direction',
                  dataIndex: 'direction',
                  width: 130,
                  render: (v) => (
                    <Tag color={v === 'To savings' ? 'green' : 'blue'} bordered={false}>{v}</Tag>
                  ),
                },
                {
                  title: 'Amount',
                  dataIndex: 'amount',
                  align: 'right',
                  render: (v) => <span className="mono">{num(v)}</span>,
                },
                { title: 'Reason', dataIndex: 'reason', ellipsis: true },
              ]}
            />
          </Card>
        </Col>
      </Row>
    </>
  )
}

// ---------------------------------------------------------------- FI-TB-17/18
function SaleTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const deals = useAppSelector((s) =>
    s.fixedIncome.filter(
      (d) => (d.instrument === 'T-Bill' || d.instrument === 'T-Bond') && d.status === 'Settled',
    ),
  )
  const isins = useAppSelector((s) => s.fiDesk.isins)
  const clients = useAppSelector((s) => s.clients)
  const [by, setBy] = useState<'ISIN' | 'Client'>('ISIN')
  const [dealId, setDealId] = useState<string>()
  const [saleFace, setSaleFace] = useState(5_000_000)
  const [saleYield, setSaleYield] = useState(9.4)

  const deal = deals.find((d) => d.id === dealId)
  const days = deal ? Math.max(dayjs(deal.maturityDate).diff(dayjs(), 'day'), 1) : 1
  const { settlementValue } = settlementValueFor(saleFace, saleYield, days)

  function sell(executed: boolean) {
    if (!deal) return
    if (saleFace > deal.faceValue) {
      message.error(`Only ${num(deal.faceValue)} face value is held on ${deal.id}`)
      return
    }
    if (!executed) {
      dispatch(dealPatched({ id: deal.id, patch: { status: 'Not executed' } }))
      dispatch(dealHistoryAdded({ id: deal.id, text: 'Sale not executed — unsuccessful at auction' }))
      message.warning(`${deal.id} marked not executed`)
      return
    }
    const remaining = deal.faceValue - saleFace
    dispatch(
      dealPatched({
        id: deal.id,
        patch: { faceValue: remaining, status: remaining === 0 ? 'Matured' : 'Settled' },
      }),
    )
    dispatch(
      dealHistoryAdded({
        id: deal.id,
        text: `Sold ${num(saleFace)} face at ${saleYield}% — settlement ${num(settlementValue)}${
          remaining ? `, ${num(remaining)} face retained` : ', position closed'
        }${deal.instrument === 'T-Bond' ? '. Coupon entitlement recalculated on the balance.' : ''}`,
      }),
    )
    message.success(`Sale booked — settlement value ${lkr(settlementValue)}`)
  }

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} lg={10}>
        <Card title="Sell a treasury holding" size="small">
          <Callout kind="workflow" icon="📉">
            A sale is entered either by ISIN or by client. Selling part of a bond recalculates the
            coupon entitlement on what is left, and an unsuccessful auction is recorded rather
            than deleted.
          </Callout>
          <Form layout="vertical" size="small">
            <Form.Item label="Find the holding by">
              <Segmented value={by} onChange={(v) => setBy(v as 'ISIN' | 'Client')} options={['ISIN', 'Client']} />
            </Form.Item>
            <Form.Item label={by === 'ISIN' ? 'ISIN' : 'Client holding'}>
              <Select
                showSearch
                value={dealId}
                onChange={setDealId}
                placeholder="Select"
                options={deals.map((d) => ({
                  value: d.id,
                  label:
                    by === 'ISIN'
                      ? `${d.isin ?? d.id} · ${num(d.faceValue)} face`
                      : `${clients.find((c) => c.id === d.clientId)?.clientCode} · ${d.instrument} ${num(d.faceValue)}`,
                }))}
              />
            </Form.Item>
            <Row gutter={10}>
              <Col span={12}>
                <Form.Item label="Sale face value">
                  <InputNumber style={{ width: '100%' }} value={saleFace} step={1_000_000} onChange={(v) => setSaleFace(v ?? 0)} />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item label="Sale yield %">
                  <InputNumber style={{ width: '100%' }} value={saleYield} step={0.05} onChange={(v) => setSaleYield(v ?? 0)} />
                </Form.Item>
              </Col>
            </Row>
            <Descriptions size="small" column={1} style={{ marginBottom: 12 }}>
              <Descriptions.Item label="Days to maturity">{days}</Descriptions.Item>
              <Descriptions.Item label="Settlement value">
                <strong>{lkr(settlementValue)}</strong>
              </Descriptions.Item>
            </Descriptions>
            <Space>
              <Button type="primary" disabled={!deal} onClick={() => sell(true)}>
                Book sale
              </Button>
              <Button disabled={!deal} onClick={() => sell(false)}>
                Not executed
              </Button>
            </Space>
          </Form>
        </Card>
      </Col>
      <Col xs={24} lg={14}>
        <Card title="Holdings available to sell" styles={{ body: { padding: 0 } }}>
          <Table
            rowKey="id"
            size="small"
            pagination={false}
            dataSource={deals}
            locale={{ emptyText: 'No settled treasury holdings' }}
            columns={[
              { title: 'Deal', dataIndex: 'id', width: 100, render: (v) => <span className="mono">{v}</span> },
              { title: 'Type', dataIndex: 'instrument', width: 90 },
              { title: 'ISIN', dataIndex: 'isin', render: (v) => <span className="mono">{v ?? '—'}</span> },
              {
                title: 'Client',
                render: (_, d) => clients.find((c) => c.id === d.clientId)?.clientCode ?? '—',
                width: 100,
              },
              {
                title: 'Face value',
                dataIndex: 'faceValue',
                align: 'right',
                render: (v) => <span className="mono">{num(v)}</span>,
              },
              {
                title: 'Coupon',
                width: 90,
                align: 'right',
                render: (_, d) =>
                  isins.find((i) => i.isin === d.isin)?.couponPct
                    ? `${isins.find((i) => i.isin === d.isin)?.couponPct}%`
                    : '—',
              },
              { title: 'Matures', dataIndex: 'maturityDate', width: 120 },
            ]}
          />
        </Card>
      </Col>
    </Row>
  )
}

// ---------------------------------------------------------------- FI-REP-15/16, FI-TB-13/14, FI-FD-08/09
function ConfirmationTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const { role, user } = useAppSelector((s) => s.session)
  const deals = useAppSelector((s) => s.fixedIncome)
  const clients = useAppSelector((s) => s.clients)
  const confirmations = useAppSelector((s) => s.fiDesk.confirmations)
  const [dealId, setDealId] = useState(deals[0]?.id)
  const [source, setSource] = useState<'Uploaded' | 'Manual entry'>('Uploaded')
  const [form] = Form.useForm()

  const deal = deals.find((d) => d.id === dealId)

  function record() {
    form.validateFields().then((v) => {
      if (!deal) return
      const client = clients.find((c) => c.id === deal.clientId)
      const ours = {
        'Client name': client?.legalName ?? '—',
        Address: client?.address ?? '—',
        'Investment amount': num(deal.faceValue),
        'Maturity amount': num(
          deal.faceValue + interestFor(deal.faceValue, deal.rate, deal.tradeDate, deal.maturityDate),
        ),
        Rate: `${deal.rate}%`,
        'Transaction date': deal.tradeDate,
        'Maturity date': deal.maturityDate,
        ISIN: deal.isin ?? '—',
        'Day basis': deal.fd?.dayCount ?? 'Actual/365',
      }
      const theirs: Record<string, string> = {
        ...ours,
        'Investment amount': v.amount ? num(v.amount) : ours['Investment amount'],
        Rate: v.rate ? `${v.rate}%` : ours.Rate,
        'Maturity date': v.maturityDate ? dayjs(v.maturityDate).format('YYYY-MM-DD') : ours['Maturity date'],
      }
      const fields = Object.keys(ours).map((name) => ({
        name,
        ours: (ours as Record<string, string>)[name],
        theirs: theirs[name] ?? '',
        matched: (ours as Record<string, string>)[name] === theirs[name],
      }))
      const missing = fields.filter((f) => !f.theirs || f.theirs === '—').map((f) => f.name)
      const record: FiConfirmation = {
        id: `CNF-${Math.floor(Math.random() * 900 + 10)}`,
        dealId: deal.id,
        receivedOn: new Date().toISOString().slice(0, 16).replace('T', ' '),
        source,
        fields,
        missingFields: missing,
        status: fields.every((f) => f.matched) && missing.length === 0 ? 'Matched' : 'Discrepancy',
      }
      dispatch(confirmationRecorded(record))
      if (record.status === 'Matched') {
        dispatch(dealPatched({ id: deal.id, patch: { status: 'Settled', stage: 4 } }))
        dispatch(dealHistoryAdded({ id: deal.id, text: `Confirmation ${record.id} matched — deal settled` }))
      }
      form.resetFields()
      message[record.status === 'Matched' ? 'success' : 'warning'](
        record.status === 'Matched'
          ? `${record.id} matched on every field — the deal is settled`
          : `${record.id} has ${fields.filter((f) => !f.matched).length} mismatch(es) — Head of Operations must authorise`,
      )
    })
  }

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} lg={9}>
        <Card title="Record a confirmation" size="small">
          <Callout kind="workflow" icon="✅">
            The counterparty's confirmation is matched field by field. A mismatch or a missing
            field cannot simply be waved through — it needs Head of Operations authorisation, and
            that authorisation is recorded.
          </Callout>
          <Form form={form} layout="vertical" size="small">
            <Form.Item label="Deal">
              <Select
                showSearch
                value={dealId}
                onChange={setDealId}
                options={deals.map((d) => ({ value: d.id, label: `${d.id} — ${d.instrument} ${d.counterparty}` }))}
              />
            </Form.Item>
            <Form.Item label="How it arrived">
              <Segmented value={source} onChange={(v) => setSource(v as typeof source)} options={['Uploaded', 'Manual entry']} />
            </Form.Item>
            <div className="section-title">What the counterparty says</div>
            <Row gutter={10}>
              <Col span={12}>
                <Form.Item name="amount" label="Investment amount">
                  <InputNumber style={{ width: '100%' }} step={1_000_000} placeholder={deal ? num(deal.faceValue) : ''} />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="rate" label="Rate %">
                  <InputNumber style={{ width: '100%' }} step={0.05} placeholder={deal ? String(deal.rate) : ''} />
                </Form.Item>
              </Col>
              <Col span={24}>
                <Form.Item name="maturityDate" label="Maturity date">
                  <DatePicker style={{ width: '100%' }} />
                </Form.Item>
              </Col>
            </Row>
            <Button type="primary" onClick={record} disabled={!deal}>
              Match confirmation
            </Button>
          </Form>
        </Card>
      </Col>

      <Col xs={24} lg={15}>
        <Card title="Confirmations" styles={{ body: { padding: 0 } }}>
          <Table
            rowKey="id"
            size="small"
            pagination={false}
            dataSource={confirmations}
            expandable={{
              expandedRowRender: (c) => (
                <Table
                  rowKey="name"
                  size="small"
                  pagination={false}
                  dataSource={c.fields}
                  columns={[
                    { title: 'Field', dataIndex: 'name', width: 170 },
                    { title: 'Our record', dataIndex: 'ours' },
                    { title: 'Counterparty', dataIndex: 'theirs' },
                    {
                      title: '',
                      width: 90,
                      render: (_, f) =>
                        f.matched ? (
                          <Tag color="green" bordered={false}>match</Tag>
                        ) : (
                          <Tag color="red" bordered={false}>differs</Tag>
                        ),
                    },
                  ]}
                />
              ),
            }}
            columns={[
              { title: 'Ref', dataIndex: 'id', width: 100, render: (v) => <span className="mono">{v}</span> },
              { title: 'Deal', dataIndex: 'dealId', width: 100, render: (v) => <span className="mono">{v}</span> },
              { title: 'Received', dataIndex: 'receivedOn', width: 150 },
              { title: 'Source', dataIndex: 'source', width: 130 },
              {
                title: 'Missing fields',
                dataIndex: 'missingFields',
                render: (v: string[]) => (v.length ? v.join(', ') : <span className="muted">none</span>),
              },
              {
                title: 'Status',
                dataIndex: 'status',
                width: 190,
                render: (v) => (
                  <Tag color={v === 'Matched' ? 'green' : v === 'Discrepancy' ? 'red' : 'gold'} bordered={false}>
                    {v}
                  </Tag>
                ),
              },
              {
                title: '',
                width: 150,
                render: (_, c) =>
                  c.status === 'Discrepancy' ? (
                    <Button
                      size="small"
                      onClick={() => {
                        if (role !== 'Operations' && role !== 'CEO / Director') {
                          message.error('Only the Head of Operations may authorise a discrepancy')
                          return
                        }
                        dispatch(confirmationAuthorised({ id: c.id, by: user }))
                        message.success(`${c.id} authorised with exception by ${user}`)
                      }}
                    >
                      Authorise
                    </Button>
                  ) : null,
              },
            ]}
          />
        </Card>
      </Col>
    </Row>
  )
}
