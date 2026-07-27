import { useMemo, useState } from 'react'
import {
  App,
  Button,
  Card,
  Col,
  Input,
  Popconfirm,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
} from 'antd'
import {
  EditOutlined,
  KeyOutlined,
  LockOutlined,
  PlusOutlined,
  UnlockOutlined,
  WarningOutlined,
} from '@ant-design/icons'
import type { AppUser, Role, UserStatus } from '../../domain/types'
import { useAppDispatch, useAppSelector } from '../../store'
import { submitForApproval } from '../../store/approvalsSlice'
import {
  loginFailureSimulated,
  passwordReset,
  userAdded,
  userPatched,
  userStatusChanged,
} from '../../store/usersSlice'
import { activityLogged } from '../../store/entitiesSlice'
import { Callout, StatusTag, Tile } from '../../components/common'
import { UserFormDrawer, type UserFormValues } from './UserFormDrawer'

/** Changing any of these needs a checker; everything else saves straight away. */
const SENSITIVE: (keyof AppUser)[] = ['roles', 'advisorCodes', 'status']

export default function UsersTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const { role, user: actor } = useAppSelector((s) => s.session)
  const { users, advisorCodes, policy } = useAppSelector((s) => s.users)

  const [query, setQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<Role | undefined>()
  const [statusFilter, setStatusFilter] = useState<UserStatus | undefined>()
  const [drawer, setDrawer] = useState<{ open: boolean; user?: AppUser }>({ open: false })

  const codeLabel = (id: string) => advisorCodes.find((c) => c.id === id)?.code ?? id

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return users.filter((u) => {
      if (roleFilter && !u.roles.includes(roleFilter)) return false
      if (statusFilter && u.status !== statusFilter) return false
      if (!q) return true
      return [u.username, u.firstName, u.lastName, u.email, u.mobile]
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [users, query, roleFilter, statusFilter])

  /** UM-11: every change notifies the user and the configured group. */
  function notifyEmails(username: string) {
    message.info(
      `Notification emails queued — ${username} and ${policy.notificationGroup.join(', ')}`,
    )
  }

  function handleSubmit(v: UserFormValues, setPassword: boolean) {
    const editing = drawer.user
    const ceoBypass = role === 'CEO / Director'

    if (!editing) {
      const id = `U-${String(Math.floor(Math.random() * 900 + 100))}`
      const today = new Date().toISOString().slice(0, 10)
      const created: AppUser = {
        id,
        username: v.username,
        firstName: v.firstName,
        lastName: v.lastName,
        email: v.email,
        mobile: v.mobile,
        roles: v.roles,
        advisorCodes: v.advisorCodes ?? [],
        // The account exists but cannot sign in until the checker releases it.
        status: ceoBypass ? 'Active' : 'Inactive',
        mfaEnrolled: false,
        mustChangePassword: true,
        failedAttempts: 0,
        passwordSetAt: today,
        passwordExpiresAt: new Date(Date.now() + policy.passwordExpiryDays * 864e5)
          .toISOString()
          .slice(0, 10),
        createdBy: actor,
        createdAt: today,
        pendingChange: !ceoBypass,
      }
      dispatch(userAdded(created, actor))

      if (ceoBypass) {
        message.success(
          `${v.username} created and activated — CEO / Director does not go through the user-creation checker.`,
        )
      } else {
        const result = dispatch(
          submitForApproval(
            {
              entity: 'User',
              entityId: id,
              entityLabel: `User — ${v.username} (${v.firstName} ${v.lastName})`,
              action: 'CREATE',
              payload: { status: 'Active', roles: v.roles, advisorCodes: v.advisorCodes ?? [] },
              source: 'User Management screen',
              sourceKind: 'screen',
              changedFields: ['roles', 'status', 'advisorCodes'],
            },
            { name: actor, role },
          ),
        )
        message.info(
          `${v.username} created as Inactive. ${result.approvalId} routed to ${
            result.rule?.approverRoles.join(' then ') ?? 'nobody — auto-approved'
          }.`,
        )
      }
      notifyEmails(v.username)
      setDrawer({ open: false })
      return
    }

    // ---- edit -------------------------------------------------------------
    const changed = (
      ['firstName', 'lastName', 'email', 'mobile', 'roles', 'advisorCodes', 'status'] as const
    ).filter((k) => JSON.stringify(editing[k]) !== JSON.stringify(v[k]))
    const sensitive = changed.filter((k) => SENSITIVE.includes(k))
    const plain = changed.filter((k) => !SENSITIVE.includes(k))

    if (plain.length) {
      dispatch(
        userPatched({
          id: editing.id,
          patch: Object.fromEntries(plain.map((k) => [k, v[k]])) as Partial<AppUser>,
          by: actor,
          note: `Fields changed: ${plain.join(', ')}`,
        }),
      )
    }

    if (setPassword && v.password) {
      dispatch(passwordReset({ id: editing.id, by: actor, days: policy.passwordExpiryDays }))
    }

    if (sensitive.length) {
      if (role === 'CEO / Director') {
        dispatch(
          userPatched({
            id: editing.id,
            patch: Object.fromEntries(sensitive.map((k) => [k, v[k]])) as Partial<AppUser>,
            by: actor,
            note: `${sensitive.join(', ')} changed by CEO / Director — checker bypassed`,
          }),
        )
        message.success('Saved. CEO / Director bypasses the user-change checker.')
      } else {
        dispatch(userPatched({ id: editing.id, patch: { pendingChange: true }, by: actor, note: 'Change staged for approval' }))
        const result = dispatch(
          submitForApproval(
            {
              entity: 'User',
              entityId: editing.id,
              entityLabel: `User — ${editing.username}`,
              action: 'UPDATE',
              payload: Object.fromEntries(sensitive.map((k) => [k, v[k]])),
              before: Object.fromEntries(sensitive.map((k) => [k, editing[k]])),
              source: 'User Management screen',
              sourceKind: 'screen',
              changedFields: sensitive as string[],
            },
            { name: actor, role },
          ),
        )
        message.info(
          `${result.approvalId} raised — ${sensitive.join(', ')} stays on the old value until approved.`,
        )
      }
    } else if (plain.length || setPassword) {
      message.success('Saved — no rule matched, applied immediately and audited.')
    } else {
      message.info('Nothing changed.')
    }

    notifyEmails(editing.username)
    setDrawer({ open: false })
  }

  function setStatus(u: AppUser, status: UserStatus) {
    dispatch(userStatusChanged({ id: u.id, status, by: actor }))
    dispatch(
      activityLogged({
        actor,
        role,
        kind: 'screen',
        source: 'User Management screen',
        text: `${u.username} set to ${status}`,
        entityId: u.id,
      }),
    )
    notifyEmails(u.username)
  }

  const stale = users.filter(
    (u) =>
      u.status === 'Active' &&
      u.lastLoginAt &&
      Date.now() - new Date(u.lastLoginAt.replace(' ', 'T')).getTime() >
        policy.inactivityFlagDays * 864e5,
  )

  return (
    <>
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} md={6}>
          <Tile label="Users" value={users.length} foot={`${users.filter((u) => u.status === 'Active').length} active`} accent="screen" />
        </Col>
        <Col xs={12} md={6}>
          <Tile
            label="Blocked"
            value={users.filter((u) => u.status === 'Blocked').length}
            foot={`${policy.lockoutAttempts} failed logins locks indefinitely`}
            accent="approval"
          />
        </Col>
        <Col xs={12} md={6}>
          <Tile
            label="MFA outstanding"
            value={users.filter((u) => !u.mfaEnrolled).length}
            foot="Enrolled at first login — mandatory"
            accent="backend"
          />
        </Col>
        <Col xs={12} md={6}>
          <Tile
            label="Awaiting checker"
            value={users.filter((u) => u.pendingChange).length}
            foot="Role or status changes parked in the queue"
            accent="workflow"
          />
        </Col>
      </Row>

      <Callout kind="screen" icon="🖥">
        User creation is a <strong>screen</strong>, not a workflow — one admin, one sitting. It
        still raises an approval, because a new login is a maker-checker event. The account is
        created <em>Inactive</em> and the checker's approval is what flips it to Active. A
        CEO / Director doing the same thing bypasses that gate.
      </Callout>

      {stale.length > 0 && (
        <div className="callout callout-backend" style={{ marginBottom: 16 }}>
          <span className="ico">
            <WarningOutlined />
          </span>
          <div>
            {stale.length} account{stale.length > 1 ? 's have' : ' has'} not logged in for more than{' '}
            {policy.inactivityFlagDays} days ({stale.map((u) => u.username).join(', ')}). The system
            only flags them — an admin still decides whether to deactivate.
          </div>
        </div>
      )}

      <Card
        styles={{ body: { padding: 0 } }}
        title={<span className="muted" style={{ fontSize: 13 }}>Row count: {rows.length}</span>}
        extra={
          <Space wrap>
            <Input.Search
              allowClear
              placeholder="Search name, user name or email"
              style={{ width: 260 }}
              onChange={(e) => setQuery(e.target.value)}
            />
            <Select
              allowClear
              placeholder="Role"
              style={{ width: 170 }}
              value={roleFilter}
              onChange={setRoleFilter}
              options={[...new Set(users.flatMap((u) => u.roles))].map((r) => ({
                value: r,
                label: r,
              }))}
            />
            <Select
              allowClear
              placeholder="Status"
              style={{ width: 140 }}
              value={statusFilter}
              onChange={setStatusFilter}
              options={['Active', 'Inactive', 'Blocked'].map((s) => ({ value: s, label: s }))}
            />
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setDrawer({ open: true })}>
              Add user
            </Button>
          </Space>
        }
      >
        <Table
          rowKey="id"
          dataSource={rows}
          size="middle"
          pagination={{ pageSize: 8, hideOnSinglePage: true }}
          columns={[
            {
              title: 'Advisor code',
              dataIndex: 'advisorCodes',
              width: 150,
              render: (v: string[]) =>
                v.length ? (
                  <Space size={4} wrap>
                    {v.map((c) => (
                      <Tag key={c} bordered={false} className="mono">
                        {codeLabel(c)}
                      </Tag>
                    ))}
                  </Space>
                ) : (
                  <span className="muted">—</span>
                ),
            },
            {
              title: 'User name',
              dataIndex: 'username',
              width: 150,
              render: (v, r) => (
                <div>
                  <span className="mono" style={{ fontWeight: 600 }}>{v}</span>
                  {r.pendingChange && (
                    <div>
                      <Tag color="purple" bordered={false} style={{ fontSize: 11 }}>
                        awaiting checker
                      </Tag>
                    </div>
                  )}
                </div>
              ),
            },
            {
              title: 'Name',
              render: (_, r) => (
                <div>
                  <div style={{ fontWeight: 600 }}>
                    {r.firstName} {r.lastName}
                  </div>
                  <span className="muted" style={{ fontSize: 12 }}>{r.email}</span>
                </div>
              ),
            },
            { title: 'Mobile', dataIndex: 'mobile', width: 130, responsive: ['lg'] },
            {
              title: 'Roles',
              dataIndex: 'roles',
              width: 210,
              render: (v: Role[]) => (
                <Space size={4} wrap>
                  {v.map((r) => (
                    <Tag key={r} bordered={false}>
                      {r}
                    </Tag>
                  ))}
                </Space>
              ),
            },
            {
              title: 'Security',
              width: 150,
              responsive: ['xl'],
              render: (_, r) => (
                <Space direction="vertical" size={2}>
                  <span style={{ fontSize: 12 }}>
                    {r.mfaEnrolled ? '🔐 MFA enrolled' : '⚠ MFA pending'}
                  </span>
                  <span className="muted" style={{ fontSize: 11.5 }}>
                    {r.failedAttempts > 0
                      ? `${r.failedAttempts}/${policy.lockoutAttempts} failed logins`
                      : `Password expires ${r.passwordExpiresAt}`}
                  </span>
                </Space>
              ),
            },
            {
              title: 'Status',
              dataIndex: 'status',
              width: 100,
              render: (v) => <StatusTag status={v} />,
            },
            {
              title: 'Action',
              width: 150,
              render: (_, r) => (
                <Space size={4}>
                  <Tooltip title="Edit user">
                    <Button
                      size="small"
                      icon={<EditOutlined />}
                      onClick={() => setDrawer({ open: true, user: r })}
                    />
                  </Tooltip>

                  {r.status === 'Active' ? (
                    <Popconfirm
                      title="Deactivate this user?"
                      description="They keep their history but cannot sign in."
                      okText="Deactivate"
                      onConfirm={() => setStatus(r, 'Inactive')}
                    >
                      <Tooltip title="Deactivate">
                        <Button size="small" danger icon={<LockOutlined />} />
                      </Tooltip>
                    </Popconfirm>
                  ) : (
                    <Popconfirm
                      title="Activate this user?"
                      description={
                        r.status === 'Blocked'
                          ? 'A blocked account also needs a password reset to sign in.'
                          : 'They will be able to sign in again.'
                      }
                      okText="Activate"
                      onConfirm={() => setStatus(r, 'Active')}
                    >
                      <Tooltip title="Activate">
                        <Button size="small" icon={<UnlockOutlined />} />
                      </Tooltip>
                    </Popconfirm>
                  )}

                  <Popconfirm
                    title="Reset password?"
                    description="Issues a temporary password after identity verification. The user must change it at next login."
                    okText="Reset"
                    onConfirm={() => {
                      dispatch(
                        passwordReset({
                          id: r.id,
                          by: actor,
                          days: policy.passwordExpiryDays,
                        }),
                      )
                      message.success(`Temporary password issued to ${r.email}`)
                    }}
                  >
                    <Tooltip title="Reset password / unlock">
                      <Button size="small" icon={<KeyOutlined />} />
                    </Tooltip>
                  </Popconfirm>

                  {r.status === 'Active' && (
                    <Tooltip title="Simulate a failed login — shows the lockout counter">
                      <Button
                        size="small"
                        type="text"
                        onClick={() => dispatch(loginFailureSimulated({ id: r.id }))}
                      >
                        ✕
                      </Button>
                    </Tooltip>
                  )}
                </Space>
              ),
            },
          ]}
        />
      </Card>

      <UserFormDrawer
        open={drawer.open}
        user={drawer.user}
        onClose={() => setDrawer({ open: false })}
        onSubmit={handleSubmit}
      />
    </>
  )
}
