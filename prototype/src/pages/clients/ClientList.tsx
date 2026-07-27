import { useState } from 'react'
import { App, Button, Card, Form, Input, Modal, Progress, Select, Space, Table, Tag } from 'antd'
import { DownloadOutlined, PlusOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import { useAppDispatch, useAppSelector } from '../../store'
import { clientAdded, instanceAdded } from '../../store/entitiesSlice'
import { Callout, PageHead, StatusTag } from '../../components/common'
import type { Client, OnboardingInstance } from '../../domain/types'
import { requiredDocuments } from '../../domain/seed'
import { exportCsv } from '../../domain/exportFile'
import dayjs from 'dayjs'
import { DatePicker } from 'antd'

const STAGE_DEFS: OnboardingInstance['stages'] = [
  { key: 'intake', title: 'Prospect Intake', role: 'Front Office', status: 'In Progress', completion: 20, kind: 'workflow' },
  { key: 'approvalToProceed', title: 'Approval to Proceed', role: 'CEO / Director', status: 'Not started', completion: 0, kind: 'workflow' },
  { key: 'kyc', title: 'KYC Collection', role: 'Front Office', status: 'Not started', completion: 0, kind: 'workflow' },
  { key: 'documents', title: 'Agreements & Documents', role: 'Front Office', status: 'Not started', completion: 0, kind: 'workflow' },
  { key: 'compliance', title: 'Compliance Review', role: 'Compliance', status: 'Not started', completion: 0, kind: 'workflow' },
  { key: 'registration', title: 'Client Information', role: 'Operations', status: 'Not started', completion: 0, kind: 'screen' },
  { key: 'accounts', title: 'Custodian Account', role: 'Operations', status: 'Not started', completion: 0, kind: 'screen' },
  { key: 'strategy', title: 'Strategy Creation', role: 'Portfolio Manager', status: 'Not started', completion: 0, kind: 'screen' },
  { key: 'portfolio', title: 'Portfolio Creation', role: 'Portfolio Manager', status: 'Not started', completion: 0, kind: 'workflow' },
  { key: 'valuation', title: 'Security Valuation', role: 'Operations', status: 'Not started', completion: 0, kind: 'screen' },
  { key: 'fees', title: 'Fees', role: 'Operations', status: 'Not started', completion: 0, kind: 'screen' },
  { key: 'wht', title: 'Withholding Tax', role: 'Operations', status: 'Not started', completion: 0, kind: 'screen' },
  { key: 'final', title: 'Final Approval', role: 'CEO / Director', status: 'Not started', completion: 0, kind: 'workflow' },
]

export default function ClientList() {
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const clients = useAppSelector((s) => s.clients)
  const onboarding = useAppSelector((s) => s.onboarding)
  const { user } = useAppSelector((s) => s.session)
  const [open, setOpen] = useState(false)
  const [form] = Form.useForm()
  const clientTypeWatch = Form.useWatch('clientType', form)
  const strategies = useAppSelector((s) => s.strategies)
  const portfolios = useAppSelector((s) => s.portfolios)
  /** CO-07: find every client whose document dates fall inside a range. */
  const [docRange, setDocRange] = useState<[dayjs.Dayjs, dayjs.Dayjs] | null>(null)
  const [docType, setDocType] = useState<string | undefined>()
  const [strategyFilter, setStrategyFilter] = useState<string | undefined>()

  const rows = clients.filter((c) => {
    if (strategyFilter) {
      const has = portfolios.some((p) => p.clientId === c.id && p.strategyId === strategyFilter)
      if (!has) return false
    }
    if (!docRange && !docType) return true
    return c.documents.some((d) => {
      if (docType && d.docType !== docType) return false
      const dates = [d.validFrom, d.validTo].filter(Boolean) as string[]
      if (!docRange) return dates.length > 0
      return dates.some(
        (x) => dayjs(x).isAfter(docRange[0].startOf('day')) && dayjs(x).isBefore(docRange[1].endOf('day')),
      )
    })
  })

  /** CO-10: export the filtered client list for Excel. */
  function exportClients() {
    const ok = exportCsv(
      `clients-${dayjs().format('YYYYMMDD')}`,
      rows.map((c) => ({
        'Client Code': c.clientCode,
        'Client ID': c.clientId,
        'Legal name': c.legalName,
        Type: c.clientType,
        Vertical: c.vertical,
        Status: c.clientStatus,
        Adviser: c.adviser,
        'Risk profile': c.riskProfile,
        'Liquidity needs': c.liquidityNeeds ?? '',
        Strategy: strategies.find((st) => portfolios.some((p) => p.clientId === c.id && p.strategyId === st.id))?.name ?? '',
        'Creation date': c.creationDate ?? '',
        'Investment start date': c.investmentStartDate ?? '',
        'Documents received': `${c.documents.filter((d) => d.status === 'Received').length}/${c.documents.length}`,
      })),
    )
    message[ok ? 'success' : 'warning'](ok ? 'clients.csv downloaded' : 'Nothing to export')
  }

  /** CO-17: no duplicate Client ID or Client Code is permitted. */
  function duplicateOf(v: { clientId: string; clientCode: string }) {
    const byId = clients.find((c) => c.clientId?.toLowerCase() === v.clientId?.toLowerCase())
    if (byId) return `This client is already available — ${byId.clientCode} (${byId.legalName})`
    const byCode = clients.find(
      (c) => c.clientCode.toLowerCase() === v.clientCode?.toLowerCase(),
    )
    if (byCode) return `Client Code ${byCode.clientCode} is already used by ${byCode.legalName}`
    return undefined
  }

  function createClient() {
    form.validateFields().then((v) => {
      const duplicate = duplicateOf(v)
      if (duplicate) {
        message.error(duplicate)
        return
      }
      const id = `CL-${Math.floor(Math.random() * 9000 + 1000)}`
      const instId = `ONB-${Math.floor(Math.random() * 900 + 2100)}`
      const today = new Date().toISOString().slice(0, 10)
      const client: Client = {
        id,
        clientCode: v.clientCode,
        clientId: v.clientId,
        // CO-16: the identifier type follows the client type.
        clientIdType: v.clientType === 'Corporate' ? 'Company Registration' : 'NIC',
        legalName: v.legalName,
        clientType: v.clientType,
        vertical: v.vertical,
        registrationNo: v.clientType === 'Corporate' ? v.clientId : undefined,
        nic: v.clientType !== 'Corporate' ? v.clientId : undefined,
        taxId: v.taxId,
        email: v.email ?? '',
        emails: v.email ? [v.email] : [],
        phone: v.phone ?? '',
        phones: v.phone ? [v.phone] : [],
        address: v.address ?? '',
        adviser: v.adviser,
        riskProfile: v.riskProfile,
        investmentObjective: v.investmentObjective,
        liquidityNeeds: v.liquidityNeeds,
        mandateSummary: v.mandateSummary ?? '',
        status: 'Draft',
        // CO-18: a new record starts as a Prospect and only becomes Confirmed
        // once assets have arrived.
        clientStatus: 'Prospect',
        onboardingStatus: 'In Progress',
        passportHistory: [],
        fatcaLiable: false,
        sourceOfWealth: [],
        pep: false,
        jointHolders:
          v.clientType === 'Joint'
            ? [{ id: 'JH-1', isPrimary: true, fullName: v.legalName, nic: v.clientId }]
            : [],
        directors: [],
        beneficialOwners: [],
        nominees: [],
        counterpartyChecks: [],
        // CO-14: creation date now; investment start date only when funds arrive.
        createdAt: today,
        creationDate: today,
        // CO-02: the checklist depends on the client type.
        documents: requiredDocuments(v.clientType),
        changeLog: [],
      }
      dispatch(clientAdded(client))
      dispatch(
        instanceAdded({
          id: instId,
          clientId: id,
          clientName: v.legalName,
          currentStage: 0,
          status: 'In Progress',
          startedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
          stages: STAGE_DEFS.map((s) => ({ ...s })),
          history: [
            {
              at: new Date().toISOString().slice(0, 16).replace('T', ' '),
              by: user,
              text: `Intake started — ${v.clientType} client, ${v.vertical}, ID ${v.clientId}`,
            },
          ],
        }),
      )
      setOpen(false)
      form.resetFields()
      message.success(`${instId} created — draft saved, resume any time`)
      navigate(`/onboarding/${instId}`)
    })
  }

  return (
    <>
      <PageHead
        title="Clients & Onboarding"
        kind="workflow"
        subtitle="Onboarding is a genuine workflow: 9 stages, 5 roles, and it survives overnight pauses. Drafts stay editable and resumable — nothing is lost when the user closes the browser."
        extra={
          <Space wrap>
            <Select
              allowClear
              placeholder="Document type"
              style={{ width: 190 }}
              value={docType}
              onChange={setDocType}
              options={[...new Set(clients.flatMap((c) => c.documents.map((d) => d.docType)))].map(
                (v) => ({ value: v, label: v }),
              )}
            />
            <DatePicker.RangePicker
              placeholder={['Doc date from', 'to']}
              value={docRange}
              onChange={(v) => setDocRange(v as [dayjs.Dayjs, dayjs.Dayjs] | null)}
            />
            <Select
              allowClear
              placeholder="Strategy"
              style={{ width: 180 }}
              value={strategyFilter}
              onChange={setStrategyFilter}
              options={strategies.map((st) => ({ value: st.id, label: st.name }))}
            />
            <Button icon={<DownloadOutlined />} onClick={exportClients}>
              Export
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
              New client intake
            </Button>
          </Space>
        }
      />

      <Callout kind="workflow" icon="⛓">
        Two of the nine stages are marked <span className="kind kind-screen">screen</span> —
        Account Creation and Strategy Link. The workflow launches those screens and consumes the
        result; it does not own them.
      </Callout>

      <Card styles={{ body: { padding: 0 } }}>
        <Table
          rowKey="id"
          dataSource={rows}
          pagination={false}
          onRow={(r) => ({ className: 'clickable', onClick: () => navigate(`/clients/${r.id}`) })}
          columns={[
            {
              title: 'Client code',
              dataIndex: 'clientCode',
              width: 118,
              render: (v) => <span className="mono">{v}</span>,
            },
            {
              title: 'Legal name',
              dataIndex: 'legalName',
              render: (v, r) => (
                <div>
                  <div style={{ fontWeight: 600 }}>{v}</div>
                  <span className="muted" style={{ fontSize: 12 }}>
                    {r.clientType} · {r.adviser}
                  </span>
                </div>
              ),
            },
            {
              title: 'Mandate',
              dataIndex: 'mandateSummary',
              ellipsis: true,
              responsive: ['lg'],
            },
            {
              title: 'Onboarding',
              width: 210,
              render: (_, r) => {
                const inst = onboarding.find((o) => o.clientId === r.id)
                if (!inst) return <span className="muted">—</span>
                const done = inst.stages.filter((s) => s.status === 'Complete').length
                return (
                  <div style={{ minWidth: 160 }}>
                    <Progress
                      percent={Math.round((done / inst.stages.length) * 100)}
                      size="small"
                      format={() => `${done}/${inst.stages.length}`}
                    />
                    <span className="mono muted" style={{ fontSize: 11.5 }}>
                      {inst.id} · {inst.stages[inst.currentStage]?.title}
                    </span>
                  </div>
                )
              },
            },
            {
              title: 'Status',
              dataIndex: 'status',
              width: 106,
              render: (v) => <StatusTag status={v} />,
            },
            {
              title: '',
              width: 96,
              render: (_, r) => {
                const inst = onboarding.find((o) => o.clientId === r.id)
                return inst && inst.status !== 'Completed' ? (
                  <Button
                    size="small"
                    type="link"
                    onClick={(e) => {
                      e.stopPropagation()
                      navigate(`/onboarding/${inst.id}`)
                    }}
                  >
                    Resume
                  </Button>
                ) : (
                  <Tag bordered={false} color="green">
                    Complete
                  </Tag>
                )
              },
            },
          ]}
        />
      </Card>

      <Modal
        open={open}
        title="Client creation — stage 1 of 9"
        okText="Start workflow"
        onOk={createClient}
        onCancel={() => setOpen(false)}
        width={640}
      >
        <div className="callout callout-workflow" style={{ marginBottom: 16 }}>
          <span className="ico">⛓</span>
          <div>
            This creates a workflow instance. You can save an incomplete draft and pick it up
            days later from any role.
          </div>
        </div>
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            legalName: 'Wijesinghe Trading (Pvt) Ltd',
            clientType: 'Corporate',
            vertical: 'Institutional',
            clientId: 'PV 224180',
            clientCode: 'WIJ0024',
            taxId: '774112390-1000',
            email: 'finance@wijesinghetrading.lk',
            phone: '+94 11 778 4412',
            address: 'No. 118, Galle Road, Colombo 04',
            adviser: 'R. Perera (PM)',
            riskProfile: 'Moderate',
            investmentObjective: 'Capital growth on retained earnings',
            liquidityNeeds: '20% callable within 14 days',
            mandateSummary: 'LKR 35M balanced mandate',
          }}
        >
          <Space size={12} style={{ display: 'flex' }} wrap>
            <Form.Item name="clientType" label="Client type" style={{ minWidth: 160 }}>
              <Select
                options={['Corporate', 'Individual', 'Joint'].map((v) => ({ value: v, label: v }))}
              />
            </Form.Item>
            <Form.Item name="vertical" label="Vertical" style={{ minWidth: 200 }}>
              <Select
                options={['Institutional', 'Multi-family office', 'Unit Trust'].map((v) => ({
                  value: v,
                  label: v,
                }))}
              />
            </Form.Item>
            <Form.Item
              name="clientCode"
              label="Client Code"
              rules={[{ required: true, message: 'Compliance assigns this' }]}
              style={{ minWidth: 160 }}
              tooltip="Manually assigned by Compliance — no standard format (CO-15)"
            >
              <Input />
            </Form.Item>
          </Space>

          <Form.Item name="legalName" label="Client name" rules={[{ required: true }]}>
            <Input />
          </Form.Item>

          <Space size={12} style={{ display: 'flex' }} wrap>
            <Form.Item
              name="clientId"
              label={
                clientTypeWatch === 'Corporate' ? 'Client ID — Company Registration No.' : 'Client ID — NIC / Passport'
              }
              rules={[{ required: true }]}
              style={{ minWidth: 280 }}
              tooltip="Company registration for corporates, NIC or passport for individuals (CO-16)"
            >
              <Input />
            </Form.Item>
            <Form.Item name="taxId" label="Tax ID / TIN" style={{ minWidth: 200 }}>
              <Input />
            </Form.Item>
          </Space>

          <Space size={12} style={{ display: 'flex' }} wrap>
            <Form.Item name="email" label="Email" style={{ minWidth: 250 }}>
              <Input />
            </Form.Item>
            <Form.Item name="phone" label="Phone" style={{ minWidth: 180 }}>
              <Input />
            </Form.Item>
          </Space>
          <Form.Item name="address" label="Registered address">
            <Input />
          </Form.Item>

          <Space size={12} style={{ display: 'flex' }} wrap>
            <Form.Item name="adviser" label="Adviser / coverage" style={{ minWidth: 200 }}>
              <Input />
            </Form.Item>
            <Form.Item name="riskProfile" label="Risk profile" style={{ minWidth: 170 }}>
              <Select
                options={['Conservative', 'Moderate', 'Growth', 'Aggressive'].map((v) => ({
                  value: v,
                  label: v,
                }))}
              />
            </Form.Item>
          </Space>

          <Space size={12} style={{ display: 'flex' }} wrap>
            <Form.Item name="investmentObjective" label="Investment objective" style={{ minWidth: 300 }}>
              <Input placeholder="What the client said they want the money to do" />
            </Form.Item>
            <Form.Item name="liquidityNeeds" label="Liquidity needs" style={{ minWidth: 240 }}>
              <Input placeholder="20% callable within 14 days" />
            </Form.Item>
          </Space>
          <Form.Item name="mandateSummary" label="Mandate summary">
            <Input />
          </Form.Item>
        </Form>
      </Modal>
    </>
  )
}
