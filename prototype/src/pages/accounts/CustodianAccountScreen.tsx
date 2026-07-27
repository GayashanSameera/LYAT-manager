import { useState } from 'react'
import {
  App,
  Button,
  Card,
  Col,
  Form,
  Input,
  Row,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  Upload,
  DatePicker,
  Checkbox,
} from 'antd'
import { SaveOutlined, StarOutlined, UploadOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import type { AccountKind, CustodianAccount } from '../../domain/types'
import { useAppDispatch, useAppSelector } from '../../store'
import { submitForApproval } from '../../store/approvalsSlice'
import { accountAdded, accountPatched, defaultAccountSet } from '../../store/entitiesSlice'
import { Callout, PageHead, StatusTag } from '../../components/common'

const KINDS: AccountKind[] = ['Custodian', 'CDS', 'GSEC/CBSL', 'Settlement', 'Bank']
const BANKS = [
  'Bank of Ceylon',
  'Sampath Bank',
  'HNB Custody',
  'Commercial Bank',
  'Seylan Bank',
  'CDS — Colombo Stock Exchange',
  'Central Bank of Sri Lanka',
]

export default function CustodianAccountScreen() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const { role, user } = useAppSelector((s) => s.session)
  const clients = useAppSelector((s) => s.clients)
  const accounts = useAppSelector((s) => s.accounts)

  const [clientId, setClientId] = useState(clients[0]?.id)
  const [kind, setKind] = useState<AccountKind>('Custodian')
  const [editingId, setEditingId] = useState<string | undefined>()
  const [form] = Form.useForm<CustodianAccount>()

  const client = clients.find((c) => c.id === clientId)
  const rows = accounts.filter((a) => a.clientId === clientId && a.kind === kind)

  function save() {
    const v = form.getFieldsValue()
    const existing = accounts.find((a) => a.id === editingId)
    const id = existing?.id ?? `ACC-${Math.floor(Math.random() * 900 + 100)}`

    // Duplicate-account alert — every creation screen checks before it writes.
    if (!existing) {
      const clash = accounts.find(
        (a) => a.accountNo.trim() === String(v.accountNo ?? '').trim() && a.kind === kind,
      )
      if (clash) {
        message.error(
          `This account is already available — ${clash.accountNo} on ${clash.bank}`,
        )
        return
      }
    }

    if (!existing) {
      dispatch(
        accountAdded({
          id,
          clientId: clientId!,
          kind,
          bank: v.bank,
          branch: v.branch ?? '',
          accountNo: v.accountNo,
          accountName: v.accountName ?? client!.legalName,
          currency: v.currency ?? 'LKR',
          isDefault: false,
          status: 'Draft',
          documents: [],
          updatedAt: new Date().toISOString().slice(0, 10),
          cashTransferDate: v.cashTransferDate
            ? dayjs(v.cashTransferDate as unknown as dayjs.Dayjs).format('YYYY-MM-DD')
            : undefined,
          entityCode: v.entityCode,
          clientNic: v.clientNic ?? client?.nic,
          securitySpecification: v.securitySpecification,
          openingConfirmation: v.openingConfirmation,
          isFundTransferAccount: !!v.isFundTransferAccount,
        }),
      )
    }

    const changedFields = existing
      ? (Object.keys(v) as (keyof CustodianAccount)[]).filter(
          (k) => v[k] !== undefined && v[k] !== existing[k],
        )
      : ['accountNo', 'bank']

    const result = dispatch(
      submitForApproval(
        {
          entity: 'CustodianAccount',
          entityId: id,
          entityLabel: `${kind} account — ${v.bank} ${v.currency ?? 'LKR'}`,
          action: existing ? 'UPDATE' : 'CREATE',
          payload: {
            bank: v.bank,
            branch: v.branch,
            accountNo: v.accountNo,
            accountName: v.accountName,
            currency: v.currency,
          },
          before: existing
            ? { bank: existing.bank, accountNo: existing.accountNo, status: existing.status }
            : undefined,
          source: 'Custodian Account screen',
          sourceKind: 'screen',
          changedFields: changedFields as string[],
        },
        { name: user, role },
      ),
    )

    if (result.autoApproved) {
      message.success('Saved and applied immediately — no rule matched (cosmetic change).')
    } else {
      dispatch(accountPatched({ id, patch: { status: 'Pending Approval' } }))
      message.info(
        `${result.approvalId} routed to ${result.rule?.approverRoles.join(', ')}. The previously active account keeps settling.`,
      )
    }
    setEditingId(undefined)
    form.resetFields()
  }

  return (
    <>
      <PageHead
        title="Custodian Accounts"
        kind="screen"
        subtitle="Custodian, bank, CDS and GSEC/CBSL records are reference data. Validation runs inline on save — it is not a separate workflow stage."
        extra={
          <Select
            value={clientId}
            onChange={setClientId}
            style={{ width: 260 }}
            options={clients.map((c) => ({ value: c.id, label: c.legalName }))}
          />
        }
      />

      <Callout kind="screen" icon="🖥">
        Two different outcomes on the same screen: change the <strong>account number</strong> or{' '}
        <strong>bank</strong> and a rule fires — the change is staged and routed to Operations.
        Change only the <strong>branch</strong> or <strong>account name</strong> and no rule
        matches, so it applies instantly and is still audited.
      </Callout>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={14}>
          <Card
            title={`${client?.legalName} — accounts`}
            styles={{ body: { padding: 0 } }}
            extra={<span className="muted" style={{ fontSize: 12 }}>Client Profile › Accounts</span>}
          >
            <Tabs
              activeKey={kind}
              onChange={(k) => setKind(k as AccountKind)}
              style={{ padding: '0 16px' }}
              items={KINDS.map((k) => ({
                key: k,
                label: `${k}${
                  accounts.filter((a) => a.clientId === clientId && a.kind === k).length
                    ? ` (${accounts.filter((a) => a.clientId === clientId && a.kind === k).length})`
                    : ''
                }`,
              }))}
            />
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={rows}
              columns={[
                { title: 'Bank / institution', dataIndex: 'bank', ellipsis: true },
                {
                  title: 'Account no.',
                  dataIndex: 'accountNo',
                  width: 160,
                  render: (v) => <span className="mono">{v}</span>,
                },
                { title: 'Ccy', dataIndex: 'currency', width: 62 },
                {
                  title: 'Default',
                  dataIndex: 'isDefault',
                  width: 82,
                  render: (v: boolean) => (v ? <Tag color="blue">Yes</Tag> : <span className="muted">No</span>),
                },
                {
                  title: 'Status',
                  dataIndex: 'status',
                  width: 140,
                  render: (v) => <StatusTag status={v} />,
                },
                {
                  title: '',
                  width: 130,
                  render: (_, r) => (
                    <Space size={4}>
                      <Button
                        size="small"
                        type="link"
                        onClick={() => {
                          setEditingId(r.id)
                          form.setFieldsValue(r)
                        }}
                      >
                        Edit
                      </Button>
                      {r.kind === 'Custodian' && !r.isDefault && r.status === 'Active' && (
                        <Button
                          size="small"
                          type="link"
                          icon={<StarOutlined />}
                          onClick={() =>
                            dispatch(defaultAccountSet({ clientId: clientId!, id: r.id }))
                          }
                        >
                          Default
                        </Button>
                      )}
                    </Space>
                  ),
                },
              ]}
            />
          </Card>
        </Col>

        <Col xs={24} lg={10}>
          <Card title={editingId ? 'Edit account' : `New ${kind} account`}>
            <Form form={form} layout="vertical" initialValues={{ currency: 'LKR' }}>
              <Form.Item name="bank" label="Bank / institution" rules={[{ required: true }]}>
                <Select
                  showSearch
                  placeholder="Bank of Ceylon"
                  options={BANKS.map((b) => ({ value: b, label: b }))}
                />
              </Form.Item>
              <Form.Item name="branch" label="Branch">
                <Input placeholder="Corporate — Colombo 01" />
              </Form.Item>
              <Form.Item name="accountNo" label="Account number" rules={[{ required: true }]}>
                <Input placeholder="0072-4451-8890" />
              </Form.Item>
              <Form.Item name="accountName" label="Account name">
                <Input placeholder={client?.legalName} />
              </Form.Item>
              <Form.Item name="currency" label="Currency">
                <Select options={['LKR', 'USD', 'EUR', 'GBP'].map((c) => ({ value: c, label: c }))} />
              </Form.Item>

              {/* Kind-specific fields — a CDS account is not a cash account. */}
              {kind === 'Custodian' && (
                <>
                  <Form.Item name="cashTransferDate" label="Cash transfer date">
                    <DatePicker style={{ width: '100%' }} />
                  </Form.Item>
                  <Form.Item
                    name="isFundTransferAccount"
                    valuePropName="checked"
                    label="Fund transfer account"
                    tooltip="An account Lynear pays money back to. A client may have several."
                  >
                    <Checkbox>Use for payments back to the client</Checkbox>
                  </Form.Item>
                </>
              )}

              {kind === 'CDS' && (
                <>
                  <Form.Item name="clientNic" label="Client NIC">
                    <Input placeholder={client?.nic ?? client?.clientId} />
                  </Form.Item>
                  <Form.Item name="entityCode" label="Entity code">
                    <Input placeholder="ENT-4471" />
                  </Form.Item>
                </>
              )}

              {kind === 'GSEC/CBSL' && (
                <Form.Item
                  name="securitySpecification"
                  label="Security specification"
                  tooltip="Which government securities this CBSL account holds"
                >
                  <Select
                    options={['Repo', 'T-Bond', 'T-Bill'].map((v) => ({ value: v, label: v }))}
                  />
                </Form.Item>
              )}
              <Form.Item label="Account opening confirmation">
                <Upload
                  beforeUpload={() => false}
                  onChange={() => message.success('Opening confirmation attached')}
                >
                  <Button icon={<UploadOutlined />}>Upload opening confirmation</Button>
                </Upload>
              </Form.Item>
              {editingId && (
                <Form.Item label="Account deactivation confirmation">
                  <Upload
                    beforeUpload={() => false}
                    onChange={() => message.success('Deactivation confirmation attached')}
                  >
                    <Button icon={<UploadOutlined />}>Upload deactivation confirmation</Button>
                  </Upload>
                </Form.Item>
              )}
              <Space>
                <Button type="primary" icon={<SaveOutlined />} onClick={save}>
                  Save
                </Button>
                <Button
                  onClick={() => {
                    setEditingId(undefined)
                    form.resetFields()
                  }}
                >
                  Clear
                </Button>
              </Space>
            </Form>
          </Card>

          <Card title="Inline validation" size="small" style={{ marginTop: 16 }}>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.8 }}>
              <li>Account number must be unique across the client</li>
              <li>Custody accounts require a mandate letter before activation</li>
              <li>Exactly one default custodian account per client</li>
              <li>Currency must match at least one portfolio on the client</li>
            </ul>
            <div className="muted" style={{ fontSize: 12, marginTop: 10 }}>
              All of it runs on save. None of it is a stage.
            </div>
          </Card>
        </Col>
      </Row>
    </>
  )
}
