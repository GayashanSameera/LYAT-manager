import { useEffect, useState } from 'react'
import {
  Alert,
  Button,
  Col,
  Drawer,
  Form,
  Input,
  Radio,
  Row,
  Select,
  Space,
  Switch,
  Tag,
} from 'antd'
import { CheckCircleFilled, CloseCircleOutlined } from '@ant-design/icons'
import { ROLES, type AppUser, type Role, type UserStatus } from '../../domain/types'
import { checkPassword, passwordMeetsPolicy } from '../../domain/password'
import { useAppSelector } from '../../store'

export interface UserFormValues {
  username: string
  firstName: string
  lastName: string
  email: string
  mobile: string
  roles: Role[]
  advisorCodes: string[]
  status: UserStatus
  password?: string
  confirm?: string
}

/**
 * Add / Edit User. Mirrors the Lynear admin screen field for field, with the
 * username locked in edit mode (UM-10) and the password policy shown live.
 */
export function UserFormDrawer({
  open,
  user,
  onClose,
  onSubmit,
}: {
  open: boolean
  /** undefined = create mode. */
  user?: AppUser
  onClose: () => void
  onSubmit: (values: UserFormValues, setPassword: boolean) => void
}) {
  const [form] = Form.useForm<UserFormValues>()
  const policy = useAppSelector((s) => s.users.policy)
  const codes = useAppSelector((s) => s.users.advisorCodes)
  const users = useAppSelector((s) => s.users.users)

  const editing = !!user
  const [setPassword, setSetPassword] = useState(!editing)
  const [pw, setPw] = useState('')

  useEffect(() => {
    if (!open) return
    setSetPassword(!editing)
    setPw('')
    form.resetFields()
    form.setFieldsValue(
      user
        ? {
            username: user.username,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            mobile: user.mobile,
            roles: user.roles,
            advisorCodes: user.advisorCodes,
            status: user.status,
          }
        : {
            username: '',
            firstName: '',
            lastName: '',
            email: '',
            mobile: '',
            roles: [],
            advisorCodes: [],
            status: 'Active',
          },
    )
  }, [open, user, editing, form])

  const checks = checkPassword(pw, policy)

  function submit() {
    form.validateFields().then((values) => onSubmit(values, setPassword))
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={560}
      title={editing ? `Edit user — ${user!.username}` : 'Add user'}
      extra={
        <Space>
          <Button onClick={() => form.resetFields()}>Clear</Button>
          <Button type="primary" onClick={submit}>
            {editing ? 'Update' : 'Add'}
          </Button>
        </Space>
      }
    >
      {editing && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="Username cannot be changed"
          description="Every other field is editable. Saving emails the affected user and the configured notification group."
        />
      )}

      <Form form={form} layout="vertical" requiredMark>
        <Form.Item
          name="username"
          label="User name"
          rules={[
            { required: true, message: 'Required' },
            {
              validator: (_, v) =>
                editing || !users.some((u) => u.username === v)
                  ? Promise.resolve()
                  : Promise.reject(new Error('That user name is already taken')),
            },
          ]}
        >
          <Input placeholder="e.g. oliviaf12" disabled={editing} />
        </Form.Item>

        <Row gutter={12}>
          <Col span={12}>
            <Form.Item name="firstName" label="First name" rules={[{ required: true }]}>
              <Input placeholder="Olivia" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="lastName" label="Last name" rules={[{ required: true }]}>
              <Input placeholder="Fernando" />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item
          name="advisorCodes"
          label="Investment Advisor Code"
          extra="Groups a client list under several staff so cover is possible while someone is away. Multiple codes allowed."
        >
          <Select
            mode="multiple"
            allowClear
            placeholder="Select…"
            options={codes
              .filter((c) => c.status === 'Active')
              .map((c) => ({ value: c.id, label: `${c.code} — ${c.name}` }))}
          />
        </Form.Item>

        <Row gutter={12}>
          <Col span={14}>
            <Form.Item
              name="email"
              label="Email address"
              rules={[{ required: true }, { type: 'email' }]}
            >
              <Input placeholder="oliviafernando@lynearwealth.com" />
            </Form.Item>
          </Col>
          <Col span={10}>
            <Form.Item name="mobile" label="Mobile number" rules={[{ required: true }]}>
              <Input placeholder="0777-335566" />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item
          name="roles"
          label="Roles"
          rules={[{ required: true, message: 'Pick at least one role' }]}
          extra="A user may hold several roles and gains the combined permissions of all of them."
        >
          <Select
            mode="multiple"
            placeholder="Select a role"
            options={ROLES.map((r) => ({ value: r, label: r }))}
          />
        </Form.Item>

        {editing && (
          <Form.Item name="status" label="Active status">
            <Radio.Group
              optionType="button"
              buttonStyle="solid"
              options={[
                { value: 'Active', label: 'Active' },
                { value: 'Inactive', label: 'Inactive' },
                { value: 'Blocked', label: 'Blocked' },
              ]}
            />
          </Form.Item>
        )}

        {editing && (
          <Form.Item label="Set a new password">
            <Switch checked={setPassword} onChange={setSetPassword} size="small" />
            <span className="muted" style={{ marginLeft: 10, fontSize: 12.5 }}>
              Forces a change on the user's next login
            </span>
          </Form.Item>
        )}

        {setPassword && (
          <>
            <Form.Item
              name="password"
              label="Password"
              rules={[
                { required: true, message: 'Required' },
                {
                  validator: (_, v) =>
                    passwordMeetsPolicy(v ?? '', policy)
                      ? Promise.resolve()
                      : Promise.reject(new Error('Does not meet the password policy')),
                },
              ]}
            >
              <Input.Password onChange={(e) => setPw(e.target.value)} />
            </Form.Item>

            <div style={{ margin: '-4px 0 16px' }}>
              <Space size={[8, 6]} wrap>
                {checks.map((c) => (
                  <Tag
                    key={c.label}
                    color={c.ok ? 'green' : 'default'}
                    icon={c.ok ? <CheckCircleFilled /> : <CloseCircleOutlined />}
                    bordered={false}
                  >
                    {c.label}
                  </Tag>
                ))}
              </Space>
            </div>

            <Form.Item
              name="confirm"
              label="Confirm password"
              dependencies={['password']}
              rules={[
                { required: true, message: 'Required' },
                ({ getFieldValue }) => ({
                  validator: (_, v) =>
                    !v || getFieldValue('password') === v
                      ? Promise.resolve()
                      : Promise.reject(new Error('Passwords do not match')),
                }),
              ]}
            >
              <Input.Password />
            </Form.Item>
          </>
        )}

        <Alert
          type="warning"
          showIcon
          message="MFA is mandatory"
          description="The account is enrolled in multi-factor authentication at first login — it is not a per-user setting."
        />
      </Form>
    </Drawer>
  )
}
