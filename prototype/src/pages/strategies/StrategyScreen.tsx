import { useState } from 'react'
import {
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
  Table,
  Tabs,
  Tag,
  DatePicker,
  Popconfirm,
  Timeline,
  Alert,
} from 'antd'
import { CopyOutlined, InboxOutlined, PlusOutlined, SaveOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import type { AllocationBand, Strategy } from '../../domain/types'
import { useAppDispatch, useAppSelector } from '../../store'
import { submitForApproval } from '../../store/approvalsSlice'
import {
  strategyAdded,
  strategyArchived,
  strategyHistoryAdded,
  strategyPatched,
} from '../../store/entitiesSlice'
import { Callout, PageHead, StatusTag } from '../../components/common'

const RISK = ['Conservative', 'Moderate', 'Growth', 'Aggressive']
const UNIVERSE = [
  'Listed equity',
  'T-Bill',
  'T-Bond',
  'Repo',
  'Fixed deposit',
  'Commercial paper',
  'Debenture',
  'Cash',
]

/**
 * What the antd form actually holds. Identical to `Strategy` except `fromDate`,
 * which the DatePicker requires as a dayjs object; `save()` formats it back to
 * a `YYYY-MM-DD` string before it reaches the store.
 */
type StrategyFormValues = Omit<Strategy, 'fromDate'> & { fromDate?: dayjs.Dayjs }

export default function StrategyScreen() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const { role, user } = useAppSelector((s) => s.session)
  const strategies = useAppSelector((s) => s.strategies)
  const clients = useAppSelector((s) => s.clients)

  const [selectedId, setSelectedId] = useState(strategies[0]?.id)
  const [form] = Form.useForm<StrategyFormValues>()
  const [creating, setCreating] = useState(false)

  const selected = strategies.find((s) => s.id === selectedId) ?? strategies[0]

  /**
   * Strategies store `fromDate` as a plain `YYYY-MM-DD` string, but antd's
   * DatePicker only accepts a dayjs object — handing it the raw string throws
   * `date.isValid is not a function` and takes the whole page down. Everything
   * that seeds this form goes through here.
   */
  function toFormValues(s?: Strategy): StrategyFormValues | undefined {
    if (!s) return undefined
    return { ...s, fromDate: s.fromDate ? dayjs(s.fromDate) : undefined }
  }

  function startNew(clone?: Strategy) {
    setCreating(true)
    const base = clone ?? selected
    form.setFieldsValue({
      ...toFormValues(base),
      id: '',
      code: clone ? `${base.code}-COPY` : 'NEW-STRAT',
      name: clone ? `${base.name} (copy)` : '',
      version: 1,
    })
  }

  function save() {
    const values = form.getFieldsValue()
    const isNew = creating
    // CO-17: strategy codes are unique.
    if (
      isNew &&
      strategies.some((s) => s.code.toLowerCase() === String(values.code ?? '').toLowerCase())
    ) {
      message.error(`Strategy code ${values.code} already exists`)
      return
    }
    const id = isNew ? `STR-${Math.floor(Math.random() * 900 + 100)}` : selected.id

    if (isNew) {
      dispatch(
        strategyAdded({
          ...selected,
          ...values,
          id,
          status: 'Pending Approval',
          version: 1,
          updatedAt: new Date().toISOString().slice(0, 10),
          strategyIdRef:
            clients.find((c) => c.id === values.clientId)?.clientId ?? values.strategyIdRef,
          strategyType: values.strategyType,
          fromDate: values.fromDate
            ? values.fromDate.format('YYYY-MM-DD')
            : new Date().toISOString().slice(0, 10),
          history: [
            {
              version: 1,
              at: new Date().toISOString().slice(0, 16).replace('T', ' '),
              by: user,
              note: 'Created',
            },
          ],
        }),
      )
    } else {
      dispatch(strategyPatched({ id, patch: { status: 'Pending Approval' } }))
      dispatch(
        strategyHistoryAdded({
          id,
          by: user,
          note: `Amended — ${['bands', 'restrictions', 'riskProfile'].join(', ')} reviewed`,
        }),
      )
    }

    const result = dispatch(
      submitForApproval(
        {
          entity: 'Strategy',
          entityId: id,
          entityLabel: `Strategy — ${values.name || selected.name}`,
          action: isNew ? 'CREATE' : 'UPDATE',
          payload: {
            name: values.name ?? selected.name,
            riskProfile: values.riskProfile ?? selected.riskProfile,
            benchmark: values.benchmark ?? selected.benchmark,
            restrictions: values.restrictions ?? selected.restrictions,
            bands: values.bands ?? selected.bands,
          },
          before: isNew
            ? undefined
            : {
                name: selected.name,
                riskProfile: selected.riskProfile,
                benchmark: selected.benchmark,
              },
          source: 'Strategy screen',
          sourceKind: 'screen',
          changedFields: ['bands', 'restrictions', 'riskProfile'],
        },
        { name: user, role },
      ),
    )

    setCreating(false)
    setSelectedId(id)
    message[result.autoApproved ? 'success' : 'info'](
      result.autoApproved
        ? 'Saved and applied — no approval rule matched (still audited)'
        : `Saved. ${result.approvalId} routed to ${result.rule?.approverRoles.join(' then ')}.`,
    )
  }

  const bandColumns = [
    { title: 'Asset class', dataIndex: 'assetClass' },
    { title: 'Min %', dataIndex: 'min', width: 90 },
    { title: 'Target %', dataIndex: 'target', width: 96 },
    { title: 'Max %', dataIndex: 'max', width: 90 },
    {
      title: 'Status',
      width: 100,
      render: (_: unknown, r: AllocationBand) =>
        r.target <= r.max && r.target >= r.min ? (
          <Tag color="green">within</Tag>
        ) : (
          <Tag color="red">breach</Tag>
        ),
    },
  ]

  return (
    <>
      <PageHead
        title="Strategies"
        kind="screen"
        subtitle="A strategy is a mandate definition — one PM fills one form in one sitting. There is no stepper, no Process Navigator and nothing to resume. Saving raises a compliance approval; that does not make it a workflow."
        extra={
          <Space>
            <Button icon={<CopyOutlined />} onClick={() => startNew(selected)}>
              Clone
            </Button>
            <Popconfirm
              title="Archive this strategy?"
              description="It stays on file for reuse checks and historic trades. Archiving needs Portfolio Manager approval."
              okText="Archive"
              onConfirm={() => {
                if (role !== 'Portfolio Manager') {
                  message.error('Only a Portfolio Manager may approve an archive (CO-32)')
                  return
                }
                dispatch(strategyArchived({ id: selected.id, by: user }))
                message.success(`${selected.name} archived — history retained`)
              }}
            >
              <Button icon={<InboxOutlined />} disabled={selected?.archived}>
                Archive
              </Button>
            </Popconfirm>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => startNew()}>
              New strategy
            </Button>
          </Space>
        }
      />

      <Callout kind="screen" icon="🖥">
        Compare with the Client Onboarding workflow: that one has 9 stages, 5 roles and survives
        overnight pauses. This one is a single save. Both call the same approval engine.
      </Callout>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={8}>
          <Card title="All strategies" size="small" styles={{ body: { padding: 0 } }}>
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={strategies}
              rowClassName={(r) => (r.id === selected?.id ? 'hl-row clickable' : 'clickable')}
              onRow={(r) => ({
                onClick: () => {
                  setSelectedId(r.id)
                  setCreating(false)
                },
              })}
              columns={[
                {
                  title: 'Strategy',
                  render: (_, r) => (
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{r.name}</div>
                      <span className="mono muted">{r.code}</span>
                    </div>
                  ),
                },
                {
                  title: 'Status',
                  dataIndex: 'status',
                  width: 130,
                  render: (v) => <StatusTag status={v} />,
                },
              ]}
            />
          </Card>
        </Col>

        <Col xs={24} lg={16}>
          <Card
            title={
              <Space>
                {creating ? 'Strategy — New' : `Strategy — ${selected?.name}`}
                {!creating && <StatusTag status={selected.status} />}
              </Space>
            }
            extra={<span className="muted" style={{ fontSize: 12 }}>Master Data › Strategies</span>}
          >
            {selected?.archived && (
              <Alert
                type="warning"
                showIcon
                style={{ marginBottom: 16 }}
                message={`Archived on ${selected.archivedAt} by ${selected.archivedBy}`}
                description="The record is kept so it can be reused or referenced by historic trades. It cannot govern a new portfolio."
              />
            )}

            {selected?.status === 'Pending Approval' && !creating && (
              <div className="callout callout-approval" style={{ marginBottom: 16 }}>
                <span className="ico">⏳</span>
                <div>
                  <strong>Pending Approval</strong> — routed to Compliance. The strategy cannot be
                  attached to a portfolio until approved. The live record still shows the last
                  approved version.
                </div>
              </div>
            )}

            <Form
              form={form}
              layout="vertical"
              initialValues={toFormValues(selected)}
              key={`${selected?.id}-${creating}`}
            >
              <Tabs
                items={[
                  {
                    key: 'mandate',
                    label: 'Mandate',
                    children: (
                      <Row gutter={16}>
                        <Col xs={24} md={8}>
                          <Form.Item name="name" label="Strategy name">
                            <Input placeholder="Balanced Growth LKR" />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={8}>
                          <Form.Item name="code" label="Strategy code" tooltip="Standard format, e.g. BI-93567890-C">
                            <Input />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={8}>
                          <Form.Item name="strategyType" label="Strategy type">
                            <Select
                              allowClear
                              options={[
                                'Balanced',
                                'Growth',
                                'Income',
                                'Capital preservation',
                                'Liquidity',
                              ].map((v) => ({ value: v, label: v }))}
                            />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={8}>
                          <Form.Item name="strategyIdRef" label="Strategy ID" tooltip="NIC, primary holder NIC or company registration number (CO-30)">
                            <Input />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={8}>
                          <Form.Item name="fromDate" label="From date">
                            <DatePicker style={{ width: '100%' }} />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={8}>
                          <Form.Item name="riskProfile" label="Risk profile">
                            <Select options={RISK.map((r) => ({ value: r, label: r }))} />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={8}>
                          <Form.Item name="objective" label="Investment objective">
                            <Input />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={8}>
                          <Form.Item name="benchmark" label="Benchmark">
                            <Input />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={8}>
                          <Form.Item name="owner" label="Coverage owner">
                            <Input />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={8}>
                          <Form.Item name="clientId" label="Linked client">
                            <Select
                              allowClear
                              options={clients.map((c) => ({
                                value: c.id,
                                label: c.legalName,
                              }))}
                            />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={8}>
                          <Form.Item name="currency" label="Base currency">
                            <Select options={['LKR', 'USD', 'EUR'].map((c) => ({ value: c, label: c }))} />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={8}>
                          <Form.Item name="liquidityConstraint" label="Liquidity constraint">
                            <Input />
                          </Form.Item>
                        </Col>
                        <Col span={24}>
                          <Form.Item name="universe" label="Asset-class universe">
                            <Select
                              mode="multiple"
                              options={UNIVERSE.map((u) => ({ value: u, label: u }))}
                            />
                          </Form.Item>
                        </Col>
                        <Col span={24}>
                          <Form.Item name="mandate" label="Mandate">
                            <Input.TextArea rows={2} />
                          </Form.Item>
                        </Col>
                      </Row>
                    ),
                  },
                  {
                    key: 'bands',
                    label: 'Allocation bands',
                    children: (
                      <Table
                        rowKey="assetClass"
                        size="small"
                        pagination={false}
                        dataSource={selected?.bands ?? []}
                        columns={bandColumns}
                      />
                    ),
                  },
                  {
                    key: 'rules',
                    label: 'Compliance rules',
                    children: (
                      <Row gutter={16}>
                        <Col span={24}>
                          <Form.Item name="restrictions" label="Restrictions">
                            <Input.TextArea rows={3} />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                          <Form.Item name="managementFeePct" label="Management fee %">
                            <InputNumber style={{ width: '100%' }} step={0.05} />
                          </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                          <Form.Item name="whtPct" label="WHT %">
                            <InputNumber style={{ width: '100%' }} />
                          </Form.Item>
                        </Col>
                      </Row>
                    ),
                  },
                  {
                    key: 'versions',
                    label: `History (${selected?.history?.length ?? 0})`,
                    children: (
                      <>
                        <div className="muted" style={{ fontSize: 12.5, marginBottom: 12 }}>
                          Every amendment is retained so a reusable strategy can be found before a
                          new one is created. Historic trades keep the version they were made under.
                        </div>
                        <Timeline
                          items={[...(selected?.history ?? [])].reverse().map((h) => ({
                            children: (
                              <div>
                                <Space size={6}>
                                  <Tag bordered={false}>v{h.version}</Tag>
                                  <span style={{ fontSize: 13 }}>{h.note}</span>
                                </Space>
                                <div className="muted" style={{ fontSize: 11.5 }}>
                                  {h.at} · {h.by}
                                </div>
                              </div>
                            ),
                          }))}
                        />
                      </>
                    ),
                  },
                ]}
              />

              <Space style={{ marginTop: 8 }} wrap>
                <Button type="primary" icon={<SaveOutlined />} onClick={save}>
                  {creating ? 'Save & submit for approval' : 'Save changes'}
                </Button>
                <Button onClick={() => setCreating(false)}>Cancel</Button>
              </Space>
            </Form>
          </Card>
        </Col>
      </Row>

      <Modal open={false} footer={null} />
    </>
  )
}
