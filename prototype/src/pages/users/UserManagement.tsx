import { useState } from 'react'
import { Tabs, Tag } from 'antd'
import { PageHead } from '../../components/common'
import { useAppSelector } from '../../store'
import UsersTab from './UsersTab'
import RolesTab from './RolesTab'
import AdvisorCodesTab from './AdvisorCodesTab'
import SecurityPolicyTab from './SecurityPolicyTab'
import UserActivityTab from './UserActivityTab'

export default function UserManagement() {
  const [tab, setTab] = useState('users')
  const { users, roles, advisorCodes } = useAppSelector((s) => s.users)

  return (
    <>
      <PageHead
        title="User Management"
        kind="screen"
        subtitle="One unified login and permission system for the whole platform, replacing the split between Excel, the intranet app and Acuity. Lynear Admin owns users, advisor codes and dropdown lists; ATrad owns roles, permissions and the password policy."
        tags={
          <>
            <Tag bordered={false}>{users.length} users</Tag>
            <Tag bordered={false}>{roles.length} roles</Tag>
            <Tag bordered={false}>{advisorCodes.length} advisor codes</Tag>
          </>
        }
      />

      <Tabs
        activeKey={tab}
        onChange={setTab}
        destroyOnHidden
        items={[
          { key: 'users', label: 'Users', children: <UsersTab /> },
          { key: 'roles', label: 'Roles & permissions', children: <RolesTab /> },
          { key: 'codes', label: 'Investment Advisor Codes', children: <AdvisorCodesTab /> },
          { key: 'security', label: 'Security policy', children: <SecurityPolicyTab /> },
          { key: 'log', label: 'Activity log', children: <UserActivityTab /> },
        ]}
      />
    </>
  )
}
