import { Button, Card, Col, Descriptions, Empty, Progress, Row, Space, Table, Tabs, Tag } from 'antd'
import { ArrowLeftOutlined } from '@ant-design/icons'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAppSelector } from '../../store'
import { Callout, KindChip, PageHead, StatusTag, lkr } from '../../components/common'
import ClientInvestments from './ClientInvestments'
import ClientRegistration from './ClientRegistration'
import ClientAdmin from './ClientAdmin'
import ClientDocuments from './ClientDocuments'

export default function ClientProfile() {
  const { id } = useParams()
  const navigate = useNavigate()
  const client = useAppSelector((s) => s.clients.find((c) => c.id === id))
  const accounts = useAppSelector((s) => s.accounts.filter((a) => a.clientId === id))
  const portfolios = useAppSelector((s) => s.portfolios.filter((p) => p.clientId === id))
  const strategies = useAppSelector((s) => s.strategies)
  const instance = useAppSelector((s) => s.onboarding.find((o) => o.clientId === id))
  const approvals = useAppSelector((s) =>
    s.approvals.requests.filter((a) => a.entityId === id || a.correlationId === instance?.id),
  )
  const codes = useAppSelector((s) => s.users.advisorCodes.filter((c) => c.clientIds.includes(id!)))
  const users = useAppSelector((s) => s.users.users)

  if (!client) {
    return <Empty description="Client not found" />
  }

  const done = instance?.stages.filter((s) => s.status === 'Complete').length ?? 0
  const coverage = users.filter((u) => u.advisorCodes.some((c) => codes.some((k) => k.id === c)))

  return (
    <>
      <PageHead
        title={client.legalName}
        kind="workflow"
        tags={<StatusTag status={client.status} />}
        subtitle={
          <>
            <span className="mono">{client.clientCode}</span> · {client.clientType} ·{' '}
            {client.adviser}
          </>
        }
        extra={
          <Space>
            <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/clients')}>
              All clients
            </Button>
            {instance && instance.status !== 'Completed' && (
              <Button type="primary" onClick={() => navigate(`/onboarding/${instance.id}`)}>
                Resume onboarding
              </Button>
            )}
          </Space>
        }
      />

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <Card>
            <Tabs
              items={[
                {
                  key: 'profile',
                  label: 'Profile',
                  children: (
                    <Descriptions column={{ xs: 1, md: 2 }} size="small" bordered>
                      <Descriptions.Item label="Client code">
                        <span className="mono">{client.clientCode}</span>
                      </Descriptions.Item>
                      <Descriptions.Item label="Type">{client.clientType}</Descriptions.Item>
                      <Descriptions.Item label="Registration no.">
                        {client.registrationNo ?? '—'}
                      </Descriptions.Item>
                      <Descriptions.Item label="Tax ID">{client.taxId ?? '—'}</Descriptions.Item>
                      <Descriptions.Item label="Email">{client.email}</Descriptions.Item>
                      <Descriptions.Item label="Phone">{client.phone}</Descriptions.Item>
                      <Descriptions.Item label="Address" span={2}>
                        {client.address}
                      </Descriptions.Item>
                      <Descriptions.Item label="Risk profile">
                        {client.riskProfile}
                      </Descriptions.Item>
                      <Descriptions.Item label="Adviser">{client.adviser}</Descriptions.Item>
                      <Descriptions.Item label="Mandate" span={2}>
                        {client.mandateSummary}
                      </Descriptions.Item>
                      <Descriptions.Item label="Coverage (advisor codes)" span={2}>
                        {codes.length ? (
                          <Space size={6} wrap>
                            {codes.map((c) => (
                              <Tag key={c.id} bordered={false} className="mono">
                                {c.code}
                              </Tag>
                            ))}
                            <span className="muted" style={{ fontSize: 12.5 }}>
                              seen by {coverage.map((u) => u.username).join(', ') || '—'}
                            </span>
                          </Space>
                        ) : (
                          <span className="muted">Not assigned to an advisor code</span>
                        )}
                      </Descriptions.Item>
                    </Descriptions>
                  ),
                },
                {
                  key: 'investments',
                  label: 'Investments',
                  children: <ClientInvestments clientId={client.id} />,
                },
                {
                  key: 'registration',
                  label: 'Registration',
                  children: <ClientRegistration client={client} />,
                },
                {
                  key: 'documents',
                  label: `Documents (${client.documents.filter((d) => d.status === 'Received').length}/${client.documents.length})`,
                  children: <ClientDocuments client={client} />,
                },
                {
                  key: 'admin',
                  label: 'Fees, tax & parties',
                  children: <ClientAdmin client={client} />,
                },
                {
                  key: 'accounts',
                  label: `Accounts (${accounts.length})`,
                  children: (
                    <Table
                      rowKey="id"
                      size="small"
                      pagination={false}
                      dataSource={accounts}
                      columns={[
                        { title: 'Kind', dataIndex: 'kind', width: 110 },
                        { title: 'Bank / venue', dataIndex: 'bank' },
                        {
                          title: 'Account no.',
                          dataIndex: 'accountNo',
                          render: (v) => <span className="mono">{v}</span>,
                        },
                        { title: 'CCY', dataIndex: 'currency', width: 70 },
                        {
                          title: 'Default',
                          dataIndex: 'isDefault',
                          width: 90,
                          render: (v) => (v ? <Tag color="green">default</Tag> : null),
                        },
                        {
                          title: 'Status',
                          dataIndex: 'status',
                          width: 130,
                          render: (v) => <StatusTag status={v} />,
                        },
                      ]}
                    />
                  ),
                },
                {
                  key: 'portfolios',
                  label: `Portfolios (${portfolios.length})`,
                  children: (
                    <Table
                      rowKey="id"
                      size="small"
                      pagination={false}
                      dataSource={portfolios}
                      columns={[
                        {
                          title: 'Code',
                          dataIndex: 'code',
                          width: 130,
                          render: (v) => <span className="mono">{v}</span>,
                        },
                        { title: 'Portfolio', dataIndex: 'name' },
                        {
                          title: 'Strategy',
                          dataIndex: 'strategyId',
                          render: (v) => strategies.find((s) => s.id === v)?.name ?? '—',
                        },
                        {
                          title: 'Market value',
                          dataIndex: 'marketValue',
                          width: 160,
                          align: 'right',
                          render: (v) => lkr(v),
                        },
                        {
                          title: 'Status',
                          dataIndex: 'status',
                          width: 110,
                          render: (v) => <StatusTag status={v} />,
                        },
                      ]}
                    />
                  ),
                },
              ]}
            />
          </Card>
        </Col>

        <Col xs={24} lg={8}>
          {instance && (
            <Card
              title={
                <Space>
                  Onboarding <KindChip kind="workflow" />
                </Space>
              }
              style={{ marginBottom: 16 }}
              extra={<Link to={`/onboarding/${instance.id}`}>Open</Link>}
            >
              <Progress
                percent={Math.round((done / instance.stages.length) * 100)}
                format={() => `${done}/${instance.stages.length}`}
              />
              <div className="muted" style={{ fontSize: 12.5, marginTop: 6 }}>
                <span className="mono">{instance.id}</span> · current stage:{' '}
                {instance.stages[instance.currentStage]?.title} (
                {instance.stages[instance.currentStage]?.role})
              </div>
            </Card>
          )}


          <Card title="Approvals raised for this client" styles={{ body: { padding: approvals.length ? 0 : 24 } }}>
            {approvals.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nothing raised yet" />
            ) : (
              <Table
                rowKey="id"
                size="small"
                pagination={false}
                dataSource={approvals}
                columns={[
                  {
                    title: 'Ref',
                    dataIndex: 'id',
                    width: 96,
                    render: (v) => <span className="mono">{v}</span>,
                  },
                  { title: 'Action', dataIndex: 'action', width: 90 },
                  {
                    title: 'Status',
                    dataIndex: 'status',
                    render: (v) => <StatusTag status={v} />,
                  },
                ]}
              />
            )}
          </Card>

          <Callout kind="workflow" icon="⛓">
            This page is a read model. Everything on it was written by a workflow stage or a
            screen — the profile itself never edits anything directly.
          </Callout>
        </Col>
      </Row>
    </>
  )
}
