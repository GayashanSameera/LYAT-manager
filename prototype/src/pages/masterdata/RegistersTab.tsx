import { useState } from 'react'
import {
  App,
  Button,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  Upload,
} from 'antd'
import { InboxOutlined, PlusOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import type { Broker, Custodian, EffectiveRate, SecurityMaster } from '../../domain/types'
import { useAppDispatch, useAppSelector } from '../../store'
import {
  brokerAdded,
  brokerDeactivated,
  brokerRateChanged,
  custodianAdded,
  securitiesBulkAdded,
  securityAdded,
  securityPatched,
} from '../../store/entitiesSlice'
import { activityLogged } from '../../store/entitiesSlice'
import { StatusTag, num } from '../../components/common'

const CHARGE_LABEL: Record<keyof Broker['charges'], string> = {
  brokerage: 'Brokerage',
  govtCess: 'Govt Cess',
  cseFee: 'CSE Fee',
  secCess: 'SEC Cess',
  cdsFee: 'CDS Fee',
  btt: 'BTT',
}

/** The rate in force today — §3.2, every rate carries a validity window. */
export function currentRate(series: EffectiveRate[]) {
  const today = dayjs().format('YYYY-MM-DD')
  return (
    series.find((r) => r.fromDate <= today && (!r.toDate || r.toDate >= today)) ?? series[0]
  )
}

/**
 * §5.1 Broker Management. The brokerage and charge rates here are what drive the
 * automated cost verification in the back office: "the new system should have
 * the capability to automatically calculate brokerage charges and other fees."
 */
export function BrokersTab() {
  const dispatch = useAppDispatch()
  const { message, modal: confirm } = App.useApp()
  const user = useAppSelector((s) => s.session.user)
  const brokers = useAppSelector((s) => s.master.brokers)
  const [open, setOpen] = useState(false)
  const [rateFor, setRateFor] = useState<Broker | undefined>()
  const [form] = Form.useForm()
  const [rateForm] = Form.useForm()

  function add() {
    form.validateFields().then((v) => {
      const code = String(v.code).toUpperCase()
      if (brokers.some((b) => b.code === code)) {
        message.error(`Broker code ${code} is already in use — codes must be unique`)
        return
      }
      const flat = (pct: number): EffectiveRate[] => [
        { ratePct: pct, fromDate: dayjs().format('YYYY-MM-DD') },
      ]
      dispatch(
        brokerAdded({
          id: `BRK-${Math.floor(Math.random() * 900 + 100)}`,
          code,
          name: v.name,
          emails: String(v.emails)
            .split(',')
            .map((e) => e.trim())
            .filter(Boolean),
          contactPerson: v.contactPerson,
          telephone: v.telephone,
          charges: {
            brokerage: flat(v.brokerage),
            govtCess: flat(v.govtCess ?? 0.072),
            cseFee: flat(v.cseFee ?? 0.084),
            secCess: flat(v.secCess ?? 0.072),
            cdsFee: flat(v.cdsFee ?? 0.024),
            btt: flat(v.btt ?? 0),
          },
          ttrFormat: v.ttrFormat,
          settlementCycle: v.settlementCycle,
          status: 'Active',
        }),
      )
      message.success(`${v.name} added to the broker register`)
      form.resetFields()
      setOpen(false)
    })
  }

  function changeRate() {
    rateForm.validateFields().then((v) => {
      dispatch(
        brokerRateChanged({
          id: rateFor!.id,
          charge: v.charge,
          ratePct: v.ratePct,
          fromDate: v.fromDate.format('YYYY-MM-DD'),
        }),
      )
      dispatch(
        activityLogged({
          actor: user,
          role: 'Admin',
          kind: 'screen',
          source: 'Master Data — Brokers',
          text: `${rateFor!.name} ${CHARGE_LABEL[v.charge as keyof Broker['charges']]} set to ${v.ratePct}% from ${v.fromDate.format('YYYY-MM-DD')}`,
        }),
      )
      message.success('New rate recorded — the previous rate is closed off, not overwritten')
      rateForm.resetFields()
      setRateFor(undefined)
    })
  }

  return (
    <>
      <Space style={{ marginBottom: 12 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
          Add broker
        </Button>
        <Upload
          beforeUpload={() => {
            message.success('Bulk broker file accepted — rows staged for review')
            return false
          }}
          showUploadList={false}
        >
          <Button icon={<InboxOutlined />}>Bulk upload</Button>
        </Upload>
      </Space>

      <div className="muted" style={{ fontSize: 12.5, marginBottom: 12 }}>
        Broker code participates in the TTR naming convention{' '}
        <span className="mono">TTR YYYY-MM-DD-Broker-UI/HY-2</span>. A broker with historical
        trades can only be deactivated, never deleted.
      </div>

      <Table
        rowKey="id"
        size="small"
        pagination={false}
        dataSource={brokers}
        expandable={{
          expandedRowRender: (b) => (
            <Table
              rowKey={(r) => r.charge}
              size="small"
              pagination={false}
              dataSource={(Object.keys(CHARGE_LABEL) as (keyof Broker['charges'])[]).map(
                (charge) => ({ charge, series: b.charges[charge] }),
              )}
              columns={[
                {
                  title: 'Charge',
                  dataIndex: 'charge',
                  width: 140,
                  render: (c: keyof Broker['charges']) => CHARGE_LABEL[c],
                },
                {
                  title: 'Rate in force',
                  width: 130,
                  align: 'right',
                  render: (_, r) => (
                    <span className="mono">{num(currentRate(r.series).ratePct, 3)}%</span>
                  ),
                },
                {
                  title: 'From',
                  width: 120,
                  render: (_, r) => currentRate(r.series).fromDate,
                },
                {
                  title: 'Rate history',
                  render: (_, r) =>
                    r.series.length > 1 ? (
                      <Space size={4} wrap>
                        {r.series.slice(1).map((h) => (
                          <Tag key={h.fromDate} bordered={false}>
                            {num(h.ratePct, 3)}% · {h.fromDate}
                            {h.toDate ? ` → ${h.toDate}` : ''}
                          </Tag>
                        ))}
                      </Space>
                    ) : (
                      <span className="muted">no earlier rate</span>
                    ),
                },
              ]}
            />
          ),
        }}
        columns={[
          {
            title: 'Code',
            dataIndex: 'code',
            width: 100,
            render: (v) => <span className="mono">{v}</span>,
          },
          { title: 'Broker', dataIndex: 'name', render: (v) => <strong>{v}</strong> },
          {
            title: 'Order emails',
            dataIndex: 'emails',
            responsive: ['xl'],
            render: (v: string[]) => (
              <Tooltip title="One email per stock per broker is generated on deal release">
                <span className="muted" style={{ fontSize: 12 }}>
                  {v.join(', ')}
                </span>
              </Tooltip>
            ),
          },
          {
            title: 'Brokerage',
            width: 110,
            align: 'right',
            render: (_, b) => (
              <span className="mono">{num(currentRate(b.charges.brokerage).ratePct, 3)}%</span>
            ),
          },
          {
            title: 'TTR format',
            dataIndex: 'ttrFormat',
            width: 130,
            render: (v) => (
              <Tag color={v === 'New' ? 'blue' : 'orange'} bordered={false}>
                {v}
              </Tag>
            ),
          },
          { title: 'Settlement', dataIndex: 'settlementCycle', width: 110 },
          {
            title: 'Status',
            dataIndex: 'status',
            width: 100,
            render: (v) => <StatusTag status={v} />,
          },
          {
            title: '',
            width: 190,
            render: (_, b) => (
              <Space size={4}>
                <Button size="small" onClick={() => setRateFor(b)}>
                  Change rate
                </Button>
                {b.status === 'Active' && (
                  <Button
                    size="small"
                    danger
                    onClick={() =>
                      confirm.confirm({
                        title: `Deactivate ${b.name}?`,
                        content:
                          'Brokers with historical trades are deactivated rather than deleted, so past TTRs and reports still resolve.',
                        okText: 'Deactivate',
                        onOk: () => {
                          dispatch(brokerDeactivated(b.id))
                          message.success(`${b.name} deactivated`)
                        },
                      })
                    }
                  >
                    Deactivate
                  </Button>
                )}
              </Space>
            ),
          },
        ]}
      />

      <Modal
        open={open}
        title="Add broker"
        okText="Add"
        width={620}
        onOk={add}
        onCancel={() => setOpen(false)}
      >
        <Form form={form} layout="vertical">
          <Space size={12} style={{ display: 'flex' }} wrap>
            <Form.Item name="code" label="Broker code" rules={[{ required: true, max: 100 }]} style={{ minWidth: 150 }}>
              <Input placeholder="ACUITY" />
            </Form.Item>
            <Form.Item name="name" label="Broker name" rules={[{ required: true }]} style={{ minWidth: 300 }}>
              <Input placeholder="Acuity Stockbrokers" />
            </Form.Item>
          </Space>
          <Form.Item
            name="emails"
            label="Contact email(s)"
            rules={[{ required: true }]}
            extra="Comma separated. Order emails are dispatched here — one email per stock per broker."
          >
            <Input placeholder="dealing@acuity.lk, ops@acuity.lk" />
          </Form.Item>
          <Space size={12} style={{ display: 'flex' }} wrap>
            <Form.Item name="contactPerson" label="Contact person" style={{ minWidth: 200 }}>
              <Input />
            </Form.Item>
            <Form.Item name="telephone" label="Telephone" style={{ minWidth: 180 }}>
              <Input />
            </Form.Item>
          </Space>
          <Space size={12} style={{ display: 'flex' }} wrap>
            <Form.Item name="brokerage" label="Brokerage %" rules={[{ required: true }]} initialValue={0.64} style={{ minWidth: 130 }}>
              <InputNumber step={0.001} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="ttrFormat" label="TTR format" rules={[{ required: true }]} initialValue="New" style={{ minWidth: 170 }}>
              <Select options={['Old (JKCS)', 'New'].map((v) => ({ value: v, label: v }))} />
            </Form.Item>
            <Form.Item name="settlementCycle" label="Settlement cycle" rules={[{ required: true }]} initialValue="T+3" style={{ minWidth: 150 }}>
              <Select options={['T+1', 'T+3'].map((v) => ({ value: v, label: v }))} />
            </Form.Item>
          </Space>
        </Form>
      </Modal>

      <Modal
        open={!!rateFor}
        title={`Change a rate — ${rateFor?.name}`}
        okText="Record new rate"
        onOk={changeRate}
        onCancel={() => setRateFor(undefined)}
      >
        <div className="muted" style={{ fontSize: 12.5, marginBottom: 14 }}>
          The rate in force is closed off the day before the new one starts. Historical trades
          keep valuing at the rate that applied on their trade date.
        </div>
        <Form form={rateForm} layout="vertical">
          <Form.Item name="charge" label="Charge" rules={[{ required: true }]} initialValue="brokerage">
            <Select
              options={(Object.keys(CHARGE_LABEL) as (keyof Broker['charges'])[]).map((k) => ({
                value: k,
                label: CHARGE_LABEL[k],
              }))}
            />
          </Form.Item>
          <Space size={12} style={{ display: 'flex' }} wrap>
            <Form.Item name="ratePct" label="New rate %" rules={[{ required: true }]} style={{ minWidth: 150 }}>
              <InputNumber step={0.001} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="fromDate" label="Effective from" rules={[{ required: true }]} initialValue={dayjs()} style={{ minWidth: 190 }}>
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
          </Space>
        </Form>
      </Modal>
    </>
  )
}

/** §5.2 Custodian Management. A single CDS account can have only one custodian. */
export function CustodiansTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const custodians = useAppSelector((s) => s.master.custodians)
  const [open, setOpen] = useState(false)
  const [form] = Form.useForm()

  function add() {
    form.validateFields().then((v) => {
      const code = String(v.code).toUpperCase()
      if (custodians.some((c) => c.code === code)) {
        message.error(`Custodian code ${code} is already in use`)
        return
      }
      const custodian: Custodian = {
        id: `CUS-${Math.floor(Math.random() * 900 + 100)}`,
        code,
        name: v.name,
        branches: String(v.branches)
          .split(',')
          .map((b) => b.trim())
          .filter(Boolean),
        settlementCycle: v.settlementCycle,
        reportFormat: v.reportFormat,
        status: 'Active',
      }
      dispatch(custodianAdded(custodian))
      message.success(`${custodian.name} added — branches now appear on the Custodian Account screen`)
      form.resetFields()
      setOpen(false)
    })
  }

  return (
    <>
      <Button type="primary" icon={<PlusOutlined />} style={{ marginBottom: 12 }} onClick={() => setOpen(true)}>
        Add custodian
      </Button>

      <div className="muted" style={{ fontSize: 12.5, marginBottom: 12 }}>
        The branch list feeds the Branch dropdown on the Custodian Account screen. Settlement
        cycles vary by custodian <em>and</em> by client — Deutsche settles T+1, HNB T+3. A
        custodian whose report format is <em>None</em> requires operations to check the portal by
        hand, and reconciliation falls back to the broker TTR.
      </div>

      <Table
        rowKey="id"
        size="small"
        pagination={false}
        dataSource={custodians}
        columns={[
          {
            title: 'Code',
            dataIndex: 'code',
            width: 90,
            render: (v) => <span className="mono">{v}</span>,
          },
          { title: 'Custodian / bank', dataIndex: 'name', render: (v) => <strong>{v}</strong> },
          {
            title: 'Branches',
            dataIndex: 'branches',
            render: (v: string[]) => (
              <Space size={4} wrap>
                {v.map((b) => (
                  <Tag key={b} bordered={false}>
                    {b}
                  </Tag>
                ))}
              </Space>
            ),
          },
          { title: 'Settlement', dataIndex: 'settlementCycle', width: 110 },
          {
            title: 'Report format',
            dataIndex: 'reportFormat',
            width: 210,
            render: (v) => (
              <Tag color={v === 'None (manual portal check)' ? 'orange' : 'blue'} bordered={false}>
                {v}
              </Tag>
            ),
          },
          {
            title: 'Status',
            dataIndex: 'status',
            width: 100,
            render: (v) => <StatusTag status={v} />,
          },
        ]}
      />

      <Modal open={open} title="Add custodian" okText="Add" onOk={add} onCancel={() => setOpen(false)}>
        <Form form={form} layout="vertical">
          <Space size={12} style={{ display: 'flex' }} wrap>
            <Form.Item name="code" label="Custodian code" rules={[{ required: true, max: 100 }]} style={{ minWidth: 150 }}>
              <Input placeholder="NTB" />
            </Form.Item>
            <Form.Item name="name" label="Custodian / bank name" rules={[{ required: true }]} style={{ minWidth: 260 }}>
              <Input placeholder="Nations Trust Bank" />
            </Form.Item>
          </Space>
          <Form.Item name="branches" label="Branches" rules={[{ required: true }]} extra="Comma separated">
            <Input placeholder="Head Office — Colombo 01, Kandy" />
          </Form.Item>
          <Space size={12} style={{ display: 'flex' }} wrap>
            <Form.Item name="settlementCycle" label="Settlement cycle" rules={[{ required: true }]} initialValue="T+3" style={{ minWidth: 150 }}>
              <Select options={['T+1', 'T+3'].map((v) => ({ value: v, label: v }))} />
            </Form.Item>
            <Form.Item name="reportFormat" label="Report format" rules={[{ required: true }]} initialValue="Excel" style={{ minWidth: 250 }}>
              <Select
                options={['TTR', 'Excel', 'None (manual portal check)'].map((v) => ({
                  value: v,
                  label: v,
                }))}
              />
            </Form.Item>
          </Space>
        </Form>
      </Modal>
    </>
  )
}

/** §5.3 Security Management — the equity register. Sector drives pre-trade compliance. */
export function SecuritiesTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const securities = useAppSelector((s) => s.master.securities)
  const sectors = useAppSelector((s) => s.master.lists.sectors)
  const [open, setOpen] = useState(false)
  const [form] = Form.useForm()

  function add() {
    form.validateFields().then((v) => {
      const ticker = String(v.ticker).toUpperCase()
      if (securities.some((s) => s.ticker === ticker)) {
        message.error(`${ticker} is already in the security register`)
        return
      }
      const sec: SecurityMaster = {
        id: `SEC-${Math.floor(Math.random() * 900 + 100)}`,
        ticker,
        name: v.name,
        sector: v.sector,
        issuer: v.issuer ?? v.name,
        status: 'Active',
      }
      dispatch(securityAdded(sec))
      message.success(`${ticker} added to the security register`)
      form.resetFields()
      setOpen(false)
    })
  }

  return (
    <>
      <Space style={{ marginBottom: 12 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
          Add new stock
        </Button>
        <Upload
          beforeUpload={() => {
            dispatch(
              securitiesBulkAdded([
                {
                  id: `SEC-${Math.floor(Math.random() * 900 + 100)}`,
                  ticker: 'CARG.N0000',
                  name: 'Cargills (Ceylon) PLC',
                  sector: 'Beverage, Food & Tobacco',
                  issuer: 'Cargills (Ceylon) PLC',
                  status: 'Active',
                },
                {
                  id: `SEC-${Math.floor(Math.random() * 900 + 100)}`,
                  ticker: 'MELS.N0000',
                  name: 'Melstacorp PLC',
                  sector: 'Diversified Holdings',
                  issuer: 'Melstacorp PLC',
                  status: 'Active',
                },
              ]),
            )
            message.success('Securities file parsed — new tickers added, duplicates skipped')
            return false
          }}
          showUploadList={false}
        >
          <Button icon={<InboxOutlined />}>Bulk upload securities</Button>
        </Upload>
      </Space>

      <div className="muted" style={{ fontSize: 12.5, marginBottom: 12 }}>
        Sector is not decorative — it is what the sector-exclusion rule in Pre-Trade Compliance
        matches on, so a stock with the wrong sector will pass a check it should fail.
      </div>

      <Table
        rowKey="id"
        size="small"
        pagination={{ pageSize: 12, hideOnSinglePage: true }}
        dataSource={securities}
        columns={[
          {
            title: 'Ticker',
            dataIndex: 'ticker',
            width: 140,
            render: (v) => <span className="mono">{v}</span>,
          },
          { title: 'Security name', dataIndex: 'name', render: (v) => <strong>{v}</strong> },
          { title: 'Sector', dataIndex: 'sector', responsive: ['lg'] },
          { title: 'Issuer', dataIndex: 'issuer', responsive: ['xl'] },
          {
            title: 'Status',
            dataIndex: 'status',
            width: 110,
            render: (v, r) => (
              <Select
                size="small"
                value={v}
                style={{ width: 100 }}
                onChange={(nv) => dispatch(securityPatched({ id: r.id, patch: { status: nv } }))}
                options={['Active', 'Inactive'].map((o) => ({ value: o, label: o }))}
              />
            ),
          },
        ]}
      />

      <Modal open={open} title="Add new stock" okText="Add" onOk={add} onCancel={() => setOpen(false)}>
        <Form form={form} layout="vertical">
          <Space size={12} style={{ display: 'flex' }} wrap>
            <Form.Item name="ticker" label="Ticker / Security ID" rules={[{ required: true, max: 100 }]} style={{ minWidth: 190 }}>
              <Input placeholder="CARG.N0000" />
            </Form.Item>
            <Form.Item name="sector" label="Sector" rules={[{ required: true }]} style={{ minWidth: 240 }}>
              <Select
                showSearch
                options={sectors.filter((s) => s.active).map((s) => ({ value: s.value, label: s.value }))}
              />
            </Form.Item>
          </Space>
          <Form.Item name="name" label="Security name" rules={[{ required: true }]}>
            <Input placeholder="Cargills (Ceylon) PLC" />
          </Form.Item>
          <Form.Item name="issuer" label="Issuer" extra="Defaults to the security name if left blank">
            <Input />
          </Form.Item>
        </Form>
      </Modal>
    </>
  )
}
