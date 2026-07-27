import { useState } from 'react'
import {
  Alert,
  App,
  Button,
  Card,
  Checkbox,
  Col,
  DatePicker,
  Divider,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Space,
  Table,
  Tag,
} from 'antd'
import { PlusOutlined, SaveOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import type {
  BeneficialOwner,
  Client,
  Director,
  JointHolder,
  PassportRecord,
} from '../../domain/types'
import { SOURCES_OF_WEALTH } from '../../domain/types'
import { useAppDispatch, useAppSelector } from '../../store'
import { submitForApproval } from '../../store/approvalsSlice'
import { clientPatched } from '../../store/entitiesSlice'
import { Callout } from '../../components/common'

/**
 * SC-08 / SC-09 / SC-10 — Client Registration for Individual, Corporate and
 * Joint clients. Everything the BRD lists is captured here; which blocks appear
 * follows the client type. Saving raises a maker-checker approval (CO-09, R-20):
 * the person editing is never the person who releases the change.
 */
export default function ClientRegistration({ client }: { client: Client }) {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const { role, user } = useAppSelector((s) => s.session)
  const [form] = Form.useForm()

  const [holders, setHolders] = useState<JointHolder[]>(client.jointHolders)
  const [directors, setDirectors] = useState<Director[]>(client.directors)
  const [owners, setOwners] = useState<BeneficialOwner[]>(client.beneficialOwners)
  const [newPassport, setNewPassport] = useState('')

  const isCorporate = client.clientType === 'Corporate'
  const isJoint = client.clientType === 'Joint'

  function save() {
    form.validateFields().then((v) => {
      const patch: Partial<Client> = {
        prefix: v.prefix,
        firstName: v.firstName,
        middleName: v.middleName,
        lastName: v.lastName,
        otherNames: v.otherNames,
        legalName: v.legalName,
        dob: v.dob ? dayjs(v.dob).format('YYYY-MM-DD') : undefined,
        placeOfBirth: v.placeOfBirth,
        occupation: v.occupation,
        employer: v.employer,
        emails: (v.emails ?? []) as string[],
        phones: (v.phones ?? []) as string[],
        email: (v.emails ?? [])[0] ?? client.email,
        phone: (v.phones ?? [])[0] ?? client.phone,
        nic: v.nic,
        address: v.address,
        correspondenceAddress: v.correspondenceAddress,
        citizenship: v.citizenship,
        countryOfResidence: v.countryOfResidence,
        mothersMaidenName: v.mothersMaidenName,
        tin: v.tin,
        fatcaLiable: !!v.fatcaLiable,
        kycSignedDate: v.kycSignedDate ? dayjs(v.kycSignedDate).format('YYYY-MM-DD') : undefined,
        // CO-23: source of wealth does not apply to corporates.
        sourceOfWealth: isCorporate ? [] : ((v.sourceOfWealth ?? []) as string[]),
        pep: !!v.pep,
        investmentObjective: v.investmentObjective,
        liquidityNeeds: v.liquidityNeeds,
        clientStatus: v.clientStatus,
        investmentStartDate: v.investmentStartDate
          ? dayjs(v.investmentStartDate).format('YYYY-MM-DD')
          : client.investmentStartDate,
        jointHolders: holders,
        directors,
        beneficialOwners: owners,
      }

      // CO-09 / R-20: identity-bearing changes are staged for a checker; the
      // rest apply immediately and are still audited.
      const result = dispatch(
        submitForApproval(
          {
            entity: 'ClientRegistration',
            entityId: client.id,
            entityLabel: `Client registration — ${client.legalName}`,
            action: 'UPDATE',
            payload: patch as Record<string, unknown>,
            before: {
              legalName: client.legalName,
              nic: client.nic,
              address: client.address,
              clientStatus: client.clientStatus,
            },
            source: 'Client Registration screen',
            sourceKind: 'screen',
            changedFields: Object.keys(patch),
          },
          { name: user, role },
        ),
      )
      if (result.autoApproved) {
        // CO-06 / CO-24: keep the old value of every field that moved.
        const at = new Date().toISOString().slice(0, 16).replace('T', ' ')
        const entries = (Object.keys(patch) as (keyof Client)[])
          .filter((k) => JSON.stringify(client[k]) !== JSON.stringify(patch[k]))
          .map((k) => ({
            at,
            by: user,
            field: String(k),
            from: fmt(client[k]),
            to: fmt(patch[k]),
          }))
        dispatch(
          clientPatched({
            id: client.id,
            patch: { ...patch, changeLog: [...client.changeLog, ...entries] },
          }),
        )
        message.success(
          entries.length
            ? `Saved — ${entries.length} field(s) changed and the previous values retained`
            : 'Saved — nothing changed',
        )
      } else {
        message.info(
          `${result.approvalId} raised to ${result.rule?.approverRoles.join(' then ')}. The live record keeps its current values until approved.`,
        )
      }
    })
  }

  /** CO-19: renewing a passport supersedes the old one, it never overwrites it. */
  function renewPassport() {
    if (!newPassport.trim()) return
    const superseded: PassportRecord[] = client.passport
      ? [
          ...client.passportHistory,
          { ...client.passport, supersededOn: dayjs().format('YYYY-MM-DD') },
        ]
      : client.passportHistory
    dispatch(
      clientPatched({
        id: client.id,
        patch: {
          passport: {
            number: newPassport.trim(),
            issuedOn: dayjs().format('YYYY-MM-DD'),
            expiresOn: dayjs().add(10, 'year').format('YYYY-MM-DD'),
          },
          passportHistory: superseded,
        },
      }),
    )
    setNewPassport('')
    message.success('Passport recorded — the previous number is retained in history')
  }

  return (
    <>
      <Callout kind="screen" icon="🪪">
        Client information is maker-checker controlled: whoever edits this form cannot be the
        person who approves it. Identity fields stay on their old values until a checker
        releases the change.
      </Callout>

      <Form
        form={form}
        layout="vertical"
        size="small"
        initialValues={{
          ...client,
          dob: client.dob ? dayjs(client.dob) : undefined,
          kycSignedDate: client.kycSignedDate ? dayjs(client.kycSignedDate) : undefined,
          investmentStartDate: client.investmentStartDate
            ? dayjs(client.investmentStartDate)
            : undefined,
        }}
      >
        <Card size="small" title="Identity" style={{ marginBottom: 16 }}>
          <Row gutter={12}>
            <Col xs={24} md={4}>
              <Form.Item label="Client type">
                <Input value={client.clientType} disabled />
              </Form.Item>
            </Col>
            <Col xs={24} md={5}>
              <Form.Item label="Client Code">
                <Input value={client.clientCode} disabled />
              </Form.Item>
            </Col>
            <Col xs={24} md={5}>
              <Form.Item label={`Client ID (${client.clientIdType})`}>
                <Input value={client.clientId} disabled />
              </Form.Item>
            </Col>
            <Col xs={24} md={5}>
              <Form.Item name="clientStatus" label="Client status">
                <Select
                  options={['Prospect', 'Pending', 'Confirmed', 'Exited'].map((v) => ({
                    value: v,
                    label: v,
                  }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={5}>
              <Form.Item label="Client creation date">
                <Input value={client.creationDate ?? '—'} disabled />
              </Form.Item>
            </Col>

            {!isCorporate && (
              <>
                <Col xs={12} md={3}>
                  <Form.Item name="prefix" label="Prefix">
                    <Select
                      allowClear
                      options={['Mr', 'Mrs', 'Ms', 'Dr', 'Rev'].map((v) => ({ value: v, label: v }))}
                    />
                  </Form.Item>
                </Col>
                <Col xs={12} md={5}>
                  <Form.Item name="firstName" label="First name">
                    <Input />
                  </Form.Item>
                </Col>
                <Col xs={12} md={5}>
                  <Form.Item name="middleName" label="Middle name">
                    <Input />
                  </Form.Item>
                </Col>
                <Col xs={12} md={5}>
                  <Form.Item name="lastName" label="Last name">
                    <Input />
                  </Form.Item>
                </Col>
                <Col xs={12} md={6}>
                  <Form.Item name="otherNames" label="Other names">
                    <Input />
                  </Form.Item>
                </Col>
              </>
            )}

            <Col span={24}>
              <Form.Item name="legalName" label="Full / legal name" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </Col>
          </Row>
        </Card>

        {!isCorporate && (
          <Card size="small" title="Personal details" style={{ marginBottom: 16 }}>
            <Row gutter={12}>
              <Col xs={12} md={5}>
                <Form.Item name="dob" label="Date of birth">
                  <DatePicker style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={12} md={5}>
                <Form.Item name="placeOfBirth" label="Place of birth">
                  <Input />
                </Form.Item>
              </Col>
              <Col xs={12} md={7}>
                <Form.Item name="occupation" label="Occupation">
                  <Input />
                </Form.Item>
              </Col>
              <Col xs={12} md={7}>
                <Form.Item name="employer" label="Employer / company">
                  <Input />
                </Form.Item>
              </Col>
              <Col xs={12} md={6}>
                <Form.Item name="nic" label="NIC">
                  <Input />
                </Form.Item>
              </Col>
              <Col xs={12} md={6}>
                <Form.Item name="citizenship" label="Citizenship">
                  <Input />
                </Form.Item>
              </Col>
              <Col xs={12} md={6}>
                <Form.Item name="countryOfResidence" label="Country of residence">
                  <Input />
                </Form.Item>
              </Col>
              <Col xs={12} md={6}>
                <Form.Item name="mothersMaidenName" label="Mother's maiden name">
                  <Input />
                </Form.Item>
              </Col>
            </Row>

            <Divider style={{ margin: '4px 0 12px' }} />
            <div className="section-title">Passport — renewals never overwrite (CO-19)</div>
            <Space wrap align="end" style={{ marginBottom: 10 }}>
              <div>
                <div className="muted" style={{ fontSize: 12 }}>Current passport</div>
                <strong className="mono">{client.passport?.number ?? '—'}</strong>
                {client.passport?.expiresOn && (
                  <span className="muted" style={{ fontSize: 12 }}>
                    {' '}· expires {client.passport.expiresOn}
                  </span>
                )}
              </div>
              <Input
                placeholder="New passport number"
                value={newPassport}
                onChange={(e) => setNewPassport(e.target.value)}
                style={{ width: 200 }}
              />
              <Button onClick={renewPassport}>Record renewal</Button>
            </Space>
            {client.passportHistory.length > 0 && (
              <Table
                rowKey="number"
                size="small"
                pagination={false}
                dataSource={client.passportHistory}
                columns={[
                  { title: 'Previous passport', dataIndex: 'number', render: (v) => <span className="mono">{v}</span> },
                  { title: 'Issued', dataIndex: 'issuedOn' },
                  { title: 'Expired', dataIndex: 'expiresOn' },
                  { title: 'Superseded', dataIndex: 'supersededOn' },
                ]}
              />
            )}
          </Card>
        )}

        <Card size="small" title="Contact" style={{ marginBottom: 16 }}>
          <Row gutter={12}>
            <Col xs={24} md={12}>
              <Form.Item name="emails" label="Email addresses" tooltip="Several allowed">
                <Select mode="tags" tokenSeparators={[',', ' ']} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="phones" label="Telephone numbers" tooltip="Several allowed">
                <Select mode="tags" tokenSeparators={[',', ' ']} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="address" label="Permanent / registered address">
                <Input.TextArea rows={2} />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="correspondenceAddress" label="Correspondence address">
                <Input.TextArea rows={2} />
              </Form.Item>
            </Col>
          </Row>
        </Card>

        <Card size="small" title="Tax, compliance & mandate" style={{ marginBottom: 16 }}>
          <Row gutter={12}>
            <Col xs={12} md={6}>
              <Form.Item name="tin" label="Tax registration / TIN">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={12} md={5}>
              <Form.Item name="kycSignedDate" label="KYC signed date">
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col xs={12} md={5}>
              <Form.Item name="investmentStartDate" label="Investment start date" tooltip="The date funds or assets arrived — the inception date (CO-14)">
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col xs={12} md={4}>
              <Form.Item name="fatcaLiable" valuePropName="checked" label="FATCA">
                <Checkbox>Liable</Checkbox>
              </Form.Item>
            </Col>
            <Col xs={12} md={4}>
              <Form.Item name="pep" valuePropName="checked" label="PEP">
                <Checkbox>Politically exposed</Checkbox>
              </Form.Item>
            </Col>
            {!isCorporate && (
              <Col span={24}>
                <Form.Item name="sourceOfWealth" label="Source of wealth">
                  <Checkbox.Group options={[...SOURCES_OF_WEALTH]} />
                </Form.Item>
              </Col>
            )}
            <Col xs={24} md={12}>
              <Form.Item name="investmentObjective" label="Investment objective">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} md={12}>
              <Form.Item name="liquidityNeeds" label="Liquidity needs">
                <Input />
              </Form.Item>
            </Col>
          </Row>
          {isCorporate && (
            <Alert
              type="info"
              showIcon
              message="Source of wealth is not collected for corporate clients (CO-23)"
            />
          )}
        </Card>
      </Form>

      {isJoint && (
        <PartyCard
          title="Joint account holders"
          hint="The primary holder's NIC is the account reference. Up to 5 holders are supported."
          rows={holders}
          columns={[
            {
              title: 'Holder',
              render: (_: unknown, h: JointHolder) => (
                <Space size={6}>
                  <strong>{h.fullName}</strong>
                  {h.isPrimary && <Tag color="gold" bordered={false}>primary</Tag>}
                </Space>
              ),
            },
            { title: 'NIC', dataIndex: 'nic', render: (v: string) => <span className="mono">{v}</span> },
            { title: 'Date of birth', dataIndex: 'dob' },
            { title: 'Email', dataIndex: 'email' },
            { title: 'Phone', dataIndex: 'phone' },
          ]}
          fields={[
            { name: 'fullName', label: 'Full name', required: true },
            { name: 'nic', label: 'NIC', required: true },
            { name: 'dob', label: 'Date of birth' },
            { name: 'email', label: 'Email' },
            { name: 'phone', label: 'Phone' },
          ]}
          max={5}
          onAdd={(v) =>
            setHolders([
              ...holders,
              {
                id: `JH-${holders.length + 1}`,
                isPrimary: holders.length === 0,
                fullName: String(v.fullName),
                nic: String(v.nic),
                dob: v.dob as string,
                email: v.email as string,
                phone: v.phone as string,
              },
            ])
          }
        />
      )}

      {isCorporate && (
        <>
          <PartyCard
            title="Director details"
            hint="Every director on the company's Form 20."
            rows={directors}
            columns={[
              { title: 'Name', dataIndex: 'name', render: (v: string) => <strong>{v}</strong> },
              { title: 'NIC', dataIndex: 'nic', render: (v: string) => <span className="mono">{v}</span> },
              { title: 'Designation', dataIndex: 'designation' },
              { title: 'Appointed', dataIndex: 'appointedOn' },
            ]}
            fields={[
              { name: 'name', label: 'Name', required: true },
              { name: 'nic', label: 'NIC', required: true },
              { name: 'designation', label: 'Designation', required: true },
              { name: 'appointedOn', label: 'Appointed on' },
            ]}
            onAdd={(v) =>
              setDirectors([
                ...directors,
                {
                  id: `DIR-${directors.length + 1}`,
                  name: String(v.name),
                  nic: String(v.nic),
                  designation: String(v.designation),
                  appointedOn: v.appointedOn as string,
                },
              ])
            }
          />

          <PartyCard
            title="Ultimate beneficial owners"
            hint="Who ultimately owns or controls the company, and by how much."
            rows={owners}
            columns={[
              { title: 'Name', dataIndex: 'name', render: (v: string) => <strong>{v}</strong> },
              { title: 'NIC / Reg. no.', dataIndex: 'nic', render: (v: string) => <span className="mono">{v}</span> },
              {
                title: 'Ownership',
                dataIndex: 'ownershipPct',
                align: 'right' as const,
                render: (v: number) => `${v}%`,
              },
              { title: 'Country', dataIndex: 'country' },
            ]}
            fields={[
              { name: 'name', label: 'Name', required: true },
              { name: 'nic', label: 'NIC / Registration no.', required: true },
              { name: 'ownershipPct', label: 'Ownership %', number: true, required: true },
              { name: 'country', label: 'Country' },
            ]}
            onAdd={(v) =>
              setOwners([
                ...owners,
                {
                  id: `UBO-${owners.length + 1}`,
                  name: String(v.name),
                  nic: String(v.nic),
                  ownershipPct: Number(v.ownershipPct),
                  country: String(v.country ?? 'Sri Lanka'),
                },
              ])
            }
          />
        </>
      )}

      {client.changeLog.length > 0 && (
        <Card size="small" title="Change history" style={{ marginBottom: 16 }}>
          <Table
            rowKey={(r) => `${r.at}-${r.field}`}
            size="small"
            pagination={{ pageSize: 8, hideOnSinglePage: true }}
            dataSource={[...client.changeLog].reverse()}
            columns={[
              { title: 'When', dataIndex: 'at', width: 150 },
              { title: 'By', dataIndex: 'by', width: 140 },
              { title: 'Field', dataIndex: 'field', width: 170 },
              {
                title: 'From',
                dataIndex: 'from',
                render: (v: string) => <span className="muted">{v}</span>,
              },
              { title: 'To', dataIndex: 'to', render: (v: string) => <strong>{v}</strong> },
            ]}
          />
        </Card>
      )}

      <Space style={{ marginTop: 4 }}>
        <Button onClick={() => form.resetFields()}>Clear</Button>
        <Button type="primary" icon={<SaveOutlined />} onClick={save}>
          Update client
        </Button>
      </Space>
    </>
  )
}

/** Renders any field value for the change log. */
function fmt(v: unknown): string {
  if (v == null) return '—'
  if (Array.isArray(v)) return v.length ? `${v.length} item(s)` : '—'
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

/** Small add-and-list card used for holders, directors and beneficial owners. */
function PartyCard({
  title,
  hint,
  rows,
  columns,
  fields,
  onAdd,
  max,
}: {
  title: string
  hint: string
  rows: object[]
  columns: object[]
  fields: { name: string; label: string; required?: boolean; number?: boolean }[]
  onAdd: (values: Record<string, unknown>) => void
  max?: number
}) {
  const [form] = Form.useForm()
  const full = max !== undefined && rows.length >= max

  return (
    <Card
      size="small"
      title={title}
      style={{ marginBottom: 16 }}
      extra={<span className="muted" style={{ fontSize: 12 }}>{hint}</span>}
    >
      <Table
        rowKey={(r) => (r as { id: string }).id}
        size="small"
        pagination={false}
        dataSource={rows}
        columns={columns}
        locale={{ emptyText: 'None recorded' }}
        style={{ marginBottom: 12 }}
      />
      <Form form={form} layout="inline" size="small" onFinish={(v) => { onAdd(v); form.resetFields() }}>
        {fields.map((f) => (
          <Form.Item
            key={f.name}
            name={f.name}
            rules={f.required ? [{ required: true, message: `${f.label} required` }] : undefined}
            style={{ marginBottom: 8 }}
          >
            {f.number ? (
              <InputNumber placeholder={f.label} style={{ width: 130 }} />
            ) : (
              <Input placeholder={f.label} style={{ width: 170 }} />
            )}
          </Form.Item>
        ))}
        <Form.Item style={{ marginBottom: 8 }}>
          <Button htmlType="submit" icon={<PlusOutlined />} disabled={full}>
            Add
          </Button>
        </Form.Item>
      </Form>
      {full && <span className="muted" style={{ fontSize: 12 }}>Maximum of {max} reached.</span>}
    </Card>
  )
}
