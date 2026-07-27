import { useMemo, useState } from 'react'
import {
  Alert,
  App,
  Badge,
  Button,
  Card,
  Col,
  Descriptions,
  Divider,
  Empty,
  Input,
  Modal,
  Row,
  Space,
  Steps,
  Switch,
  Table,
  Tabs,
  Tag,
  Timeline,
  Typography,
} from 'antd'
import { CheckOutlined, CloseOutlined, MessageOutlined } from '@ant-design/icons'
import type { ApprovalRequest } from '../../domain/types'
import { useAppDispatch, useAppSelector } from '../../store'
import {
  canDecide as makerIsNotChecker,
  commentAdded,
  decideApproval,
  ruleToggled,
} from '../../store/approvalsSlice'
import { Callout, KindChip, PageHead, StatusTag, lkr } from '../../components/common'

const stamp = () => new Date().toISOString().slice(0, 16).replace('T', ' ')

export default function ApprovalQueue() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const { role, user } = useAppSelector((s) => s.session)
  const { requests, rules } = useAppSelector((s) => s.approvals)

  const [selectedId, setSelectedId] = useState<string | undefined>()
  const [tab, setTab] = useState('mine')
  const [decision, setDecision] = useState<'Approved' | 'Rejected' | undefined>()
  const [comment, setComment] = useState('')

  const mine = requests.filter(
    (r) => r.status === 'Pending' && r.decisions[r.currentLevel]?.approverRole === role,
  )
  const raisedByMe = requests.filter((r) => r.requestedBy === user)
  const decided = requests.filter((r) => r.status !== 'Pending')

  const rows: ApprovalRequest[] =
    tab === 'mine' ? mine : tab === 'raised' ? raisedByMe : tab === 'decided' ? decided : requests

  const selected = useMemo(
    () => requests.find((r) => r.id === selectedId) ?? rows[0],
    [requests, rows, selectedId],
  )

  const routedToMe =
    selected?.status === 'Pending' &&
    selected.decisions[selected.currentLevel]?.approverRole === role
  /** CO-09: even when the queue routes to your role, you cannot check your own work. */
  const ownWork = !!selected && !makerIsNotChecker(selected, user)
  const canDecide = routedToMe && !ownWork

  function submitDecision() {
    if (!selected || !decision) return
    // CO-09 — segregation of duties.
    if (!makerIsNotChecker(selected, user)) {
      message.error(
        `${selected.requestedBy} raised this request — the maker cannot also be the checker. Switch to another user.`,
      )
      return
    }
    if (decision === 'Rejected' && !comment.trim()) {
      message.warning('A rejection needs a comment — it becomes permanent on the request.')
      return
    }
    dispatch(decideApproval(selected.id, decision, user, comment.trim() || undefined))
    message.success(
      decision === 'Approved'
        ? `${selected.id} approved — staged payload applied to ${selected.entity}`
        : `${selected.id} returned to ${selected.requestedBy}`,
    )
    setDecision(undefined)
    setComment('')
  }

  return (
    <>
      <PageHead
        title="Approval Queue"
        kind="screen"
        subtitle="The only screen the approval engine owns. There is no “New Approval” button — every row was raised by another screen or workflow stage."
        extra={
          <Tag color="purple" style={{ padding: '4px 10px' }}>
            Acting as {role} · {mine.length} awaiting you
          </Tag>
        }
      />

      <Callout kind="approval" icon="⚖">
        Change the role in the header to see routing in action: APR-8817 sits with{' '}
        <strong>Compliance</strong>, APR-9114 with <strong>Operations</strong>, APR-9002 with{' '}
        <strong>CEO / Director</strong>. Approving applies the staged payload to the live record;
        rejecting sends the work back to the originating screen or stage.
      </Callout>

      <Row gutter={[16, 16]}>
        <Col xs={24} xl={15}>
          <Card
            styles={{ body: { padding: 0 } }}
            title={
              <Tabs
                activeKey={tab}
                onChange={setTab}
                size="small"
                style={{ marginBottom: -16 }}
                items={[
                  { key: 'mine', label: <Badge count={mine.length} size="small" offset={[8, -2]} color="#CE970A">Pending me</Badge> },
                  { key: 'raised', label: `My requests (${raisedByMe.length})` },
                  { key: 'all', label: `All (${requests.length})` },
                  { key: 'decided', label: `Decided (${decided.length})` },
                ]}
              />
            }
          >
            <Table
              rowKey="id"
              size="small"
              dataSource={rows}
              pagination={false}
              rowClassName={(r) => (r.id === selected?.id ? 'hl-row clickable' : 'clickable')}
              onRow={(r) => ({ onClick: () => setSelectedId(r.id) })}
              locale={{
                emptyText: (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="Nothing here for this role"
                  />
                ),
              }}
              columns={[
                {
                  title: 'Ref',
                  dataIndex: 'id',
                  width: 92,
                  render: (v) => <span className="mono">{v}</span>,
                },
                { title: 'Entity', dataIndex: 'entityLabel', ellipsis: true },
                { title: 'Action', dataIndex: 'action', width: 84 },
                { title: 'Raised by', dataIndex: 'requestedBy', width: 118 },
                {
                  title: 'Source',
                  dataIndex: 'source',
                  width: 216,
                  render: (v, r) => (
                    <Space size={6}>
                      <KindChip kind={r.sourceKind} />
                      <span style={{ fontSize: 12 }}>{v}</span>
                    </Space>
                  ),
                },
                {
                  title: 'Status',
                  dataIndex: 'status',
                  width: 150,
                  render: (v, r) =>
                    v === 'Pending' ? (
                      <Tag color="purple">
                        {r.decisions.length > 1
                          ? `Level ${r.currentLevel + 1} of ${r.decisions.length} · ${r.decisions[r.currentLevel]?.approverRole}`
                          : `Awaiting ${r.decisions[r.currentLevel]?.approverRole}`}
                      </Tag>
                    ) : (
                      <StatusTag status={v} />
                    ),
                },
              ]}
            />
          </Card>

          <Card title="Approval rules (held as data, not code)" size="small" style={{ marginTop: 16 }}>
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={rules}
              columns={[
                { title: 'Entity', dataIndex: 'entity', width: 140 },
                { title: 'Action', dataIndex: 'action', width: 84 },
                { title: 'Rule', dataIndex: 'description', ellipsis: true },
                {
                  title: 'Threshold',
                  dataIndex: 'thresholdLkr',
                  width: 128,
                  render: (v?: number) => (v ? lkr(v) : <span className="muted">—</span>),
                },
                {
                  title: 'Checker',
                  dataIndex: 'approverRoles',
                  width: 190,
                  render: (v: string[]) => v.map((r) => <Tag key={r}>{r}</Tag>),
                },
                {
                  title: 'Active',
                  dataIndex: 'active',
                  width: 74,
                  render: (v: boolean, r) => (
                    <Switch size="small" checked={v} onChange={() => dispatch(ruleToggled(r.id))} />
                  ),
                },
              ]}
            />
            <div className="muted" style={{ fontSize: 12, marginTop: 10 }}>
              Turn a rule off and the next matching change auto-approves instead — still audited.
              Compliance can change routing without a release.
            </div>
          </Card>
        </Col>

        <Col xs={24} xl={9}>
          {!selected ? (
            <Card>
              <Empty description="Select a request" />
            </Card>
          ) : (
            <Card
              title={
                <Space>
                  <span className="mono">{selected.id}</span>
                  <StatusTag status={selected.status} />
                </Space>
              }
              extra={<KindChip kind={selected.sourceKind} />}
            >
              <Descriptions size="small" column={1} bordered>
                <Descriptions.Item label="Entity">{selected.entityLabel}</Descriptions.Item>
                <Descriptions.Item label="Action">{selected.action}</Descriptions.Item>
                <Descriptions.Item label="Raised by">
                  {selected.requestedBy} · {selected.requestedByRole}
                </Descriptions.Item>
                <Descriptions.Item label="Source">{selected.source}</Descriptions.Item>
                <Descriptions.Item label="Raised at">{selected.createdAt}</Descriptions.Item>
                {selected.correlationId && (
                  <Descriptions.Item label="Correlation">
                    <span className="mono">{selected.correlationId}</span>
                  </Descriptions.Item>
                )}
              </Descriptions>

              {selected.decisions.length > 1 && (
                <>
                  <div className="section-title" style={{ marginTop: 16 }}>
                    Approval levels
                  </div>
                  <Steps
                    size="small"
                    direction="vertical"
                    current={selected.currentLevel}
                    items={selected.decisions.map((d) => ({
                      title: d.approverRole,
                      description: d.decision
                        ? `${d.decision} by ${d.decidedBy} · ${d.decidedAt}`
                        : 'Waiting',
                      status:
                        d.decision === 'Approved'
                          ? 'finish'
                          : d.decision === 'Rejected'
                            ? 'error'
                            : undefined,
                    }))}
                  />
                </>
              )}

              <div className="section-title" style={{ marginTop: 16 }}>
                Before / after
              </div>
              <Row gutter={10}>
                <Col span={12}>
                  <div className="muted" style={{ fontSize: 11.5, marginBottom: 4 }}>
                    BEFORE
                  </div>
                  <div className="diff-box">
                    {selected.before
                      ? JSON.stringify(selected.before, null, 1)
                      : '— (new record)'}
                  </div>
                </Col>
                <Col span={12}>
                  <div className="muted" style={{ fontSize: 11.5, marginBottom: 4 }}>
                    AFTER (staged payload)
                  </div>
                  <div className="diff-box">{JSON.stringify(selected.payload, null, 1)}</div>
                </Col>
              </Row>

              <div className="section-title" style={{ marginTop: 16 }}>
                Comments & decisions
              </div>
              {selected.comments.length === 0 && selected.decisions.every((d) => !d.decision) ? (
                <span className="muted" style={{ fontSize: 12.5 }}>
                  No comments yet.
                </span>
              ) : (
                <Timeline
                  items={[
                    ...selected.comments.map((c) => ({
                      color: 'gray',
                      children: (
                        <>
                          <Typography.Text strong>{c.by}</Typography.Text>{' '}
                          <span className="muted" style={{ fontSize: 11.5 }}>
                            {c.at}
                          </span>
                          <div style={{ fontSize: 13 }}>{c.text}</div>
                        </>
                      ),
                    })),
                    ...selected.decisions
                      .filter((d) => d.decision)
                      .map((d) => ({
                        color: d.decision === 'Approved' ? 'green' : 'red',
                        children: (
                          <>
                            <Typography.Text strong>{d.decidedBy}</Typography.Text>{' '}
                            <Tag color={d.decision === 'Approved' ? 'green' : 'red'}>
                              {d.decision}
                            </Tag>
                            <div className="muted" style={{ fontSize: 11.5 }}>
                              {d.approverRole} · {d.decidedAt}
                            </div>
                            {d.comment && <div style={{ fontSize: 13 }}>{d.comment}</div>}
                          </>
                        ),
                      })),
                  ]}
                />
              )}

              <Divider style={{ margin: '14px 0' }} />

              {ownWork && routedToMe && (
                <Alert
                  type="warning"
                  showIcon
                  style={{ marginBottom: 12 }}
                  message="You raised this request"
                  description="The maker may never be the checker. Switch to another user in the header to release it."
                />
              )}

              {canDecide ? (
                <Space wrap>
                  <Button
                    type="primary"
                    icon={<CheckOutlined />}
                    onClick={() => setDecision('Approved')}
                  >
                    Approve
                  </Button>
                  <Button danger icon={<CloseOutlined />} onClick={() => setDecision('Rejected')}>
                    Request changes
                  </Button>
                  <Button
                    icon={<MessageOutlined />}
                    onClick={() => {
                      const text = window.prompt('Comment')
                      if (text)
                        dispatch(
                          commentAdded({ id: selected.id, by: user, text, at: stamp() }),
                        )
                    }}
                  >
                    Comment
                  </Button>
                </Space>
              ) : (
                <div className="callout callout-approval">
                  <span className="ico">🔒</span>
                  <div>
                    {selected.status === 'Pending' ? (
                      <>
                        Routed to <strong>{selected.decisions[selected.currentLevel]?.approverRole}</strong>.
                        Switch role in the header to decide it — a maker cannot check their own work.
                      </>
                    ) : (
                      <>This request is closed. Its decision trail is permanent.</>
                    )}
                  </div>
                </div>
              )}
            </Card>
          )}
        </Col>
      </Row>

      <Modal
        open={!!decision}
        title={decision === 'Approved' ? 'Approve request' : 'Request changes'}
        okText={decision === 'Approved' ? 'Approve' : 'Send back'}
        okButtonProps={{ danger: decision === 'Rejected' }}
        onOk={submitDecision}
        onCancel={() => {
          setDecision(undefined)
          setComment('')
        }}
      >
        <p style={{ marginTop: 0 }}>
          {decision === 'Approved' ? (
            <>
              The staged payload will be applied to <strong>{selected?.entityLabel}</strong> and
              an audit row written.
            </>
          ) : (
            <>
              The request returns to <strong>{selected?.requestedBy}</strong> as{' '}
              <em>Changes Requested</em>. The originating screen or workflow stage reopens.
            </>
          )}
        </p>
        <Input.TextArea
          rows={3}
          placeholder={
            decision === 'Rejected' ? 'Reason (required)' : 'Comment (optional)'
          }
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
      </Modal>
    </>
  )
}
