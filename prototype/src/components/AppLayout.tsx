import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Avatar,
  Badge,
  Button,
  Dropdown,
  Layout,
  Menu,
  Select,
  Space,
  Switch,
  Tooltip,
  Typography,
} from 'antd'
import {
  AppstoreOutlined,
  AuditOutlined,
  BankOutlined,
  BellOutlined,
  BarChartOutlined,
  CheckSquareOutlined,
  DashboardOutlined,
  DatabaseOutlined,
  FileSearchOutlined,
  FundOutlined,
  GoldOutlined,
  MailOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  PieChartOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  SettingOutlined,
  ShoppingOutlined,
  SolutionOutlined,
  TeamOutlined,
  UserOutlined,
  UsergroupAddOutlined,
  WalletOutlined,
} from '@ant-design/icons'
import type { ReactNode } from 'react'
import { ROLES, type Role } from '../domain/types'
import { resetDemoData, useAppDispatch, useAppSelector } from '../store'
import { annotationsToggled, roleChanged } from '../store/sessionSlice'

const { Sider, Header, Content } = Layout

/**
 * Nav follows the build specification's module map (§1.1) and, within client
 * onboarding, the mandatory sequence of §7.2 — the BRD is explicit that "the
 * implementation will follow the sequence outlined in the menu list located in
 * the side panel", even though the wireframes are not ordered that way.
 */
const NAV = [
  {
    key: 'g-home',
    label: 'Overview',
    items: [{ key: '/', icon: <DashboardOutlined />, label: 'Dashboard' }],
  },
  {
    key: 'g-onboarding',
    label: 'M4 · Client onboarding',
    items: [
      { key: '/clients', icon: <TeamOutlined />, label: '1. Clients & registration' },
      { key: '/accounts', icon: <BankOutlined />, label: '2. Custodian / CDS / GSEC' },
      { key: '/strategies', icon: <SolutionOutlined />, label: '3. Strategies' },
      { key: '/portfolios', icon: <FundOutlined />, label: '4. Portfolios' },
    ],
  },
  {
    key: 'g-approval',
    label: 'M3 · Approvals',
    items: [{ key: '/approvals', icon: <CheckSquareOutlined />, label: 'Approval Queue' }],
  },
  {
    key: 'g-efo',
    label: 'M6 · Equity front office',
    items: [
      { key: '/equity/allocation', icon: <PieChartOutlined />, label: 'Asset & Target Allocation' },
      { key: '/equity/compliance', icon: <SafetyCertificateOutlined />, label: 'Pre-Trade Compliance' },
      { key: '/equity/deals', icon: <ShoppingOutlined />, label: 'Equity Deal Entry' },
      { key: '/equity/block', icon: <MailOutlined />, label: 'Broker Instructions' },
      { key: '/equity/operations', icon: <SettingOutlined />, label: 'Market Data & Day End' },
    ],
  },
  {
    key: 'g-ebo',
    label: 'M7 / M14 · Equity back office',
    items: [
      { key: '/equity/backoffice', icon: <FileSearchOutlined />, label: 'TTR, Recon & Rolling' },
    ],
  },
  {
    key: 'g-fi',
    label: 'M8–M13 · Fixed income',
    items: [
      { key: '/fi/desk', icon: <BankOutlined />, label: 'Repo, Treasury & Deposits' },
      { key: '/fi/instruments', icon: <GoldOutlined />, label: 'Debentures, UT & Savings' },
      { key: '/cash', icon: <WalletOutlined />, label: 'Cash Transfer' },
    ],
  },
  {
    key: 'g-admin',
    label: 'M1 / M2 · Administration',
    items: [
      { key: '/master-data', icon: <DatabaseOutlined />, label: 'Master Data' },
      { key: '/users', icon: <UsergroupAddOutlined />, label: 'User Management' },
    ],
  },
  {
    key: 'g-output',
    label: 'M15 · Output',
    items: [
      { key: '/reporting', icon: <BarChartOutlined />, label: 'Reporting' },
      { key: '/audit', icon: <AuditOutlined />, label: 'Activity & Audit' },
    ],
  },
]

export function AppLayout({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const { role, user, showAnnotations } = useAppSelector((s) => s.session)
  const approvals = useAppSelector((s) => s.approvals.requests)

  const portfolios = useAppSelector((s) => s.portfolios)
  const clients = useAppSelector((s) => s.clients)
  const advisorCodes = useAppSelector((s) => s.users.advisorCodes)

  /**
   * Dashboard notifications. Approvers are told what is waiting rather than
   * having to go and look — CO-34 asks for this explicitly on portfolio
   * creation, and the same mechanism carries every other queue item.
   */
  const notifications = useMemo(() => {
    const items: { id: string; icon: string; title: string; detail: string; to: string }[] = []

    approvals
      .filter((a) => a.status === 'Pending' && a.decisions[a.currentLevel]?.approverRole === role)
      .forEach((a) =>
        items.push({
          id: a.id,
          icon: '⚖',
          title: `${a.id} needs your approval`,
          detail: `${a.entityLabel} · raised by ${a.requestedBy}`,
          to: '/approvals',
        }),
      )

    if (role === 'Portfolio Manager') {
      portfolios
        .filter((p) => p.status === 'Draft' && p.portfolioManagerId)
        .forEach((p) =>
          items.push({
            id: `pf-${p.id}`,
            icon: '📁',
            title: `${p.code} is tagged to you and not yet activated`,
            detail: `${clients.find((c) => c.id === p.clientId)?.legalName} · ${
              advisorCodes.find((a) => a.id === p.portfolioManagerId)?.code ?? ''
            }`,
            to: '/portfolios',
          }),
        )
    }

    if (role === 'Compliance' || role === 'Front Office') {
      clients
        .filter((c) => c.documents.some((d) => d.status === 'Missing' || d.status === 'Expired'))
        .forEach((c) =>
          items.push({
            id: `doc-${c.id}`,
            icon: '📄',
            title: `${c.legalName} has outstanding documents`,
            detail: `${c.documents.filter((d) => d.status !== 'Received').length} missing or expired`,
            to: `/clients/${c.id}`,
          }),
        )
    }

    return items
  }, [approvals, role, portfolios, clients, advisorCodes])

  const pending = useMemo(
    () =>
      approvals.filter(
        (a) => a.status === 'Pending' && a.decisions[a.currentLevel]?.approverRole === role,
      ).length,
    [approvals, role],
  )

  const selected = useMemo(() => {
    const all = NAV.flatMap((g) => g.items.map((i) => i.key))
    const match = all
      .filter((k) => k !== '/' && location.pathname.startsWith(k))
      .sort((a, b) => b.length - a.length)[0]
    return [match ?? (location.pathname === '/' ? '/' : '/clients')]
  }, [location.pathname])

  const menuItems = NAV.map((g) => ({
    key: g.key,
    type: 'group' as const,
    label: g.label,
    children: g.items.map((i) => ({
      key: i.key,
      icon: i.icon,
      label:
        i.key === '/approvals' ? (
          <Space>
            {i.label}
            {pending > 0 && <Badge count={pending} size="small" color="#CE970A" />}
          </Space>
        ) : (
          i.label
        ),
    })),
  }))

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        trigger={null}
        width={244}
        breakpoint="lg"
        onBreakpoint={(broken) => setCollapsed(broken)}
      >
        <div className="app-logo">
          <span className="mark">L</span>
          {!collapsed && (
            <span className="word">
              Lynear
              <small>Wealth back office</small>
            </span>
          )}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={selected}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
          style={{ borderInlineEnd: 'none', paddingBottom: 24 }}
        />
      </Sider>

      <Layout>
        <Header
          style={{
            padding: '0 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid #EDEBE4',
            position: 'sticky',
            top: 0,
            zIndex: 20,
          }}
        >
          <Space size={14}>
            <Button
              type="text"
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setCollapsed(!collapsed)}
            />
            <Typography.Text type="secondary" style={{ fontSize: 12.5 }}>
              ATrad Wealth prototype · prefilled demo data · no backend
            </Typography.Text>
          </Space>

          <Space size={14} wrap>
            <Tooltip title="Shows the workflow / screen / backend annotations on each page">
              <Space size={6}>
                <AppstoreOutlined style={{ color: '#9A8F78' }} />
                <Switch
                  size="small"
                  checked={showAnnotations}
                  onChange={() => dispatch(annotationsToggled())}
                />
              </Space>
            </Tooltip>

            <Dropdown
              trigger={['click']}
              popupRender={() => (
                <div
                  style={{
                    background: '#fff',
                    borderRadius: 12,
                    border: '1px solid #E8DCBC',
                    boxShadow: '0 8px 28px rgba(28,23,16,.14)',
                    width: 380,
                    maxHeight: 420,
                    overflowY: 'auto',
                    padding: 8,
                  }}
                >
                  <div className="section-title" style={{ padding: '4px 8px' }}>
                    Notifications for {role}
                  </div>
                  {notifications.length === 0 ? (
                    <div className="muted" style={{ padding: 12, fontSize: 13 }}>
                      Nothing needs you right now.
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        className="clickable"
                        onClick={() => navigate(n.to)}
                        style={{
                          padding: '9px 10px',
                          borderRadius: 9,
                          display: 'flex',
                          gap: 10,
                          alignItems: 'flex-start',
                        }}
                      >
                        <span style={{ fontSize: 15, lineHeight: 1.2 }}>{n.icon}</span>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 600 }}>{n.title}</div>
                          <div className="muted" style={{ fontSize: 12 }}>{n.detail}</div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            >
              <Badge count={notifications.length} size="small" color="#CE970A" offset={[-2, 4]}>
                <Button type="text" icon={<BellOutlined />} />
              </Badge>
            </Dropdown>

            <Tooltip title="Approval routing follows the active role">
              <Select<Role>
                value={role}
                onChange={(r) => dispatch(roleChanged(r))}
                style={{ width: 178 }}
                options={ROLES.map((r) => ({ value: r, label: r }))}
              />
            </Tooltip>

            <Dropdown
              menu={{
                items: [
                  { key: 'u', label: user, disabled: true },
                  { type: 'divider' },
                  {
                    key: 'reset',
                    icon: <ReloadOutlined />,
                    label: 'Reset demo data',
                    onClick: resetDemoData,
                  },
                ],
              }}
            >
              <Space className="clickable">
                <Avatar size={32} style={{ background: '#AF9C65' }} icon={<UserOutlined />} />
                <span style={{ fontWeight: 600, fontSize: 13 }}>{user}</span>
              </Space>
            </Dropdown>
          </Space>
        </Header>

        <Content>
          <div className="page">{children}</div>
        </Content>
      </Layout>
    </Layout>
  )
}

export function NavLinkButton({ to, children }: { to: string; children: ReactNode }) {
  return <Link to={to}>{children}</Link>
}
