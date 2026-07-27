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
  Row,
  Select,
  Space,
  Table,
  Tag,
} from 'antd'
import { BankOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import type { CashTransaction, CashTxnType } from '../../domain/types'
import { useAppDispatch, useAppSelector } from '../../store'
import { submitForApproval } from '../../store/approvalsSlice'
import { cashPatched, cashRecorded } from '../../store/tradingSlice'
import { Callout, PageHead, StatusTag, Tile, lkr, num } from '../../components/common'

const TYPES: CashTxnType[] = ['Deposit', 'Withdrawal', 'Other Credit', 'Other Debit']
const CREDITS: CashTxnType[] = ['Deposit', 'Other Credit']

/**
 * IM-2a Cash Transfer. Client money in and out of the custody account. There is
 * no bank integration, so the bank's own reference is typed in — that reference
 * is what operations reconcile the statement against, and the approval is what
 * actually moves the custody balance.
 */
export default function CashTransfer() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const { role, user } = useAppSelector((s) => s.session)
  const clients = useAppSelector((s) => s.clients)
  const portfolios = useAppSelector((s) => s.portfolios)
  const accounts = useAppSelector((s) => s.accounts)
  const cash = useAppSelector((s) => s.trading.cash)

  const [form] = Form.useForm()
  const [clientId, setClientId] = useState<string | undefined>()
  const [type, setType] = useState<CashTxnType>('Deposit')

  const clientPortfolios = portfolios.filter((p) => p.clientId === clientId)
  const custody = accounts.find(
    (a) => a.clientId === clientId && a.kind === 'Custodian' && a.isDefault,
  )
  const isCredit = CREDITS.includes(type)

  const rows = cash.filter((c) => !clientId || c.clientId === clientId)
  const netIn = cash
    .filter((c) => c.status === 'Approved' && CREDITS.includes(c.type))
    .reduce((s, c) => s + c.amount, 0)
  const netOut = cash
    .filter((c) => c.status === 'Approved' && !CREDITS.includes(c.type))
    .reduce((s, c) => s + c.amount, 0)

  function save() {
    form.validateFields().then((v) => {
      const id = `CSH-3${Math.floor(Math.random() * 9000 + 100)}`
      const credit = CREDITS.includes(v.type)
      const txn: CashTransaction = {
        id,
        clientId: v.clientId,
        portfolioId: v.portfolioId,
        accountId: accounts.find((a) => a.clientId === v.clientId && a.isDefault)?.id,
        type: v.type,
        amount: v.amount,
        valueDate: dayjs(v.valueDate).format('YYYY-MM-DD'),
        bankReference: v.bankReference,
        remark: v.remark,
        status: 'Pending Approval',
        by: user,
        createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      }
      dispatch(cashRecorded(txn))

      const result = dispatch(
        submitForApproval(
          {
            entity: 'CashTransaction',
            entityId: id,
            entityLabel: `${v.type} — ${clients.find((c) => c.id === v.clientId)?.legalName} ${lkr(v.amount)}`,
            action: 'CREATE',
            // The signed delta is what lands on the custody balance once approved.
            payload: {
              portfolioId: v.portfolioId,
              delta: credit ? v.amount : -v.amount,
              bankReference: v.bankReference,
            },
            source: 'Cash Transfer',
            sourceKind: 'screen',
            value: v.amount,
          },
          { name: user, role },
        ),
      )
      dispatch(cashPatched({ id, patch: { approvalId: result.approvalId } }))
      form.resetFields()
      message[result.autoApproved ? 'success' : 'info'](
        result.autoApproved
          ? `${id} applied — no rule matched, cash balance updated`
          : `${id} recorded. ${result.approvalId} to ${result.rule?.approverRoles.join(' then ')} — the balance does not move until it clears.`,
      )
    })
  }

  return (
    <>
      <PageHead
        title="Cash Transfer"
        kind="screen"
        subtitle="Client money in and out of the custody account: funding a mandate, paying a redemption, fees and other credits or debits. Recorded here, checked by Operations, and only then reflected in the portfolio's cash."
      />

      <Callout kind="screen" icon="🏦">
        No bank feed exists, so the <strong>bank reference</strong> is the capture point — it is
        what the statement is reconciled against, and it travels with the transaction into the
        audit trail.
      </Callout>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} md={6}>
          <Tile label="Money in" value={lkr(netIn)} foot="Approved credits" accent="workflow" />
        </Col>
        <Col xs={12} md={6}>
          <Tile label="Money out" value={lkr(netOut)} foot="Approved debits" accent="approval" />
        </Col>
        <Col xs={12} md={6}>
          <Tile
            label="Awaiting Operations"
            value={cash.filter((c) => c.status === 'Pending Approval').length}
            foot="Balance not moved yet"
            accent="backend"
          />
        </Col>
        <Col xs={12} md={6}>
          <Tile
            label="Custody cash"
            value={lkr(portfolios.reduce((s, p) => s + p.cashBalance, 0))}
            foot="Across every portfolio"
            accent="screen"
          />
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={10}>
          <Card title="Custody account details" size="small" style={{ marginBottom: 16 }}>
            {custody ? (
              <Descriptions column={1} size="small">
                <Descriptions.Item label="Account number">
                  <span className="mono">{custody.accountNo}</span>
                </Descriptions.Item>
                <Descriptions.Item label="Bank">{custody.bank}</Descriptions.Item>
                <Descriptions.Item label="Branch">{custody.branch}</Descriptions.Item>
                <Descriptions.Item label="Cash balance">
                  {lkr(clientPortfolios.reduce((s, p) => s + p.cashBalance, 0))}
                </Descriptions.Item>
              </Descriptions>
            ) : (
              <span className="muted">Select a client to load the custody account.</span>
            )}
          </Card>

          <Card title="Record a cash movement" size="small">
            <Form
              form={form}
              layout="vertical"
              size="small"
              initialValues={{ type: 'Deposit', valueDate: dayjs(), amount: 5_000_000 }}
              onValuesChange={(ch) => {
                if (ch.clientId) setClientId(ch.clientId)
                if (ch.type) setType(ch.type)
              }}
            >
              <Row gutter={10}>
                <Col span={12}>
                  <Form.Item name="clientId" label="Client" rules={[{ required: true }]}>
                    <Select
                      placeholder="Select client"
                      options={clients.map((c) => ({
                        value: c.id,
                        label: `${c.clientCode} — ${c.legalName}`,
                      }))}
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="portfolioId" label="Portfolio" rules={[{ required: true }]}>
                    <Select
                      placeholder="Select client first"
                      options={clientPortfolios.map((p) => ({ value: p.id, label: p.code }))}
                    />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="type" label="Transaction type" rules={[{ required: true }]}>
                    <Select options={TYPES.map((v) => ({ value: v, label: v }))} />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="amount" label="Amount (LKR)" rules={[{ required: true }]}>
                    <InputNumber style={{ width: '100%' }} step={1_000_000} min={0} />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item name="valueDate" label="Value date" rules={[{ required: true }]}>
                    <DatePicker style={{ width: '100%' }} />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item
                    name="bankReference"
                    label="Bank reference"
                    rules={[{ required: true, message: 'Capture the bank reference' }]}
                  >
                    <Input placeholder="BOC/RTGS/26072600118" />
                  </Form.Item>
                </Col>
                <Col span={24}>
                  <Form.Item name="remark" label="Remark">
                    <Input.TextArea rows={2} placeholder="Initial funding of the balanced mandate" />
                  </Form.Item>
                </Col>
              </Row>

              <Alert
                type={isCredit ? 'success' : 'warning'}
                showIcon
                style={{ marginBottom: 12 }}
                message={
                  isCredit
                    ? 'A credit increases the custody cash balance once Operations approves it.'
                    : 'A debit reduces the custody cash balance. Make sure the cash is actually there — a sale may still be unsettled.'
                }
              />

              <Space>
                <Button onClick={() => form.resetFields()}>Clear</Button>
                <Button type="primary" icon={<BankOutlined />} onClick={save}>
                  Save
                </Button>
              </Space>
            </Form>
          </Card>
        </Col>

        <Col xs={24} lg={14}>
          <Card
            title="Cash transactions"
            extra={
              <Select
                allowClear
                placeholder="All clients"
                style={{ width: 220 }}
                value={clientId}
                onChange={setClientId}
                options={clients.map((c) => ({ value: c.id, label: c.legalName }))}
              />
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
                  title: 'Transaction ID',
                  dataIndex: 'id',
                  width: 120,
                  render: (v) => <span className="mono">{v}</span>,
                },
                {
                  title: 'Client · portfolio',
                  render: (_, c) => (
                    <div>
                      <div style={{ fontSize: 13 }}>
                        {clients.find((x) => x.id === c.clientId)?.legalName}
                      </div>
                      <span className="mono muted">
                        {portfolios.find((p) => p.id === c.portfolioId)?.code}
                      </span>
                    </div>
                  ),
                },
                {
                  title: 'Type',
                  dataIndex: 'type',
                  width: 130,
                  render: (v: CashTxnType) => (
                    <Tag color={CREDITS.includes(v) ? 'green' : 'red'} bordered={false}>
                      {v}
                    </Tag>
                  ),
                },
                {
                  title: 'Amount',
                  dataIndex: 'amount',
                  align: 'right',
                  render: (v, c) => (
                    <span
                      className="mono"
                      style={{ color: CREDITS.includes(c.type) ? '#15803D' : '#B91C1C' }}
                    >
                      {CREDITS.includes(c.type) ? '+' : '−'}
                      {num(v)}
                    </span>
                  ),
                },
                {
                  title: 'Bank reference',
                  dataIndex: 'bankReference',
                  responsive: ['lg'],
                  render: (v) => <span className="mono">{v}</span>,
                },
                { title: 'Value date', dataIndex: 'valueDate', width: 110 },
                {
                  title: 'Status',
                  dataIndex: 'status',
                  width: 140,
                  render: (v) => <StatusTag status={v} />,
                },
              ]}
            />
          </Card>
        </Col>
      </Row>
    </>
  )
}
