import { useState } from 'react'
import {
  Alert,
  App,
  Button,
  Card,
  Col,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Timeline,
} from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import type { ComplianceRuleKind, PreTradeRule } from '../../domain/types'
import { useAppDispatch, useAppSelector } from '../../store'
import { ruleAdded, ruleAmended } from '../../store/equitySlice'
import { Callout, PageHead, Tile } from '../../components/common'

const KINDS: ComplianceRuleKind[] = [
  'Name exclusion',
  'Sector exclusion',
  'Maximum ownership %',
  'Maximum portfolio weight %',
  'Minimum credit rating',
]

const RATINGS = ['AAA(lka)', 'AA+(lka)', 'AA(lka)', 'AA-(lka)', 'A+(lka)', 'A(lka)', 'A-(lka)', 'BBB+(lka)', 'BBB(lka)']

/**
 * EFO-15 / EFO-29 — the pre-trade compliance rulebook, deliberately kept **off**
 * the dealing screens. A Portfolio Manager placing an order cannot weaken a rule
 * from here in the same sitting, and every amendment is versioned so the rule in
 * force on any past date can be reconstructed.
 *
 * Editing is restricted to Compliance: the dealing desk can read the rules but
 * not change them (EFO-14).
 */
export default function PreTradeCompliance() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const { role, user } = useAppSelector((s) => s.session)
  const rules = useAppSelector((s) => s.equityFo.rules)
  const clients = useAppSelector((s) => s.clients)
  const marketData = useAppSelector((s) => s.master.marketData)

  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<ComplianceRuleKind>('Name exclusion')
  const [form] = Form.useForm()
  const [historyFor, setHistoryFor] = useState<PreTradeRule | undefined>()

  /** EFO-14: only Compliance maintains the rulebook. */
  const canEdit = role === 'Compliance' || role === 'Admin'
  const sectors = [...new Set(marketData.map((m) => m.sector))]

  function add() {
    form.validateFields().then((v) => {
      const rule: PreTradeRule = {
        id: `PTR-${Math.floor(Math.random() * 900 + 100)}`,
        kind,
        clientId: v.clientId,
        instrument: v.instrument,
        sector: v.sector,
        limitPct: v.limitPct,
        minRating: v.minRating,
        enforced: v.enforced ?? true,
        note: v.note ?? '',
        active: true,
        createdBy: user,
        createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        history: [
          {
            at: new Date().toISOString().slice(0, 16).replace('T', ' '),
            by: user,
            change: `Created — ${kind}${v.limitPct ? ` at ${v.limitPct}%` : ''}`,
          },
        ],
      }
      dispatch(ruleAdded(rule))
      setOpen(false)
      form.resetFields()
      message.success(`${rule.id} added to the rulebook`)
    })
  }

  function amendLimit(rule: PreTradeRule, limitPct: number) {
    dispatch(
      ruleAmended({
        id: rule.id,
        patch: { limitPct },
        by: user,
        change: `Limit changed from ${rule.limitPct}% to ${limitPct}%`,
      }),
    )
    message.success(`${rule.id} amended — the previous limit stays in its history`)
  }

  const enforced = rules.filter((r) => r.active && r.enforced)
  const advisory = rules.filter((r) => r.active && !r.enforced)

  return (
    <>
      <PageHead
        title="Pre-Trade Compliance"
        kind="screen"
        subtitle="The rulebook the dealing screens are checked against. It lives here rather than on the order form so that placing a trade and relaxing a restriction can never be the same action."
        extra={
          canEdit ? (
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
              Add rule
            </Button>
          ) : (
            <Tag color="purple">Read-only for {role}</Tag>
          )
        }
      />

      <Callout kind="screen" icon="🛡">
        Enforced rules <strong>block</strong> a deal — a Portfolio Manager cannot override them
        from the order screen. Advisory rules only annotate, so a judgement call is visible
        without being silently ignored.
      </Callout>

      {!canEdit && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="Only Compliance maintains these rules"
          description="You can read the rulebook and its history. Switch to Compliance to amend it — that separation is the point of this screen."
        />
      )}

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} md={6}>
          <Tile label="Enforced rules" value={enforced.length} foot="Block the deal" accent="approval" />
        </Col>
        <Col xs={12} md={6}>
          <Tile label="Advisory rules" value={advisory.length} foot="Shown, never blocking" accent="backend" />
        </Col>
        <Col xs={12} md={6}>
          <Tile
            label="Client-specific"
            value={rules.filter((r) => r.clientId).length}
            foot="From a mandate instruction"
            accent="workflow"
          />
        </Col>
        <Col xs={12} md={6}>
          <Tile
            label="Amendments on record"
            value={rules.reduce((s, r) => s + r.history.length, 0)}
            foot="Full change history"
            accent="screen"
          />
        </Col>
      </Row>

      <Card title="Rulebook" styles={{ body: { padding: 0 } }}>
        <Table
          rowKey="id"
          size="small"
          pagination={false}
          dataSource={rules}
          columns={[
            { title: 'Ref', dataIndex: 'id', width: 100, render: (v) => <span className="mono">{v}</span> },
            {
              title: 'Rule',
              render: (_, r) => (
                <div>
                  <Space size={6}>
                    <strong style={{ fontSize: 13 }}>{r.kind}</strong>
                    {r.enforced ? (
                      <Tag color="red" bordered={false}>enforced</Tag>
                    ) : (
                      <Tag color="orange" bordered={false}>advisory</Tag>
                    )}
                  </Space>
                  <div className="muted" style={{ fontSize: 12 }}>{r.note}</div>
                </div>
              ),
            },
            {
              title: 'Applies to',
              width: 200,
              render: (_, r) => (
                <Space direction="vertical" size={2}>
                  <span style={{ fontSize: 12.5 }}>
                    {r.clientId
                      ? clients.find((c) => c.id === r.clientId)?.legalName ?? r.clientId
                      : 'Every client'}
                  </span>
                  {r.instrument && <span className="mono" style={{ fontSize: 12 }}>{r.instrument}</span>}
                  {r.sector && <Tag bordered={false} style={{ fontSize: 11 }}>{r.sector}</Tag>}
                </Space>
              ),
            },
            {
              title: 'Limit',
              width: 150,
              render: (_, r) =>
                r.limitPct !== undefined ? (
                  canEdit ? (
                    <InputNumber
                      size="small"
                      value={r.limitPct}
                      min={0}
                      max={100}
                      style={{ width: 90 }}
                      onChange={(v) => v != null && v !== r.limitPct && amendLimit(r, v)}
                    />
                  ) : (
                    <span className="mono">{r.limitPct}%</span>
                  )
                ) : r.minRating ? (
                  <span className="mono">{r.minRating}</span>
                ) : (
                  <span className="muted">—</span>
                ),
            },
            {
              title: 'Active',
              width: 90,
              render: (_, r) => (
                <Switch
                  size="small"
                  checked={r.active}
                  disabled={!canEdit}
                  onChange={(checked) =>
                    dispatch(
                      ruleAmended({
                        id: r.id,
                        patch: { active: checked },
                        by: user,
                        change: checked ? 'Reactivated' : 'Deactivated',
                      }),
                    )
                  }
                />
              ),
            },
            {
              title: '',
              width: 110,
              render: (_, r) => (
                <Button size="small" onClick={() => setHistoryFor(r)}>
                  History ({r.history.length})
                </Button>
              ),
            },
          ]}
        />
      </Card>

      <Modal
        open={!!historyFor}
        title={`Change history — ${historyFor?.id}`}
        footer={null}
        onCancel={() => setHistoryFor(undefined)}
      >
        <div className="muted" style={{ fontSize: 12.5, marginBottom: 14 }}>
          {historyFor?.note}
        </div>
        <Timeline
          items={[...(historyFor?.history ?? [])].reverse().map((h) => ({
            children: (
              <div>
                <div style={{ fontSize: 13 }}>{h.change}</div>
                <span className="muted" style={{ fontSize: 11.5 }}>
                  {h.at} · {h.by}
                </span>
              </div>
            ),
          }))}
        />
      </Modal>

      <Modal
        open={open}
        title="Add a pre-trade rule"
        okText="Add rule"
        onOk={add}
        onCancel={() => setOpen(false)}
        width={620}
      >
        <Form form={form} layout="vertical" size="small" initialValues={{ enforced: true }}>
          <Form.Item label="Rule type">
            <Select
              value={kind}
              onChange={setKind}
              options={KINDS.map((k) => ({ value: k, label: k }))}
            />
          </Form.Item>

          <Form.Item name="clientId" label="Client" extra="Leave blank to apply to every client">
            <Select
              allowClear
              options={clients.map((c) => ({ value: c.id, label: c.legalName }))}
            />
          </Form.Item>

          {(kind === 'Name exclusion' || kind === 'Maximum ownership %') && (
            <Form.Item name="instrument" label="Stock" rules={[{ required: true }]}>
              <Select
                options={marketData.map((m) => ({ value: m.instrument, label: `${m.instrument} — ${m.name}` }))}
              />
            </Form.Item>
          )}

          {kind === 'Sector exclusion' && (
            <Form.Item name="sector" label="Sector" rules={[{ required: true }]}>
              <Select options={sectors.map((s) => ({ value: s, label: s }))} />
            </Form.Item>
          )}

          {(kind === 'Maximum ownership %' || kind === 'Maximum portfolio weight %') && (
            <Form.Item name="limitPct" label="Limit %" rules={[{ required: true }]}>
              <InputNumber style={{ width: '100%' }} min={0} max={100} step={0.5} />
            </Form.Item>
          )}

          {kind === 'Minimum credit rating' && (
            <Form.Item name="minRating" label="Minimum rating" rules={[{ required: true }]}>
              <Select options={RATINGS.map((r) => ({ value: r, label: r }))} />
            </Form.Item>
          )}

          <Form.Item name="enforced" label="Enforcement" valuePropName="checked" extra="Enforced rules block the deal; advisory rules are shown to the dealer only">
            <Switch checkedChildren="Enforced" unCheckedChildren="Advisory" />
          </Form.Item>

          <Form.Item name="note" label="Reason" rules={[{ required: true }]}>
            <Input.TextArea rows={2} placeholder="Client instruction on file dated 16 June 2026" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  )
}
