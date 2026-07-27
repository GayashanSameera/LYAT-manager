import { useState } from 'react'
import { App, Alert, Card, Checkbox, Space, Switch, Table, Tag, Tooltip } from 'antd'
import type { Role, RoleDefinition } from '../../domain/types'
import { useAppDispatch, useAppSelector } from '../../store'
import { rolePermissionToggled } from '../../store/usersSlice'

/**
 * Role / permission matrix. Read-only by design: role creation and permission
 * allocation belong to ATrad, not to Lynear staff (UM-01). The toggle below
 * exists so the prototype can demonstrate what an ATrad change request does.
 */
export default function RolesTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const { roles, permissions, users } = useAppSelector((s) => s.users)
  const actor = useAppSelector((s) => s.session.user)
  const [atradMode, setAtradMode] = useState(false)

  const modules = [...new Set(permissions.map((p) => p.module))]
  const counts = (r: Role) => users.filter((u) => u.roles.includes(r)).length

  return (
    <>
      <Alert
        type="warning"
        showIcon
        style={{ marginBottom: 16 }}
        message="Roles and permissions are ATrad-owned"
        description={
          <Space direction="vertical" size={6}>
            <span>
              Lynear Admin assigns users to roles but cannot invent a role or move a permission —
              that goes to ATrad application support as a formal change request. The same applies
              to the password policy.
            </span>
            <Space size={8}>
              <Switch size="small" checked={atradMode} onChange={setAtradMode} />
              <span style={{ fontSize: 12.5 }}>
                Act as ATrad Support (prototype only — makes the matrix editable)
              </span>
            </Space>
          </Space>
        }
      />

      <Card
        title="Roles"
        style={{ marginBottom: 16 }}
        styles={{ body: { padding: 0 } }}
        extra={<span className="muted" style={{ fontSize: 12.5 }}>{roles.length} roles in {new Set(roles.map((r) => r.category)).size} categories</span>}
      >
        <Table<RoleDefinition>
          rowKey="key"
          size="middle"
          pagination={false}
          dataSource={roles}
          columns={[
            {
              title: 'Role',
              dataIndex: 'key',
              width: 190,
              render: (v, r) => (
                <div>
                  <div style={{ fontWeight: 600 }}>{v}</div>
                  <Tag bordered={false} style={{ fontSize: 11, marginTop: 4 }}>
                    {r.category}
                  </Tag>
                </div>
              ),
            },
            { title: 'What the role is for', dataIndex: 'description' },
            {
              title: 'Users',
              width: 80,
              render: (_, r) => counts(r.key),
            },
            {
              title: 'Permissions',
              width: 110,
              render: (_, r) => `${r.permissions.length} / ${permissions.length}`,
            },
            {
              title: 'Managed by',
              dataIndex: 'managedBy',
              width: 130,
              render: (v) => <Tag color={v === 'ATrad Admin' ? 'purple' : 'blue'}>{v}</Tag>,
            },
          ]}
        />
      </Card>

      <Card title="Permission allocation" styles={{ body: { padding: 0, overflowX: 'auto' } }}>
        <Table
          rowKey="key"
          size="small"
          pagination={false}
          scroll={{ x: 900 }}
          dataSource={modules.flatMap((m) =>
            permissions.filter((p) => p.module === m).map((p) => ({ ...p })),
          )}
          columns={[
            {
              title: 'Permission',
              width: 260,
              fixed: 'left',
              render: (_, p) => (
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{p.label}</div>
                  <span className="mono muted">{p.key}</span>
                </div>
              ),
            },
            {
              title: 'Module',
              dataIndex: 'module',
              width: 150,
              responsive: ['lg'],
              render: (v) => (
                <span className="muted" style={{ fontSize: 12.5 }}>
                  {v}
                </span>
              ),
            },
            ...roles.map((r) => ({
              title: (
                <Tooltip title={r.description}>
                  <span style={{ fontSize: 12 }}>{r.key}</span>
                </Tooltip>
              ),
              key: r.key,
              width: 116,
              align: 'center' as const,
              render: (_: unknown, p: { key: string }) => (
                <Checkbox
                  checked={r.permissions.includes(p.key)}
                  disabled={!atradMode}
                  onChange={() => {
                    dispatch(
                      rolePermissionToggled({
                        role: r.key,
                        permission: p.key,
                        by: `${actor} (as ATrad Support)`,
                      }),
                    )
                    message.success(`${r.key} — ${p.key} updated. Logged as an ATrad change.`)
                  }}
                />
              ),
            })),
          ]}
        />
      </Card>
    </>
  )
}
