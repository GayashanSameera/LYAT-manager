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
  Table,
  Tabs,
  Tag,
} from 'antd'
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import type {
  ConfigListKey,
  Counterparty,
  CounterpartyType,
  EmailTemplate,
  IsinRecord,
} from '../../domain/types'
import { COUNTERPARTY_INSTRUMENTS } from '../../domain/types'
import { useAppDispatch, useAppSelector } from '../../store'
import {
  configItemAdded,
  configItemToggled,
  counterpartyAdded,
  counterpartyPatched,
  emailGroupPatched,
  emailTemplatePatched,
} from '../../store/entitiesSlice'
import { haircutChanged, isinAdded, isinsRefreshed } from '../../store/fixedIncomeSlice'
import { StatusTag, lkr, num } from '../../components/common'

const CP_TYPES: CounterpartyType[] = [
  'Bank',
  'Primary Dealer',
  'Unit Trust House',
  'Trustee',
  'Issuer',
  'Broker',
  'Custodian',
]

/**
 * §5.5 Counterparty Management. The repo margin `X` lives here because it is set
 * per counterparty — market value of collateral must exceed (100 + X)% of the
 * maturity value — and only Compliance or a PM may change it.
 */
export function CounterpartiesTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const role = useAppSelector((s) => s.session.role)
  const counterparties = useAppSelector((s) => s.master.counterparties)
  const [open, setOpen] = useState(false)
  const [form] = Form.useForm()

  /** §5.5 / §14 — only Compliance or a Portfolio Manager may set the margin. */
  const maySetMargin = role === 'Compliance' || role === 'Portfolio Manager'

  function add() {
    form.validateFields().then((v) => {
      const code = String(v.code).toUpperCase()
      if (counterparties.some((c) => c.code === code)) {
        message.error(`Counterparty code ${code} is already in use`)
        return
      }
      const cp: Counterparty = {
        id: `CP-${Math.floor(Math.random() * 900 + 100)}`,
        name: v.name,
        code,
        types: v.types,
        applicableInstruments: v.applicableInstruments ?? [],
        contact: v.contact,
        repoMarginXPct: v.repoMarginXPct,
        interestBasis: v.interestBasis,
        maturityMethod: v.maturityMethod,
        savingsSlabs: [],
        status: 'Active',
      }
      dispatch(counterpartyAdded(cp))
      message.success(`${cp.name} added — front office can now select it at deal entry`)
      form.resetFields()
      setOpen(false)
    })
  }

  return (
    <>
      <Button type="primary" icon={<PlusOutlined />} style={{ marginBottom: 12 }} onClick={() => setOpen(true)}>
        Add counterparty
      </Button>

      {!maySetMargin && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 12 }}
          message="Repo margin X is read-only for your role"
          description="Only Compliance or a Portfolio Manager may set or change the margin percentage. Switch role in the header to edit."
        />
      )}

      <Table
        rowKey="id"
        size="small"
        pagination={false}
        dataSource={counterparties}
        expandable={{
          expandedRowRender: (c) => (
            <Row gutter={16}>
              <Col xs={24} lg={12}>
                <Descriptions column={1} size="small" title="Deal maths">
                  <Descriptions.Item label="Interest basis">
                    {c.interestBasis ?? <span className="muted">not set</span>}
                  </Descriptions.Item>
                  <Descriptions.Item label="Maturity method">
                    {c.maturityMethod ?? <span className="muted">not set</span>}
                  </Descriptions.Item>
                  <Descriptions.Item label="Instruments">
                    <Space size={4} wrap>
                      {c.applicableInstruments.map((i) => (
                        <Tag key={i} bordered={false}>
                          {i}
                        </Tag>
                      ))}
                    </Space>
                  </Descriptions.Item>
                </Descriptions>
              </Col>
              <Col xs={24} lg={12}>
                <div className="section-title" style={{ marginBottom: 6 }}>
                  Savings rate slabs
                </div>
                {c.savingsSlabs.length ? (
                  <Table
                    rowKey="id"
                    size="small"
                    pagination={false}
                    dataSource={c.savingsSlabs}
                    columns={[
                      {
                        title: 'Threshold from',
                        dataIndex: 'thresholdAmount',
                        render: (v) => <span className="mono">{lkr(v)}</span>,
                      },
                      {
                        title: 'Rate',
                        dataIndex: 'ratePct',
                        width: 90,
                        align: 'right',
                        render: (v) => <span className="mono">{num(v, 2)}%</span>,
                      },
                      { title: 'From', dataIndex: 'fromDate', width: 110 },
                    ]}
                  />
                ) : (
                  <span className="muted">No savings slabs — this counterparty takes no deposits</span>
                )}
              </Col>
            </Row>
          ),
        }}
        columns={[
          {
            title: 'Code',
            dataIndex: 'code',
            width: 90,
            render: (v) => <span className="mono">{v}</span>,
          },
          { title: 'Counterparty', dataIndex: 'name', render: (v) => <strong>{v}</strong> },
          {
            title: 'Type',
            dataIndex: 'types',
            render: (v: string[]) => (
              <Space size={4} wrap>
                {v.map((t) => (
                  <Tag key={t} bordered={false}>
                    {t}
                  </Tag>
                ))}
              </Space>
            ),
          },
          {
            title: 'Repo margin X',
            dataIndex: 'repoMarginXPct',
            width: 150,
            align: 'right',
            render: (v, c) =>
              c.applicableInstruments.includes('Repo') ? (
                <InputNumber
                  size="small"
                  value={v}
                  step={0.5}
                  disabled={!maySetMargin}
                  style={{ width: 90 }}
                  addonAfter="%"
                  onChange={(nv) =>
                    nv != null &&
                    dispatch(counterpartyPatched({ id: c.id, patch: { repoMarginXPct: nv } }))
                  }
                />
              ) : (
                <span className="muted">n/a</span>
              ),
          },
          {
            title: 'Status',
            dataIndex: 'status',
            width: 110,
            render: (v) => <StatusTag status={v} />,
          },
        ]}
      />

      <Modal open={open} title="Add counterparty" okText="Add" width={640} onOk={add} onCancel={() => setOpen(false)}>
        <Form form={form} layout="vertical">
          <Space size={12} style={{ display: 'flex' }} wrap>
            <Form.Item name="code" label="Code" rules={[{ required: true, max: 100 }]} style={{ minWidth: 150 }}>
              <Input placeholder="NTBPD" />
            </Form.Item>
            <Form.Item name="name" label="Counterparty name" rules={[{ required: true }]} style={{ minWidth: 300 }}>
              <Input placeholder="Nations Trust Bank — Primary Dealer" />
            </Form.Item>
          </Space>
          <Form.Item name="types" label="Counterparty type" rules={[{ required: true }]}>
            <Select mode="multiple" options={CP_TYPES.map((v) => ({ value: v, label: v }))} />
          </Form.Item>
          <Form.Item name="applicableInstruments" label="Applicable instruments">
            <Select
              mode="multiple"
              options={COUNTERPARTY_INSTRUMENTS.map((v) => ({ value: v, label: v }))}
            />
          </Form.Item>
          <Form.Item name="contact" label="Dealing contact" rules={[{ required: true }]}>
            <Input placeholder="dealing@counterparty.lk" />
          </Form.Item>
          <Space size={12} style={{ display: 'flex' }} wrap>
            <Form.Item
              name="repoMarginXPct"
              label="Repo margin X %"
              style={{ minWidth: 160 }}
              extra="Collateral ≥ (100 + X)% of maturity value"
            >
              <InputNumber step={0.5} style={{ width: '100%' }} disabled={!maySetMargin} />
            </Form.Item>
            <Form.Item name="interestBasis" label="Interest basis" style={{ minWidth: 180 }}>
              <Select
                options={['Actual/Actual', 'Actual/365', 'Actual/360', '30/360 (per year)'].map(
                  (v) => ({ value: v, label: v }),
                )}
              />
            </Form.Item>
            <Form.Item name="maturityMethod" label="Maturity method" style={{ minWidth: 220 }}>
              <Select
                options={['Day count from start', 'Interest by years', 'Interest by days'].map(
                  (v) => ({ value: v, label: v }),
                )}
              />
            </Form.Item>
          </Space>
        </Form>
      </Modal>
    </>
  )
}

/**
 * §5.6 ISIN / Government Securities register. Sourced from the CBSL site and
 * updated weekly. Whether that update is automated or manual is still an open
 * item (§17 A8) — the refresh button stands in for either.
 */
export function IsinRegisterTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const isins = useAppSelector((s) => s.fiDesk.isins)
  const [open, setOpen] = useState(false)
  const [form] = Form.useForm()

  function add() {
    form.validateFields().then((v) => {
      if (isins.some((i) => i.isin === v.isin)) {
        message.error(`${v.isin} is already in the register`)
        return
      }
      const rec: IsinRecord = {
        isin: String(v.isin).toUpperCase(),
        type: v.type,
        issueDate: v.issueDate,
        maturityDate: v.maturityDate,
        couponPct: v.couponPct,
        status: v.status,
        updatedOn: dayjs().format('YYYY-MM-DD'),
      }
      dispatch(isinAdded(rec))
      message.success(`${rec.isin} added to the outstanding GSEC register`)
      form.resetFields()
      setOpen(false)
    })
  }

  const matured = isins.filter((i) => i.status === 'Matured').length

  return (
    <>
      <Space style={{ marginBottom: 12 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
          Add ISIN
        </Button>
        <Button
          icon={<ReloadOutlined />}
          onClick={() => {
            dispatch(isinsRefreshed(dayjs().format('YYYY-MM-DD')))
            message.success('Register refreshed from the CBSL list — matured ISINs restatused')
          }}
        >
          Weekly CBSL refresh
        </Button>
      </Space>

      <Alert
        type="warning"
        showIcon
        style={{ marginBottom: 12 }}
        message="This register is what repo collateral entry validates against"
        description={`Entering an ISIN that is not here raises an alert at collateral entry, and the system flags any ISIN that is invalid, matured or missing. ${matured} matured ISIN${matured === 1 ? '' : 's'} retained for reporting.`}
      />

      <Table
        rowKey="isin"
        size="small"
        pagination={{ pageSize: 12, hideOnSinglePage: true }}
        dataSource={isins}
        columns={[
          {
            title: 'ISIN',
            dataIndex: 'isin',
            width: 160,
            render: (v) => <span className="mono">{v}</span>,
          },
          {
            title: 'Type',
            dataIndex: 'type',
            width: 100,
            render: (v) => <Tag bordered={false}>{v}</Tag>,
          },
          { title: 'Issue date', dataIndex: 'issueDate', width: 120 },
          { title: 'Maturity', dataIndex: 'maturityDate', width: 120 },
          {
            title: 'Coupon',
            dataIndex: 'couponPct',
            width: 100,
            align: 'right',
            render: (v) => (v ? <span className="mono">{num(v, 2)}%</span> : <span className="muted">—</span>),
          },
          {
            title: 'Status',
            dataIndex: 'status',
            width: 140,
            render: (v) => (
              <Tag
                color={v === 'Active' ? 'green' : v === 'Auction notice' ? 'blue' : 'default'}
                bordered={false}
              >
                {v}
              </Tag>
            ),
          },
          { title: 'Updated', dataIndex: 'updatedOn', width: 120, responsive: ['lg'] },
        ]}
      />

      <Modal open={open} title="Add ISIN" okText="Add" onOk={add} onCancel={() => setOpen(false)}>
        <Form form={form} layout="vertical">
          <Space size={12} style={{ display: 'flex' }} wrap>
            <Form.Item name="isin" label="ISIN" rules={[{ required: true, max: 100 }]} style={{ minWidth: 220 }}>
              <Input placeholder="LK02349271921" />
            </Form.Item>
            <Form.Item name="type" label="Security type" rules={[{ required: true }]} initialValue="T-Bill" style={{ minWidth: 150 }}>
              <Select options={['T-Bill', 'T-Bond'].map((v) => ({ value: v, label: v }))} />
            </Form.Item>
          </Space>
          <Space size={12} style={{ display: 'flex' }} wrap>
            <Form.Item name="issueDate" label="Issue date" rules={[{ required: true }]} style={{ minWidth: 160 }}>
              <Input placeholder="2026-07-01" />
            </Form.Item>
            <Form.Item name="maturityDate" label="Maturity date" rules={[{ required: true }]} style={{ minWidth: 160 }}>
              <Input placeholder="2026-10-01" />
            </Form.Item>
            <Form.Item name="couponPct" label="Coupon %" style={{ minWidth: 130 }} extra="T-Bonds only">
              <InputNumber step={0.25} style={{ width: '100%' }} />
            </Form.Item>
          </Space>
          <Form.Item name="status" label="Status" rules={[{ required: true }]} initialValue="Active">
            <Select
              options={['Auction notice', 'Active', 'Matured'].map((v) => ({ value: v, label: v }))}
            />
          </Form.Item>
        </Form>
      </Modal>
    </>
  )
}

const LIST_META: { key: ConfigListKey; label: string; note: string }[] = [
  { key: 'instrumentTypes', label: 'Instrument types', note: 'Dropdown source for the Fees screen' },
  { key: 'taxTypes', label: 'Tax types', note: 'Dropdown source for the WHT screen, e.g. WHT-BC' },
  { key: 'portfolioTypes', label: 'Portfolio types', note: 'Dropdown source for Portfolio creation' },
  { key: 'sectors', label: 'Sectors', note: 'Drives sector-exclusion pre-trade compliance' },
  {
    key: 'sourceOfWealthIndividual',
    label: 'Source of wealth — individual / joint',
    note: 'Separate list from corporate, per §7.12',
  },
  {
    key: 'sourceOfWealthCorporate',
    label: 'Source of wealth — corporate',
    note: 'Corporate options differ; this section is dropped from corporate registration',
  },
]

/** §5.7 configuration registers — the dropdowns and rate tables Admin owns. */
export function ConfigRegistersTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const role = useAppSelector((s) => s.session.role)
  const lists = useAppSelector((s) => s.master.lists)
  const haircuts = useAppSelector((s) => s.fiDesk.haircuts)
  const [addTo, setAddTo] = useState<ConfigListKey | undefined>()
  const [value, setValue] = useState('')

  /** §5.7 — Compliance is authorised to change regulatory haircut percentages. */
  const mayEditHaircuts = role === 'Compliance'

  return (
    <Row gutter={16}>
      <Col xs={24} xl={14}>
        <Tabs
          size="small"
          items={LIST_META.map((m) => ({
            key: m.key,
            label: m.label,
            children: (
              <>
                <div className="muted" style={{ fontSize: 12.5, marginBottom: 10 }}>
                  {m.note}
                </div>
                <Space style={{ marginBottom: 10 }}>
                  <Input
                    size="small"
                    placeholder="New value"
                    value={addTo === m.key ? value : ''}
                    onChange={(e) => {
                      setAddTo(m.key)
                      setValue(e.target.value)
                    }}
                    style={{ width: 240 }}
                  />
                  <Button
                    size="small"
                    type="primary"
                    disabled={addTo !== m.key || !value.trim()}
                    onClick={() => {
                      dispatch(
                        configItemAdded({
                          list: m.key,
                          item: {
                            id: `${m.key}-${Math.random().toString(36).slice(2, 7)}`,
                            value: value.trim(),
                            active: true,
                          },
                        }),
                      )
                      message.success(`"${value.trim()}" added to ${m.label}`)
                      setValue('')
                    }}
                  >
                    Add
                  </Button>
                </Space>
                <Space size={6} wrap>
                  {lists[m.key].map((i) => (
                    <Tag
                      key={i.id}
                      color={i.active ? 'blue' : 'default'}
                      bordered={false}
                      className="clickable"
                      onClick={() => dispatch(configItemToggled({ list: m.key, id: i.id }))}
                    >
                      {i.value}
                      {!i.active && ' (inactive)'}
                    </Tag>
                  ))}
                </Space>
              </>
            ),
          }))}
        />
      </Col>

      <Col xs={24} xl={10}>
        <Card size="small" title="Minimum repo haircut by remaining term" style={{ marginTop: 8 }}>
          <div className="muted" style={{ fontSize: 12.5, marginBottom: 10 }}>
            Regulatory minimums. Compliance is the only role authorised to amend them.
          </div>
          <Table
            rowKey="id"
            size="small"
            pagination={false}
            dataSource={haircuts}
            columns={[
              {
                title: 'Remaining term',
                render: (_, h, i) => {
                  const prev = haircuts[i - 1]?.maxYears
                  if (h.maxYears >= 99) return `> ${prev} years`
                  return prev ? `> ${prev} and ≤ ${h.maxYears} years` : `Up to ${h.maxYears} year`
                },
              },
              {
                title: 'Minimum haircut',
                dataIndex: 'pct',
                width: 150,
                align: 'right',
                render: (v, h) => (
                  <InputNumber
                    size="small"
                    value={v}
                    step={0.5}
                    disabled={!mayEditHaircuts}
                    style={{ width: 90 }}
                    addonAfter="%"
                    onChange={(nv) => nv != null && dispatch(haircutChanged({ id: h.id, pct: nv }))}
                  />
                ),
              },
            ]}
          />
        </Card>
      </Col>
    </Row>
  )
}

/**
 * §5.7 email templates and groups. Spec §17 B6 lists every template as a
 * blocking dependency — "all email templates are to be supplied by Lynear" —
 * so the register tracks which wording has actually arrived.
 */
export function EmailTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const user = useAppSelector((s) => s.session.user)
  const templates = useAppSelector((s) => s.master.emailTemplates)
  const groups = useAppSelector((s) => s.master.emailGroups)
  const [edit, setEdit] = useState<EmailTemplate | undefined>()
  const [form] = Form.useForm()

  const outstanding = templates.filter((t) => !t.suppliedByLynear).length

  function save() {
    form.validateFields().then((v) => {
      dispatch(
        emailTemplatePatched({
          id: edit!.id,
          patch: { subject: v.subject, body: v.body, suppliedByLynear: v.suppliedByLynear },
          by: user,
        }),
      )
      message.success(`${edit!.key} template updated`)
      setEdit(undefined)
    })
  }

  return (
    <>
      {outstanding > 0 && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 12 }}
          message={`${outstanding} of ${templates.length} templates still awaiting Lynear's wording`}
          description="Spec §17 B6 — the placeholder bodies below let routing and substitution be built and tested, but they are not approved copy."
        />
      )}

      <Table
        rowKey="id"
        size="small"
        pagination={false}
        dataSource={templates}
        style={{ marginBottom: 20 }}
        expandable={{
          expandedRowRender: (t) => (
            <div>
              <div className="section-title" style={{ marginBottom: 4 }}>
                Body
              </div>
              <pre style={{ margin: 0, fontSize: 12, whiteSpace: 'pre-wrap' }}>{t.body}</pre>
              <Space size={4} wrap style={{ marginTop: 8 }}>
                {t.placeholders.map((p) => (
                  <Tag key={p} bordered={false} className="mono">
                    {p}
                  </Tag>
                ))}
              </Space>
            </div>
          ),
        }}
        columns={[
          { title: 'Template', dataIndex: 'key', render: (v) => <strong>{v}</strong> },
          { title: 'Subject', dataIndex: 'subject', responsive: ['lg'], render: (v) => <span className="mono" style={{ fontSize: 12 }}>{v}</span> },
          {
            title: 'Wording',
            dataIndex: 'suppliedByLynear',
            width: 160,
            render: (v) =>
              v ? (
                <Tag color="green" bordered={false}>
                  supplied
                </Tag>
              ) : (
                <Tag color="orange" bordered={false}>
                  awaiting Lynear
                </Tag>
              ),
          },
          {
            title: '',
            width: 80,
            render: (_, t) => (
              <Button
                size="small"
                onClick={() => {
                  setEdit(t)
                  form.setFieldsValue({
                    subject: t.subject,
                    body: t.body,
                    suppliedByLynear: t.suppliedByLynear,
                  })
                }}
              >
                Edit
              </Button>
            ),
          },
        ]}
      />

      <div className="section-title" style={{ marginBottom: 8 }}>
        Email groups
      </div>
      <Table
        rowKey="id"
        size="small"
        pagination={false}
        dataSource={groups}
        columns={[
          { title: 'Group', dataIndex: 'name', render: (v) => <strong>{v}</strong> },
          { title: 'Purpose', dataIndex: 'purpose', responsive: ['lg'], render: (v) => <span className="muted" style={{ fontSize: 12 }}>{v}</span> },
          {
            title: 'Recipients',
            dataIndex: 'recipients',
            render: (v: string[], g) => (
              <Select
                mode="tags"
                size="small"
                value={v}
                style={{ width: '100%', minWidth: 260 }}
                onChange={(nv) => dispatch(emailGroupPatched({ id: g.id, recipients: nv }))}
                options={v.map((r) => ({ value: r, label: r }))}
              />
            ),
          },
        ]}
      />

      <Modal
        open={!!edit}
        title={`Edit template — ${edit?.key}`}
        okText="Save"
        width={620}
        onOk={save}
        onCancel={() => setEdit(undefined)}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="subject" label="Subject" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item name="body" label="Body" rules={[{ required: true }]}>
            <Input.TextArea rows={7} />
          </Form.Item>
          <Form.Item name="suppliedByLynear" label="Wording status">
            <Select
              options={[
                { value: true, label: 'Supplied and approved by Lynear' },
                { value: false, label: 'Placeholder — awaiting Lynear' },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>
    </>
  )
}
