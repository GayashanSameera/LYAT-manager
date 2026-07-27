import { useMemo, useState } from 'react'
import { Card, DatePicker, Select, Space, Table, Tag } from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import type { UserAuditAction } from '../../domain/types'
import { useAppSelector } from '../../store'
import { Callout } from '../../components/common'

const ACTION_COLOR: Record<UserAuditAction, string> = {
  'User created': 'green',
  'User updated': 'blue',
  'User deactivated': 'default',
  'User activated': 'green',
  'User blocked': 'red',
  'Password reset': 'orange',
  'Role permissions changed': 'purple',
  'Advisor code created': 'cyan',
  'Login failed': 'red',
  'Login succeeded': 'default',
  'MFA enrolled': 'green',
}

/** UM-25 / UM-26 — the activity log, filterable by user and date range. */
export default function UserActivityTab() {
  const { audit, users } = useAppSelector((s) => s.users)
  const [username, setUsername] = useState<string | undefined>()
  const [range, setRange] = useState<[Dayjs | null, Dayjs | null] | null>(null)

  const rows = useMemo(
    () =>
      audit.filter((e) => {
        if (username && e.username !== username) return false
        if (range?.[0] && dayjs(e.at).isBefore(range[0].startOf('day'))) return false
        if (range?.[1] && dayjs(e.at).isAfter(range[1].endOf('day'))) return false
        return true
      }),
    [audit, username, range],
  )

  return (
    <>
      <Callout kind="backend" icon="🗂">
        Every user-management action lands here with an auto-generated id, whoever did it, and a
        description. Nothing on this screen deletes a row — the log is append-only.
      </Callout>

      <Card
        styles={{ body: { padding: 0 } }}
        title={<span className="muted" style={{ fontSize: 13 }}>Row count: {rows.length}</span>}
        extra={
          <Space wrap>
            <Select
              allowClear
              showSearch
              placeholder="Filter by user"
              style={{ width: 220 }}
              value={username}
              onChange={setUsername}
              options={[
                { value: 'ALL', label: 'ALL (system-wide)' },
                ...users.map((u) => ({
                  value: u.username,
                  label: `${u.username} — ${u.firstName} ${u.lastName}`,
                })),
              ]}
            />
            <DatePicker.RangePicker
              value={range}
              onChange={(v) => setRange(v as [Dayjs | null, Dayjs | null] | null)}
            />
          </Space>
        }
      >
        <Table
          rowKey="id"
          size="middle"
          dataSource={rows}
          pagination={{ pageSize: 12, hideOnSinglePage: true }}
          columns={[
            {
              title: 'ID',
              dataIndex: 'id',
              width: 110,
              render: (v) => <span className="mono">{v}</span>,
            },
            {
              title: 'User name',
              dataIndex: 'username',
              width: 140,
              render: (v) =>
                v === 'ALL' ? (
                  <span className="muted">system-wide</span>
                ) : (
                  <span className="mono" style={{ fontWeight: 600 }}>{v}</span>
                ),
            },
            {
              title: 'Action',
              dataIndex: 'action',
              width: 190,
              render: (v: UserAuditAction) => (
                <Tag color={ACTION_COLOR[v] ?? 'default'} bordered={false}>
                  {v}
                </Tag>
              ),
            },
            { title: 'Description', dataIndex: 'description' },
            { title: 'By', dataIndex: 'by', width: 150, responsive: ['lg'] },
            {
              title: 'Date & time',
              dataIndex: 'at',
              width: 150,
              render: (v) => <span className="mono muted">{v}</span>,
            },
          ]}
        />
      </Card>
    </>
  )
}
