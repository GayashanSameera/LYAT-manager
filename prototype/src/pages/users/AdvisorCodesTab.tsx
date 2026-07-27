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
  Switch,
  Table,
  Tag,
} from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import type { AdvisorCode } from '../../domain/types'
import { useAppDispatch, useAppSelector } from '../../store'
import { advisorCodeAdded, advisorCodePatched } from '../../store/usersSlice'
import { Callout, StatusTag } from '../../components/common'

/**
 * Investment Advisor Codes — the client-grouping mechanism (UM-05..08).
 * Called "Client Group Code" on the current Lynear screens; the BRD renames it.
 */
export default function AdvisorCodesTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const { advisorCodes, users } = useAppSelector((s) => s.users)
  const clients = useAppSelector((s) => s.clients)
  const actor = useAppSelector((s) => s.session.user)
  const [form] = Form.useForm()
  const [active, setActive] = useState(true)

  function add() {
    form.validateFields().then((v) => {
      const code: AdvisorCode = {
        id: `IAC-${v.code.toUpperCase()}`,
        code: v.code.toUpperCase(),
        name: v.name,
        description: v.description ?? '',
        userIds: v.userIds ?? [],
        clientIds: v.clientIds ?? [],
        status: active ? 'Active' : 'Inactive',
        createdBy: actor,
        createdAt: new Date().toISOString().slice(0, 10),
      }
      dispatch(advisorCodeAdded({ code, by: actor }))
      form.resetFields()
      message.success(`${code.code} created — now selectable on the user screen`)
    })
  }

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} lg={9}>
        <Card title="Investment Advisor Code creation">
          <Callout kind="screen" icon="👥">
            One code groups a client list under several staff, so cover is possible when someone is
            away. A user can hold several codes.
          </Callout>
          <Form form={form} layout="vertical">
            <Form.Item
              name="code"
              label="Investment Advisor Code"
              rules={[
                { required: true, message: 'Required' },
                {
                  validator: (_, v) =>
                    !v || !advisorCodes.some((c) => c.code === String(v).toUpperCase())
                      ? Promise.resolve()
                      : Promise.reject(new Error('That code already exists')),
                },
              ]}
            >
              <Input placeholder="PM1234" />
            </Form.Item>
            <Form.Item name="name" label="Name" rules={[{ required: true }]}>
              <Input placeholder="Corporate coverage — Colombo" />
            </Form.Item>
            <Form.Item name="description" label="Description">
              <Input.TextArea rows={2} placeholder="Who covers what, and who backs them up" />
            </Form.Item>
            <Form.Item name="userIds" label="Staff on this code">
              <Select
                mode="multiple"
                allowClear
                placeholder="Select…"
                options={users.map((u) => ({
                  value: u.id,
                  label: `${u.firstName} ${u.lastName} (${u.username})`,
                }))}
              />
            </Form.Item>
            <Form.Item name="clientIds" label="Clients in the group">
              <Select
                mode="multiple"
                allowClear
                placeholder="Select…"
                options={clients.map((c) => ({ value: c.id, label: c.legalName }))}
              />
            </Form.Item>
            <Form.Item label="Active status">
              <Space>
                <Switch checked={active} onChange={setActive} />
                <span className="muted">{active ? 'Active' : 'Inactive'}</span>
              </Space>
            </Form.Item>
            <Space>
              <Button onClick={() => form.resetFields()}>Clear</Button>
              <Button type="primary" icon={<PlusOutlined />} onClick={add}>
                Add
              </Button>
            </Space>
          </Form>
        </Card>
      </Col>

      <Col xs={24} lg={15}>
        <Card
          title="Codes"
          styles={{ body: { padding: 0 } }}
          extra={<span className="muted" style={{ fontSize: 12.5 }}>Row count: {advisorCodes.length}</span>}
        >
          <Table
            rowKey="id"
            size="middle"
            pagination={false}
            dataSource={advisorCodes}
            columns={[
              {
                title: 'Code',
                dataIndex: 'code',
                width: 110,
                render: (v) => <span className="mono" style={{ fontWeight: 600 }}>{v}</span>,
              },
              {
                title: 'Group',
                render: (_, r) => (
                  <div>
                    <div style={{ fontWeight: 600 }}>{r.name}</div>
                    <span className="muted" style={{ fontSize: 12 }}>{r.description}</span>
                  </div>
                ),
              },
              {
                title: 'Staff',
                dataIndex: 'userIds',
                width: 190,
                render: (v: string[]) =>
                  v.length ? (
                    <Space size={4} wrap>
                      {v.map((id) => (
                        <Tag key={id} bordered={false}>
                          {users.find((u) => u.id === id)?.username ?? id}
                        </Tag>
                      ))}
                    </Space>
                  ) : (
                    <span className="muted">—</span>
                  ),
              },
              {
                title: 'Clients',
                dataIndex: 'clientIds',
                width: 90,
                render: (v: string[]) => v.length,
              },
              {
                title: 'Status',
                dataIndex: 'status',
                width: 100,
                render: (v) => <StatusTag status={v} />,
              },
              {
                title: 'Action',
                width: 110,
                render: (_, r) => (
                  <Button
                    size="small"
                    onClick={() =>
                      dispatch(
                        advisorCodePatched({
                          id: r.id,
                          patch: { status: r.status === 'Active' ? 'Inactive' : 'Active' },
                        }),
                      )
                    }
                  >
                    {r.status === 'Active' ? 'Deactivate' : 'Activate'}
                  </Button>
                ),
              },
            ]}
          />
        </Card>
      </Col>
    </Row>
  )
}
