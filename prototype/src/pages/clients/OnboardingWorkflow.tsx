import { useState } from 'react'
import {
  Alert,
  App,
  Button,
  Card,
  Checkbox,
  Col,
  Descriptions,
  Empty,
  Form,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Timeline,
} from 'antd'
import { CheckOutlined, SaveOutlined } from '@ant-design/icons'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAppDispatch, useAppSelector } from '../../store'
import {
  clientPatched,
  documentPatched,
  historyAdded,
  instanceStatusChanged,
  stageSelected,
  stageUpdated,
} from '../../store/entitiesSlice'
import { ProcessNavigator } from '../../components/ProcessNavigator'
import { Callout, KindChip, PageHead, StatusTag } from '../../components/common'

const KYC_CHECKS = [
  'Beneficial ownership confirmed',
  'Source of funds documented',
  'PEP / sanctions screening clear',
  'Risk profile questionnaire signed',
  'FATCA / CRS declaration held',
]

export default function OnboardingWorkflow() {
  const { id } = useParams()
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const { role, user } = useAppSelector((s) => s.session)
  const instance = useAppSelector((s) => s.onboarding.find((o) => o.id === id))
  const client = useAppSelector((s) => s.clients.find((c) => c.id === instance?.clientId))
  const accounts = useAppSelector((s) => s.accounts.filter((a) => a.clientId === instance?.clientId))
  const portfolios = useAppSelector((s) =>
    s.portfolios.filter((p) => p.clientId === instance?.clientId),
  )
  const strategies = useAppSelector((s) => s.strategies)
  const fees = useAppSelector((s) => s.clientAdmin.fees)
  const valuations = useAppSelector((s) => s.clientAdmin.valuations)
  const whtRates = useAppSelector((s) => s.clientAdmin.wht)
  const [checks, setChecks] = useState<string[]>(KYC_CHECKS.slice(0, 3))
  const [form] = Form.useForm()

  if (!instance || !client) return <Empty description="Workflow instance not found" />

  const idx = instance.currentStage
  const stage = instance.stages[idx]
  const mine = stage.role === role
  const missingDocs = client.documents.filter((d) => d.status !== 'Received')

  function note(text: string) {
    dispatch(historyAdded({ id: instance!.id, by: user, text }))
  }

  function saveDraft(completion = Math.min(90, (stage.completion || 0) + 25)) {
    dispatch(
      stageUpdated({ id: instance!.id, index: idx, status: 'In Progress', completion }),
    )
    note(`${stage.title} — draft saved at ${completion}%`)
    message.success('Draft saved. The instance can be picked up later, by anyone in that role.')
  }

  function completeStage(text?: string) {
    dispatch(stageUpdated({ id: instance!.id, index: idx, status: 'Complete', completion: 100 }))
    note(text ?? `${stage.title} completed`)
    const next = instance!.stages[idx + 1]
    if (next) {
      message.success(`${stage.title} complete — moved to ${next.title}`)
      return
    }
    /**
     * §7.2 — WHT is the last step of the mandatory sequence. There is no
     * terminal CEO approval: each object was already routed to its own approver
     * by the approval engine (§4.2) as it was created, so finishing the last
     * step is what finishes onboarding.
     */
    dispatch(instanceStatusChanged({ id: instance!.id, status: 'Completed' }))
    dispatch(clientPatched({ id: client!.id, patch: { onboardingStatus: 'Completed' } }))
    note('Mandatory sequence complete — client onboarded')
    message.success('Client onboarded — the §7.2 sequence is complete')
  }


  const panel = () => {
    switch (stage.key) {
      case 'intake':
        return (
          <Descriptions column={{ xs: 1, md: 2 }} size="small" bordered>
            <Descriptions.Item label="Legal name">{client.legalName}</Descriptions.Item>
            <Descriptions.Item label="Type">{client.clientType}</Descriptions.Item>
            <Descriptions.Item label="Registration">{client.registrationNo ?? '—'}</Descriptions.Item>
            <Descriptions.Item label="Tax ID">{client.taxId ?? '—'}</Descriptions.Item>
            <Descriptions.Item label="Email">{client.email}</Descriptions.Item>
            <Descriptions.Item label="Phone">{client.phone}</Descriptions.Item>
            <Descriptions.Item label="Mandate" span={2}>
              {client.mandateSummary}
            </Descriptions.Item>
          </Descriptions>
        )

      case 'kyc':
        return (
          <>
            <Checkbox.Group
              value={checks}
              onChange={(v) => setChecks(v as string[])}
              style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
              options={KYC_CHECKS}
            />
            <div className="muted" style={{ marginTop: 12, fontSize: 12.5 }}>
              {checks.length}/{KYC_CHECKS.length} checks recorded. Partial work is kept — this is
              exactly the "close the browser, come back tomorrow" case a screen cannot handle.
            </div>
          </>
        )

      case 'documents':
        return (
          <Table
            rowKey="id"
            size="small"
            pagination={false}
            dataSource={client.documents}
            columns={[
              { title: 'Document', dataIndex: 'name' },
              { title: 'Category', dataIndex: 'category', width: 120 },
              {
                title: 'Status',
                dataIndex: 'status',
                width: 110,
                render: (v) => <StatusTag status={v} />,
              },
              {
                title: '',
                width: 140,
                render: (_, d) =>
                  d.status === 'Received' ? (
                    <span className="muted">held</span>
                  ) : (
                    <Button
                      size="small"
                      onClick={() => {
                        dispatch(
                          documentPatched({
                            clientId: client.id,
                            docId: d.id,
                            patch: {
                              status: 'Received',
                              validFrom: new Date().toISOString().slice(0, 10),
                              uploadedBy: user,
                            },
                          }),
                        )
                        note(`${d.name} uploaded`)
                      }}
                    >
                      Upload
                    </Button>
                  ),
              },
            ]}
          />
        )

      case 'compliance':
        return (
          <>
            {missingDocs.length > 0 ? (
              <Alert
                type="error"
                showIcon
                style={{ marginBottom: 14 }}
                message={`${missingDocs.length} document(s) outstanding`}
                description={missingDocs.map((d) => `${d.name} — ${d.status}`).join(' · ')}
              />
            ) : (
              <Alert
                type="success"
                showIcon
                style={{ marginBottom: 14 }}
                message="Document set complete"
                description="Nothing outstanding. Screening and mandate consistency can be signed off."
              />
            )}
            <Space wrap>
              <Button
                danger
                disabled={!mine}
                onClick={() => {
                  dispatch(
                    stageUpdated({
                      id: instance.id,
                      index: idx,
                      status: 'Rejected',
                      completion: 40,
                      note: 'Returned to Front Office',
                    }),
                  )
                  dispatch(stageSelected({ id: instance.id, index: 2 }))
                  note('Compliance returned the file — documents incomplete')
                  message.warning('Returned to stage 3. Nothing was lost.')
                }}
              >
                Return to Front Office
              </Button>
              <Button
                type="primary"
                disabled={!mine || missingDocs.length > 0}
                icon={<CheckOutlined />}
                onClick={() => completeStage('Compliance Review cleared')}
              >
                Clear compliance
              </Button>
            </Space>
          </>
        )

      case 'registration':
        return (
          <>
            <Callout kind="screen" icon="🪪">
              The full client record — identity, contact, tax, source of wealth, directors or joint
              holders — is captured on the Registration tab of the client profile. Maker-checker
              applies: whoever types it cannot release it.
            </Callout>
            <Descriptions column={{ xs: 1, md: 2 }} size="small" bordered>
              <Descriptions.Item label="Client ID">
                <span className="mono">{client.clientId}</span> ({client.clientIdType})
              </Descriptions.Item>
              <Descriptions.Item label="Client status">{client.clientStatus}</Descriptions.Item>
              <Descriptions.Item label="Directors / holders">
                {client.directors.length + client.jointHolders.length || '—'}
              </Descriptions.Item>
              <Descriptions.Item label="Nominees">{client.nominees.length}</Descriptions.Item>
            </Descriptions>
            <Button style={{ marginTop: 12 }} onClick={() => navigate(`/clients/${client.id}`)}>
              Open client registration
            </Button>
          </>
        )

      case 'valuation':
        return (
          <>
            <Callout kind="screen" icon="⚖">
              One valuation method governs every security in a portfolio. Set it before fees, because
              the fee accrual values the portfolio using it.
            </Callout>
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={valuations.filter((v) => portfolios.some((p) => p.id === v.portfolioId))}
              locale={{ emptyText: 'No valuation method set yet' }}
              columns={[
                {
                  title: 'Portfolio',
                  dataIndex: 'portfolioId',
                  render: (v) => (
                    <span className="mono">{portfolios.find((p) => p.id === v)?.code ?? v}</span>
                  ),
                },
                { title: 'Method', dataIndex: 'method' },
                { title: 'From', dataIndex: 'fromDate', width: 120 },
              ]}
            />
            <Button style={{ marginTop: 12 }} onClick={() => navigate(`/clients/${client.id}`)}>
              Open security valuation
            </Button>
          </>
        )

      case 'wht':
        return (
          <>
            <Callout kind="screen" icon="🧾">
              Withholding tax is set once per client, not per portfolio, and every change keeps the
              previous rate with its own effective dates.
            </Callout>
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={whtRates.filter((w) => w.clientId === client.id && !w.supersededBy)}
              locale={{ emptyText: 'No WHT rate recorded for this client' }}
              columns={[
                { title: 'Tax type', dataIndex: 'taxType' },
                {
                  title: 'Rate',
                  width: 100,
                  align: 'right',
                  render: (_, w) => (w.exempt ? 'exempt' : `${w.ratePct}%`),
                },
                { title: 'From', dataIndex: 'fromDate', width: 120 },
              ]}
            />
            <Button style={{ marginTop: 12 }} onClick={() => navigate(`/clients/${client.id}`)}>
              Open withholding tax
            </Button>
          </>
        )

      case 'accounts':
        return (
          <>
            <Callout kind="screen" icon="🖥">
              This stage is handled on the Custodian Account screen. The workflow does not own that
              form — it launches it and consumes the result.
            </Callout>
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={accounts}
              locale={{ emptyText: 'No accounts yet — open the screen below' }}
              columns={[
                { title: 'Kind', dataIndex: 'kind', width: 110 },
                { title: 'Bank / venue', dataIndex: 'bank' },
                {
                  title: 'Account no.',
                  dataIndex: 'accountNo',
                  render: (v) => <span className="mono">{v}</span>,
                },
                {
                  title: 'Status',
                  dataIndex: 'status',
                  width: 130,
                  render: (v) => <StatusTag status={v} />,
                },
              ]}
            />
            <Button style={{ marginTop: 12 }} onClick={() => navigate('/accounts')}>
              Open Custodian Account screen
            </Button>
          </>
        )

      case 'strategy':
        return (
          <>
            <Callout kind="screen" icon="🖥">
              Strategies live on their own screen and are reused across clients. The stage only
              records which one was linked.
            </Callout>
            <Form form={form} layout="vertical">
              <Form.Item label="Strategy" name="strategyId">
                <Select
                  style={{ maxWidth: 380 }}
                  placeholder="Pick an approved strategy"
                  options={strategies.map((s) => ({
                    value: s.id,
                    label: `${s.name} (${s.code})${s.status === 'Active' ? '' : ' — not approved'}`,
                    disabled: s.status !== 'Active',
                  }))}
                />
              </Form.Item>
            </Form>
            <Button onClick={() => navigate('/strategies')}>Open Strategy screen</Button>
          </>
        )

      case 'portfolio':
        return (
          <>
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={portfolios}
              locale={{ emptyText: 'No portfolio yet' }}
              columns={[
                {
                  title: 'Code',
                  dataIndex: 'code',
                  width: 130,
                  render: (v) => <span className="mono">{v}</span>,
                },
                { title: 'Portfolio', dataIndex: 'name' },
                {
                  title: 'Status',
                  dataIndex: 'status',
                  width: 120,
                  render: (v) => <StatusTag status={v} />,
                },
              ]}
            />
            <Button style={{ marginTop: 12 }} onClick={() => navigate('/portfolios')}>
              Open Portfolio Setup
            </Button>
          </>
        )

      case 'fees':
        return (
          <>
            <Callout kind="screen" icon="💰">
              Fees are tiered per instrument type and asset class, with VAT and SSCL. The From Date
              defaults to the portfolio start date.
            </Callout>
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              style={{ marginBottom: 12 }}
              dataSource={fees.filter((f) => f.clientId === client.id)}
              locale={{ emptyText: 'No fee schedule yet' }}
              columns={[
                {
                  title: 'Portfolio',
                  dataIndex: 'portfolioId',
                  render: (v) => (
                    <span className="mono">{portfolios.find((p) => p.id === v)?.code ?? v}</span>
                  ),
                },
                { title: 'From', dataIndex: 'fromDate', width: 120 },
                { title: 'Tiers', render: (_, f) => f.tiers.length, width: 70 },
                { title: 'VAT', dataIndex: 'vatPct', width: 70, render: (v) => `${v}%` },
                { title: 'SSCL', dataIndex: 'ssclPct', width: 70, render: (v) => `${v}%` },
                { title: 'Status', dataIndex: 'status', width: 130, render: (v) => <StatusTag status={v} /> },
              ]}
            />
            <Button onClick={() => navigate(`/clients/${client.id}`)}>Open fee schedules</Button>
          </>
        )

      default:
        return null
    }
  }

  const selfDriven = ['compliance'].includes(stage.key)

  return (
    <>
      <PageHead
        title={`Onboarding — ${instance.clientName}`}
        kind="workflow"
        tags={<StatusTag status={instance.status} />}
        subtitle={
          <>
            <span className="mono">{instance.id}</span> · started {instance.startedAt} · stage{' '}
            {idx + 1} of {instance.stages.length}
          </>
        }
        extra={
          <Space>
            <Button onClick={() => navigate(`/clients/${client.id}`)}>Client profile</Button>
            <Link to="/approvals">
              <Button>Approval queue</Button>
            </Link>
          </Space>
        }
      />

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={8}>
          <Card>
            <ProcessNavigator
              stages={instance.stages}
              current={idx}
              onSelect={(i) => dispatch(stageSelected({ id: instance.id, index: i }))}
            />
          </Card>

          <Card title="History" size="small" style={{ marginTop: 16 }}>
            <Timeline
              items={[...instance.history].reverse().map((h) => ({
                children: (
                  <div>
                    <div style={{ fontSize: 13 }}>{h.text}</div>
                    <span className="muted" style={{ fontSize: 11.5 }}>
                      {h.at} · {h.by}
                    </span>
                  </div>
                ),
              }))}
            />
          </Card>
        </Col>

        <Col xs={24} lg={16}>
          <Card
            title={
              <Space wrap>
                {`Stage ${idx + 1} — ${stage.title}`}
                <KindChip kind={stage.kind} />
                <Tag bordered={false}>{stage.role}</Tag>
                <StatusTag status={stage.status} />
              </Space>
            }
          >
            {!mine && (
              <Alert
                type="warning"
                showIcon
                style={{ marginBottom: 16 }}
                message={`This stage belongs to ${stage.role} — you are acting as ${role}`}
                description="Switch role in the header to act on it. The instance keeps its state either way; that is what makes this a workflow rather than a screen."
              />
            )}

            {panel()}

            {!selfDriven && (
              <Space style={{ marginTop: 18 }} wrap>
                <Button icon={<SaveOutlined />} disabled={!mine} onClick={() => saveDraft()}>
                  Save draft
                </Button>
                <Button
                  type="primary"
                  icon={<CheckOutlined />}
                  disabled={!mine || (stage.key === 'documents' && missingDocs.length > 0)}
                  onClick={() => {
                    if (stage.key === 'intake' && client.clientCode === '(pending)') {
                      dispatch(
                        clientPatched({ id: client.id, patch: { onboardingStatus: 'In Progress' } }),
                      )
                    }
                    completeStage()
                  }}
                >
                  Complete stage
                </Button>
              </Space>
            )}
          </Card>
        </Col>
      </Row>
    </>
  )
}
