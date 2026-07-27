import { useState } from 'react'
import {
  App,
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
} from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import type { FeeRule } from '../../domain/types'
import { useAppDispatch, useAppSelector } from '../../store'
import { templateVersioned } from '../../store/clientAdminSlice'
import { feeAdded, priceUpdated } from '../../store/entitiesSlice'
import { BrokersTab, CustodiansTab, SecuritiesTab } from './RegistersTab'
import {
  ConfigRegistersTab,
  CounterpartiesTab,
  EmailTab,
  IsinRegisterTab,
} from './ConfigTab'
import { Callout, PageHead, num } from '../../components/common'

export default function MasterData() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const { brokers, custodians, securities, counterparties, fees, marketData, emailTemplates } =
    useAppSelector((s) => s.master)
  const isins = useAppSelector((s) => s.fiDesk.isins)
  const templates = useAppSelector((s) => s.clientAdmin.templates)
  const user = useAppSelector((s) => s.session.user)
  const [modal, setModal] = useState<'fee' | undefined>()
  const [form] = Form.useForm()

  function add() {
    form.validateFields().then((v) => {
      const fee: FeeRule = {
        id: `FEE-${Math.floor(Math.random() * 900 + 10)}`,
        name: v.name,
        basis: v.basis,
        ratePct: v.ratePct,
        tier: v.tier,
        whtPct: v.whtPct,
        effectiveFrom: new Date().toISOString().slice(0, 10),
      }
      dispatch(feeAdded(fee))
      message.success(`${fee.name} added to the fee dropdown`)
      form.resetFields()
      setModal(undefined)
    })
  }

  return (
    <>
      <PageHead
        title="Master Data"
        kind="screen"
        subtitle="Spec §5 — the registers every other module reads its dropdowns from. Brokers, custodians, securities, counterparties, government securities and the configuration lists."
      />

      <Callout kind="screen" icon="🖥">
        <strong>Master data must exist before any client or deal can be created</strong> — the
        specification calls this "the true first build" (§5). Every rate here is effective-dated
        (§3.2): changing one closes the old row off and opens a new one, so a trade from March
        still values at March's brokerage.
      </Callout>

      <Card>
        <Tabs
          items={[
            {
              key: 'brokers',
              label: `Brokers (${brokers.length})`,
              children: <BrokersTab />,
            },
            {
              key: 'custodians',
              label: `Custodians (${custodians.length})`,
              children: <CustodiansTab />,
            },
            {
              key: 'securities',
              label: `Securities (${securities.length})`,
              children: <SecuritiesTab />,
            },
            {
              key: 'cp',
              label: `Counterparties (${counterparties.length})`,
              children: <CounterpartiesTab />,
            },
            {
              key: 'isin',
              label: `ISIN / GSEC (${isins.length})`,
              children: <IsinRegisterTab />,
            },
            {
              key: 'fees',
              label: `Fees & WHT (${fees.length})`,
              children: (
                <>
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    style={{ marginBottom: 12 }}
                    onClick={() => setModal('fee')}
                  >
                    Add fee rule
                  </Button>
                  <Table
                    rowKey="id"
                    size="small"
                    pagination={false}
                    dataSource={fees}
                    columns={[
                      { title: 'Fee', dataIndex: 'name' },
                      {
                        title: 'Basis',
                        dataIndex: 'basis',
                        width: 130,
                        render: (v) => <Tag bordered={false}>{v}</Tag>,
                      },
                      { title: 'Tier', dataIndex: 'tier', responsive: ['md'] },
                      {
                        title: 'Rate %',
                        dataIndex: 'ratePct',
                        width: 100,
                        align: 'right',
                        render: (v) => <span className="mono">{num(v, 2)}</span>,
                      },
                      {
                        title: 'WHT %',
                        dataIndex: 'whtPct',
                        width: 100,
                        align: 'right',
                        render: (v) => <span className="mono">{num(v, 2)}</span>,
                      },
                      { title: 'Effective from', dataIndex: 'effectiveFrom', width: 140 },
                    ]}
                  />
                </>
              ),
            },
            {
              key: 'templates',
              label: `Document templates (${templates.length})`,
              children: (
                <>
                  <div className="muted" style={{ fontSize: 12.5, marginBottom: 12 }}>
                    Agreement templates change over time and differ by client type. Issuing a new
                    version retires the previous one — it stays on file, because a client who
                    signed v3 signed v3.
                  </div>
                  <Table
                    rowKey="id"
                    size="small"
                    pagination={false}
                    dataSource={templates}
                    expandable={{
                      expandedRowRender: (t) =>
                        t.history.length ? (
                          <Table
                            rowKey="version"
                            size="small"
                            pagination={false}
                            dataSource={t.history}
                            columns={[
                              { title: 'Version', dataIndex: 'version', render: (v) => `v${v}` },
                              { title: 'File', dataIndex: 'fileName' },
                              { title: 'Effective from', dataIndex: 'effectiveFrom' },
                              { title: 'Retired on', dataIndex: 'retiredOn' },
                            ]}
                          />
                        ) : (
                          <span className="muted">No earlier versions</span>
                        ),
                    }}
                    columns={[
                      { title: 'Template', dataIndex: 'name', render: (v) => <strong>{v}</strong> },
                      { title: 'Agreement type', dataIndex: 'docType', responsive: ['lg'] },
                      {
                        title: 'Applies to',
                        dataIndex: 'appliesTo',
                        width: 110,
                        render: (v) => <Tag bordered={false}>{v}</Tag>,
                      },
                      {
                        title: 'Version',
                        dataIndex: 'version',
                        width: 90,
                        render: (v) => <span className="mono">v{v}</span>,
                      },
                      { title: 'Effective from', dataIndex: 'effectiveFrom', width: 130 },
                      {
                        title: 'Dual director sign-off',
                        dataIndex: 'requiresDualDirectorApproval',
                        width: 170,
                        render: (v) =>
                          v ? <Tag color="purple" bordered={false}>required</Tag> : <span className="muted">no</span>,
                      },
                      {
                        title: '',
                        width: 130,
                        render: (_, t) => (
                          <Button
                            size="small"
                            onClick={() => {
                              dispatch(
                                templateVersioned({
                                  id: t.id,
                                  fileName: t.fileName.replace(/v\d+/, `v${t.version + 1}`),
                                  effectiveFrom: new Date().toISOString().slice(0, 10),
                                  by: user,
                                }),
                              )
                              message.success(`${t.name} issued as v${t.version + 1} — v${t.version} retired`)
                            }}
                          >
                            Issue new version
                          </Button>
                        ),
                      },
                    ]}
                  />
                </>
              ),
            },
            {
              key: 'config',
              label: 'Configuration',
              children: <ConfigRegistersTab />,
            },
            {
              key: 'email',
              label: `Email templates (${emailTemplates.length})`,
              children: <EmailTab />,
            },
            {
              key: 'md',
              label: `Market data (${marketData.length})`,
              children: (
                <Table
                  rowKey="instrument"
                  size="small"
                  pagination={false}
                  dataSource={marketData}
                  columns={[
                    {
                      title: 'Instrument',
                      dataIndex: 'instrument',
                      width: 140,
                      render: (v) => <span className="mono">{v}</span>,
                    },
                    { title: 'Name', dataIndex: 'name' },
                    { title: 'Sector', dataIndex: 'sector', responsive: ['lg'] },
                    {
                      title: 'Price',
                      dataIndex: 'price',
                      width: 130,
                      align: 'right',
                      render: (v, r) => (
                        <InputNumber
                          size="small"
                          value={v}
                          step={0.25}
                          style={{ width: 100 }}
                          onChange={(nv) =>
                            nv != null &&
                            dispatch(priceUpdated({ instrument: r.instrument, price: nv }))
                          }
                        />
                      ),
                    },
                    {
                      title: 'Change',
                      dataIndex: 'changePct',
                      width: 100,
                      align: 'right',
                      render: (v: number) => (
                        <span className="mono" style={{ color: v >= 0 ? '#16A34A' : '#DC2626' }}>
                          {v >= 0 ? '+' : ''}
                          {v.toFixed(2)}%
                        </span>
                      ),
                    },
                    {
                      title: 'Free float',
                      dataIndex: 'freeFloatPct',
                      width: 110,
                      align: 'right',
                      render: (v) => `${v}%`,
                    },
                    { title: 'Rating', dataIndex: 'rating', width: 110 },
                  ]}
                />
              ),
            },
          ]}
        />
      </Card>

      <Modal
        open={!!modal}
        title="Add fee rule"
        okText="Add"
        onOk={add}
        onCancel={() => setModal(undefined)}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="Fee name" rules={[{ required: true }]}>
            <Input placeholder="Discretionary — institutional" />
          </Form.Item>
          <Space size={12} style={{ display: 'flex' }} wrap>
            <Form.Item name="basis" label="Basis" rules={[{ required: true }]} style={{ minWidth: 180 }}>
              <Select
                options={['AUM', 'Transaction', 'Performance'].map((v) => ({ value: v, label: v }))}
              />
            </Form.Item>
            <Form.Item name="ratePct" label="Rate %" rules={[{ required: true }]} style={{ minWidth: 130 }}>
              <InputNumber step={0.05} style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="whtPct" label="WHT %" rules={[{ required: true }]} style={{ minWidth: 130 }}>
              <InputNumber style={{ width: '100%' }} />
            </Form.Item>
          </Space>
          <Form.Item name="tier" label="Tier" rules={[{ required: true }]}>
            <Input placeholder="Above LKR 250M" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  )
}
