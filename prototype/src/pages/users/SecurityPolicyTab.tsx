import { App, Alert, Card, Col, Descriptions, Row, Select, Space, Tag } from 'antd'
import { useAppDispatch, useAppSelector } from '../../store'
import { notificationGroupChanged } from '../../store/usersSlice'
import { Tile } from '../../components/common'

/**
 * Password / MFA / lockout policy. Everything here except the notification
 * group is locked: changing it needs a formal request to ATrad support (UM-23).
 */
export default function SecurityPolicyTab() {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const { policy, users } = useAppSelector((s) => s.users)

  const expiringSoon = users.filter(
    (u) =>
      u.status === 'Active' &&
      new Date(u.passwordExpiresAt).getTime() - Date.now() < 14 * 864e5,
  )

  return (
    <>
      <Alert
        type="warning"
        showIcon
        style={{ marginBottom: 16 }}
        message="Policy changes go to ATrad application support"
        description="Lynear cannot self-toggle password expiry, complexity or MFA. Raise a change request; the values below are what the platform currently enforces."
      />

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} md={6}>
          <Tile label="Minimum length" value={`${policy.minLength} chars`} foot="Upper, lower, number, special" accent="approval" />
        </Col>
        <Col xs={12} md={6}>
          <Tile
            label="Lockout"
            value={policy.lockoutAttempts}
            foot={policy.lockoutRelease === 'indefinite' ? 'Indefinite — admin reset only' : 'Timed release'}
            accent="backend"
          />
        </Col>
        <Col xs={12} md={6}>
          <Tile label="Password expiry" value={`${policy.passwordExpiryDays} days`} foot={`${expiringSoon.length} expiring within 14 days`} accent="screen" />
        </Col>
        <Col xs={12} md={6}>
          <Tile label="MFA" value={policy.mfaMandatory ? 'Mandatory' : 'Optional'} foot="Every user, no exceptions" accent="workflow" />
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={13}>
          <Card title="Enforced controls">
            <Descriptions column={1} size="small" bordered>
              <Descriptions.Item label="Password complexity">
                Minimum {policy.minLength} characters, with
                {policy.requireUpper && ' uppercase,'}
                {policy.requireLower && ' lowercase,'}
                {policy.requireNumber && ' a number,'}
                {policy.requireSpecial && ' a special character'}
              </Descriptions.Item>
              <Descriptions.Item label="First login">
                Mandatory password change, verified by email
              </Descriptions.Item>
              <Descriptions.Item label="Failed logins">
                Account blocked after {policy.lockoutAttempts} consecutive failures —{' '}
                {policy.lockoutRelease === 'indefinite'
                  ? 'no automatic unlock, an administrator must reset the password'
                  : 'released automatically after the lockout window'}
              </Descriptions.Item>
              <Descriptions.Item label="Password reset">
                Identity verification required before a reset is granted
              </Descriptions.Item>
              <Descriptions.Item label="Storage & transport">
                Encrypted at rest and in transit — never plain text
              </Descriptions.Item>
              <Descriptions.Item label="Expiry reminder">
                Email prompt as the {policy.passwordExpiryDays}-day expiry approaches
              </Descriptions.Item>
              <Descriptions.Item label="Inactivity">
                Accounts silent for more than {policy.inactivityFlagDays} days are flagged; an
                admin still decides whether to deactivate
              </Descriptions.Item>
              <Descriptions.Item label="MFA">
                {policy.mfaMandatory ? 'Mandatory for every user' : 'Per-user setting'}
              </Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>

        <Col xs={24} lg={11}>
          <Card title="Change notification group" style={{ marginBottom: 16 }}>
            <p className="muted" style={{ marginTop: 0, fontSize: 13 }}>
              Editing a user sends two emails: one to the affected user with the details, one to
              this group. The group is the only thing on this page a Lynear Admin can change.
            </p>
            <Select
              mode="tags"
              style={{ width: '100%' }}
              value={policy.notificationGroup}
              onChange={(v) => {
                dispatch(notificationGroupChanged(v))
                message.success('Notification group updated')
              }}
              tokenSeparators={[',', ' ']}
            />
          </Card>

          <Card title="Passwords expiring soon" styles={{ body: { padding: expiringSoon.length ? 16 : 24 } }}>
            {expiringSoon.length === 0 ? (
              <span className="muted">Nothing expiring in the next 14 days.</span>
            ) : (
              <Space direction="vertical" size={10} style={{ width: '100%' }}>
                {expiringSoon.map((u) => (
                  <Space key={u.id} style={{ justifyContent: 'space-between', width: '100%' }}>
                    <Space size={8}>
                      <span className="mono" style={{ fontWeight: 600 }}>{u.username}</span>
                      <span className="muted" style={{ fontSize: 12.5 }}>
                        {u.firstName} {u.lastName}
                      </span>
                    </Space>
                    <Tag color="orange" bordered={false}>
                      expires {u.passwordExpiresAt}
                    </Tag>
                  </Space>
                ))}
              </Space>
            )}
          </Card>
        </Col>
      </Row>
    </>
  )
}
