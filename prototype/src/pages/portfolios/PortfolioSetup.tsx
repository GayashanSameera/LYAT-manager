import { useState } from 'react'
import {
  Alert,
  App,
  Button,
  Card,
  Col,
  Descriptions,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Space,
  Steps,
  Table,
  Tag,
  DatePicker,
} from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import type { Portfolio } from '../../domain/types'
import { useAppDispatch, useAppSelector } from '../../store'
import { submitForApproval } from '../../store/approvalsSlice'
import { portfolioAdded, portfolioPatched } from '../../store/entitiesSlice'
import { Callout, PageHead, StatusTag, holdingValue, lkr, num } from '../../components/common'

const SETUP_STEPS = [
  { title: 'Identity', hint: 'Code, name, base currency, mandate type' },
  { title: 'Strategy', hint: 'Which approved strategy governs this portfolio' },
  { title: 'Accounts', hint: 'Custodian and CDS accounts used for settlement' },
  { title: 'Funding', hint: 'Opening cash, valuation frequency, reporting group' },
  { title: 'Activation', hint: 'Compliance sign-off before the first trade' },
]

export default function PortfolioSetup() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const { role, user } = useAppSelector((s) => s.session)
  const portfolios = useAppSelector((s) => s.portfolios)
  const clients = useAppSelector((s) => s.clients)
  const strategies = useAppSelector((s) => s.strategies)
  const accounts = useAppSelector((s) => s.accounts)
  const advisorCodes = useAppSelector((s) => s.users.advisorCodes)

  const [selectedId, setSelectedId] = useState(portfolios[0]?.id)
  const [open, setOpen] = useState(false)
  const [form] = Form.useForm()

  const selected = portfolios.find((p) => p.id === selectedId) ?? portfolios[0]
  const client = clients.find((c) => c.id === selected?.clientId)
  const strategy = strategies.find((s) => s.id === selected?.strategyId)

  const step = !selected
    ? 0
    : selected.status === 'Active'
      ? 4
      : selected.status === 'Pending Approval'
        ? 4
        : selected.custodianAccountId
          ? 3
          : selected.strategyId
            ? 2
            : 1

  function create() {
    form.validateFields().then((v) => {
      const id = `PF-${Math.floor(Math.random() * 900 + 100)}`
      const c = clients.find((x) => x.id === v.clientId)!
      // CO-33: the portfolio code follows the client reference and portfolio type.
      const suffix =
        v.portfolioType === 'Fixed Income'
          ? 'FI'
          : v.portfolioType === 'Cash Management'
            ? 'FI-CM'
            : v.portfolioType === 'Equity'
              ? 'EQ'
              : 'BAL'
      const code = v.code || `${c.clientCode}-${suffix}`
      // CO-17: portfolio codes are unique.
      if (portfolios.some((p) => p.code.toLowerCase() === code.toLowerCase())) {
        message.error(`Portfolio ${code} already exists`)
        return
      }
      const p: Portfolio = {
        id,
        code,
        name: v.name,
        clientId: v.clientId,
        strategyId: v.strategyId,
        currency: v.currency ?? 'LKR',
        accountType: v.accountType,
        custodianAccountId: v.custodianAccountId,
        cdsAccountId: v.cdsAccountId,
        openingCash: v.openingCash ?? 0,
        marketValue: 0,
        cashBalance: v.openingCash ?? 0,
        valuationFrequency: v.valuationFrequency ?? 'Daily',
        reportingGroup: v.reportingGroup ?? c.clientType,
        status: 'Draft',
        holdings: [],
        portfolioType: v.portfolioType,
        fromDate: v.fromDate ? dayjs(v.fromDate).format('YYYY-MM-DD') : undefined,
        portfolioManagerId: v.portfolioManagerId,
      }
      dispatch(portfolioAdded(p))
      setSelectedId(id)
      setOpen(false)
      form.resetFields()
      message.success(`${p.code} created as a draft — activate it when the accounts are live`)
    })
  }

  function activate() {
    if (!selected) return
    dispatch(portfolioPatched({ id: selected.id, patch: { status: 'Pending Approval' } }))
    const result = dispatch(
      submitForApproval(
        {
          entity: 'Portfolio',
          entityId: selected.id,
          entityLabel: `Portfolio — ${selected.code}`,
          action: 'SUBMIT',
          payload: { status: 'Active', openingCash: selected.openingCash },
          source: 'Portfolio Setup',
          sourceKind: 'workflow',
          value: selected.openingCash,
        },
        { name: user, role },
      ),
    )
    message.info(
      result.autoApproved
        ? 'Activated immediately — no rule matched'
        : `${result.approvalId} routed to ${result.rule?.approverRoles.join(' then ')}. No trade can book until it clears.`,
    )
  }

  const clientAccounts = (kind: string) =>
    accounts.filter((a) => a.clientId === selected?.clientId && a.kind === kind)

  return (
    <>
      <PageHead
        title="Portfolio Setup"
        kind="workflow"
        subtitle="Five steps across two roles, and it can sit half-finished while operations wait for a custodian account to open. That waiting is what makes it a workflow rather than a form."
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
            New portfolio
          </Button>
        }
      />

      <Callout kind="workflow" icon="⛓">
        The strategy and the custodian account both come from screens. Portfolio Setup consumes
        them; it never edits them.
      </Callout>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={8}>
          <Card title="Portfolios" size="small" styles={{ body: { padding: 0 } }}>
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={portfolios}
              rowClassName={(r) => (r.id === selected?.id ? 'hl-row clickable' : 'clickable')}
              onRow={(r) => ({ onClick: () => setSelectedId(r.id) })}
              columns={[
                {
                  title: 'Portfolio',
                  render: (_, r) => (
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{r.name}</div>
                      <span className="mono muted">{r.code}</span>
                    </div>
                  ),
                },
                {
                  title: 'Value',
                  dataIndex: 'marketValue',
                  width: 118,
                  align: 'right',
                  render: (v) => <span className="mono">{num(v)}</span>,
                },
                {
                  title: 'Status',
                  dataIndex: 'status',
                  width: 128,
                  render: (v) => <StatusTag status={v} />,
                },
              ]}
            />
          </Card>
        </Col>

        <Col xs={24} lg={16}>
          {selected && (
            <>
              <Card style={{ marginBottom: 16 }}>
                <Steps
                  size="small"
                  current={step}
                  items={SETUP_STEPS.map((s) => ({ title: s.title, description: s.hint }))}
                />
              </Card>

              <Card
                title={
                  <Space wrap>
                    {selected.name}
                    <span className="mono muted">{selected.code}</span>
                    <StatusTag status={selected.status} />
                  </Space>
                }
                extra={
                  selected.status === 'Draft' || selected.status === 'Changes Requested' ? (
                    <Button type="primary" onClick={activate}>
                      Submit for activation
                    </Button>
                  ) : selected.status === 'Pending Approval' ? (
                    <Tag color="purple">waiting on compliance</Tag>
                  ) : null
                }
              >
                {selected.status === 'Changes Requested' && (
                  <Alert
                    type="error"
                    showIcon
                    style={{ marginBottom: 16 }}
                    message="Returned by the checker"
                    description="Fix the flagged item and submit again — the draft was never lost."
                  />
                )}

                <Descriptions column={{ xs: 1, md: 2 }} size="small" bordered>
                  <Descriptions.Item label="Client">{client?.legalName ?? '—'}</Descriptions.Item>
                  <Descriptions.Item label="Strategy">
                    {strategy ? `${strategy.name} (${strategy.code})` : '—'}
                  </Descriptions.Item>
                  <Descriptions.Item label="Mandate type">{selected.accountType}</Descriptions.Item>
                  <Descriptions.Item label="Base currency">{selected.currency}</Descriptions.Item>
                  <Descriptions.Item label="Custodian account">
                    <span className="mono">
                      {accounts.find((a) => a.id === selected.custodianAccountId)?.accountNo ?? '—'}
                    </span>
                  </Descriptions.Item>
                  <Descriptions.Item label="CDS account">
                    <span className="mono">
                      {accounts.find((a) => a.id === selected.cdsAccountId)?.accountNo ?? '—'}
                    </span>
                  </Descriptions.Item>
                  <Descriptions.Item label="Opening cash">
                    {lkr(selected.openingCash)}
                  </Descriptions.Item>
                  <Descriptions.Item label="Cash balance">
                    {lkr(selected.cashBalance)}
                  </Descriptions.Item>
                  <Descriptions.Item label="Valuation">
                    {selected.valuationFrequency}
                  </Descriptions.Item>
                  <Descriptions.Item label="Reporting group">
                    {selected.reportingGroup}
                  </Descriptions.Item>
                </Descriptions>

                <div className="section-title" style={{ marginTop: 20 }}>
                  Holdings
                </div>
                <Table
                  rowKey="instrument"
                  size="small"
                  pagination={false}
                  dataSource={selected.holdings}
                  locale={{ emptyText: 'No holdings — the portfolio has not traded yet' }}
                  columns={[
                    { title: 'Instrument', dataIndex: 'instrument' },
                    { title: 'Asset class', dataIndex: 'assetClass', responsive: ['md'] },
                    {
                      title: 'Quantity',
                      dataIndex: 'quantity',
                      align: 'right',
                      render: (v) => <span className="mono">{num(v)}</span>,
                    },
                    {
                      title: 'Avg price',
                      dataIndex: 'avgPrice',
                      align: 'right',
                      render: (v) => <span className="mono">{num(v, 2)}</span>,
                    },
                    {
                      title: 'Market price',
                      dataIndex: 'marketPrice',
                      align: 'right',
                      render: (v) => <span className="mono">{num(v, 2)}</span>,
                    },
                    {
                      title: 'Market value',
                      align: 'right',
                      render: (_, h) => <span className="mono">{num(holdingValue(h))}</span>,
                    },
                  ]}
                />
              </Card>
            </>
          )}
        </Col>
      </Row>

      <Modal
        open={open}
        title="New portfolio"
        okText="Create draft"
        onOk={create}
        onCancel={() => setOpen(false)}
        width={680}
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            clientId: clients[0]?.id,
            currency: 'LKR',
            accountType: 'Discretionary',
            valuationFrequency: 'Daily',
            openingCash: 25_000_000,
          }}
        >
          <Row gutter={12}>
            <Col span={12}>
              <Form.Item name="clientId" label="Client" rules={[{ required: true }]}>
                <Select options={clients.map((c) => ({ value: c.id, label: c.legalName }))} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="strategyId" label="Strategy" rules={[{ required: true }]}>
                <Select
                  options={strategies.map((s) => ({
                    value: s.id,
                    label: `${s.name} (${s.code})`,
                    disabled: s.status !== 'Active',
                  }))}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="code"
                label="Portfolio code"
                tooltip="Leave blank to generate from the client code and portfolio type (CO-33)"
              >
                <Input placeholder="auto — PER0007-FI" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="portfolioType" label="Portfolio type" rules={[{ required: true }]}>
                <Select
                  options={['Fixed Income', 'Equity', 'Cash Management', 'Balanced'].map((v) => ({
                    value: v,
                    label: v,
                  }))}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="portfolioManagerId"
                label="Portfolio Manager"
                rules={[{ required: true, message: 'A portfolio must be tagged to a PM (CO-34)' }]}
                tooltip="The PM tagged here approves the portfolio and owns it afterwards"
              >
                <Select
                  options={advisorCodes.map((a) => ({ value: a.id, label: `${a.code} — ${a.name}` }))}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="fromDate" label="From date" tooltip="Date of the first asset">
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="name" label="Portfolio name" rules={[{ required: true }]}>
                <Input placeholder="Perera Holdings — Income" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="accountType" label="Mandate type">
                <Select options={['Discretionary', 'Advisory', 'Execution only'].map((v) => ({ value: v, label: v }))} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="currency" label="Currency">
                <Select options={['LKR', 'USD'].map((v) => ({ value: v, label: v }))} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="valuationFrequency" label="Valuation">
                <Select options={['Daily', 'Weekly', 'Monthly'].map((v) => ({ value: v, label: v }))} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="openingCash" label="Opening cash (LKR)">
                <InputNumber style={{ width: '100%' }} step={1_000_000} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="reportingGroup" label="Reporting group">
                <Input placeholder="Corporate — Colombo" />
              </Form.Item>
            </Col>
          </Row>
          <span className="muted" style={{ fontSize: 12.5 }}>
            Accounts can be attached later — that is the step that usually waits on the custodian.
            {selected && ` ${clientAccounts('Custodian').length} custodian account(s) exist for the currently selected client.`}
          </span>
        </Form>
      </Modal>
    </>
  )
}
