import { useState } from 'react'
import {
  Alert,
  App,
  Button,
  Card,
  Col,
  DatePicker,
  Form,
  Input,
  Modal,
  Row,
  Segmented,
  Select,
  Space,
  Table,
  Tag,
  Upload,
} from 'antd'
import { InboxOutlined, LockOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import type { TableProps } from 'antd'
import type { Client, ClientDoc, DocumentType } from '../../domain/types'
import { DOCUMENT_TYPES } from '../../domain/types'
import { useAppDispatch, useAppSelector } from '../../store'
import { clientPatched, documentPatched } from '../../store/entitiesSlice'
import { Callout, StatusTag, Tile } from '../../components/common'

/**
 * SC-13 — File Upload, Checklist and View Files.
 *
 * Two rules shape this screen. Replacing a document **archives** the previous
 * version rather than deleting it (CO-08), and some documents are visible only
 * to Compliance and Portfolio Management (CO-12), so a user in Operations sees
 * that a restricted document exists but not its contents.
 */
export default function ClientDocuments({ client }: { client: Client }) {
  const dispatch = useAppDispatch()
  const { message } = App.useApp()
  const { role, user } = useAppSelector((s) => s.session)
  const [view, setView] = useState<'checklist' | 'files' | 'archive'>('checklist')
  const [uploadFor, setUploadFor] = useState<ClientDoc | undefined>()
  const [addOpen, setAddOpen] = useState(false)
  const [form] = Form.useForm()
  const [addForm] = Form.useForm()

  /** CO-12: Operations cannot open Compliance-restricted documents. */
  const canSee = (d: ClientDoc) =>
    d.access === 'Ops + Compliance + PM' ||
    ['Compliance', 'Portfolio Manager', 'CEO / Director', 'Admin'].includes(role)

  const received = client.documents.filter((d) => d.status === 'Received')
  const missing = client.documents.filter((d) => d.status === 'Missing')
  const expired = client.documents.filter((d) => d.status === 'Expired')
  const expiringSoon = received.filter(
    (d) => d.validTo && dayjs(d.validTo).diff(dayjs(), 'day') <= 60,
  )

  function upload() {
    form.validateFields().then((v) => {
      if (!uploadFor) return
      const now = new Date().toISOString().slice(0, 16).replace('T', ' ')
      // CO-08: the outgoing version is archived, never removed.
      const history = uploadFor.fileName
        ? [
            ...uploadFor.history,
            {
              version: uploadFor.version,
              fileName: uploadFor.fileName,
              uploadedBy: uploadFor.uploadedBy ?? '—',
              uploadedAt: now,
              validFrom: uploadFor.validFrom,
              validTo: uploadFor.validTo,
              archivedAt: now,
            },
          ]
        : uploadFor.history

      dispatch(
        documentPatched({
          clientId: client.id,
          docId: uploadFor.id,
          patch: {
            status: 'Received',
            fileName: v.fileName,
            validFrom: dayjs(v.validFrom).format('YYYY-MM-DD'),
            validTo: v.validTo ? dayjs(v.validTo).format('YYYY-MM-DD') : undefined,
            uploadedBy: user,
            version: uploadFor.version + 1,
            history,
          },
        }),
      )
      setUploadFor(undefined)
      form.resetFields()
      message.success(
        history.length > uploadFor.history.length
          ? `${v.fileName} uploaded as version ${uploadFor.version + 1} — the previous file is archived`
          : `${v.fileName} uploaded`,
      )
    })
  }

  function addRequirement() {
    addForm.validateFields().then((v) => {
      const doc: ClientDoc = {
        id: `D${client.documents.length + 1}`,
        name: v.name,
        docType: v.docType as DocumentType,
        category: v.category,
        status: 'Missing',
        appliesTo: client.clientType,
        access: v.access,
        version: 0,
        history: [],
      }
      dispatch(clientPatched({ id: client.id, patch: { documents: [...client.documents, doc] } }))
      setAddOpen(false)
      addForm.resetFields()
      message.success(`${v.name} added to the checklist`)
    })
  }

  const columns: TableProps<ClientDoc>['columns'] = [
    {
      title: 'Document',
      render: (_: unknown, d: ClientDoc) => (
        <div>
          <Space size={6}>
            <strong style={{ fontSize: 13 }}>{d.name}</strong>
            {d.access === 'Compliance + PM only' && (
              <Tag icon={<LockOutlined />} color="purple" bordered={false} style={{ fontSize: 11 }}>
                restricted
              </Tag>
            )}
          </Space>
          <div className="muted" style={{ fontSize: 12 }}>
            {d.docType} · {d.category}
            {d.appliesTo && d.appliesTo !== 'All' ? ` · ${d.appliesTo} only` : ''}
          </div>
        </div>
      ),
    },
    {
      title: 'File',
      width: 200,
      render: (_: unknown, d: ClientDoc) =>
        !d.fileName ? (
          <span className="muted">—</span>
        ) : canSee(d) ? (
          <Space size={6}>
            <span className="mono" style={{ fontSize: 12 }}>{d.fileName}</span>
            <Tag bordered={false} style={{ fontSize: 11 }}>v{d.version}</Tag>
          </Space>
        ) : (
          <Tag icon={<LockOutlined />} bordered={false}>
            held — {role} cannot view
          </Tag>
        ),
    },
    { title: 'Valid from', dataIndex: 'validFrom', width: 110 },
    {
      title: 'Valid to',
      dataIndex: 'validTo',
      width: 130,
      render: (v: string | undefined) => {
        if (!v) return <span className="muted">—</span>
        const days = dayjs(v).diff(dayjs(), 'day')
        return (
          <Space size={4}>
            {v}
            {days < 0 && <Tag color="red" bordered={false}>expired</Tag>}
            {days >= 0 && days <= 60 && <Tag color="orange" bordered={false}>{days}d</Tag>}
          </Space>
        )
      },
    },
    { title: 'Uploaded by', dataIndex: 'uploadedBy', width: 130, responsive: ['lg'] },
    {
      title: 'Status',
      dataIndex: 'status',
      width: 110,
      render: (v: string) => <StatusTag status={v} />,
    },
    {
      title: 'Action',
      width: 120,
      render: (_: unknown, d: ClientDoc) => (
        <Button
          size="small"
          onClick={() => {
            setUploadFor(d)
            form.setFieldsValue({
              fileName: `${d.docType.toLowerCase().replace(/[^a-z]+/g, '-')}-${client.clientCode}.pdf`,
              validFrom: dayjs(),
              validTo: d.docType === 'KYC Forms' ? dayjs().add(1, 'year') : undefined,
            })
          }}
        >
          {d.status === 'Received' ? 'Replace' : 'Upload'}
        </Button>
      ),
    },
  ]

  const archive = client.documents.flatMap((d) =>
    d.history.map((h) => ({ ...h, key: `${d.id}-${h.version}`, name: d.name, docType: d.docType })),
  )

  return (
    <>
      <Callout kind="screen" icon="📁">
        Replacing a document never deletes the old one — it is archived with the date it was
        superseded, so the file that was valid on any past date can still be produced.
      </Callout>

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} md={6}>
          <Tile label="Received" value={`${received.length}/${client.documents.length}`} foot="Checklist complete when all are in" accent="screen" />
        </Col>
        <Col xs={12} md={6}>
          <Tile label="Missing" value={missing.length} foot="Blocking compliance review" accent="approval" />
        </Col>
        <Col xs={12} md={6}>
          <Tile label="Expired" value={expired.length} foot="Need a fresh copy" accent="backend" />
        </Col>
        <Col xs={12} md={6}>
          <Tile label="Expiring in 60 days" value={expiringSoon.length} foot="Monitored automatically" accent="workflow" />
        </Col>
      </Row>

      {expired.length + expiringSoon.length > 0 && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message="Document validity needs attention"
          description={[...expired, ...expiringSoon]
            .map((d) => `${d.name}${d.validTo ? ` (to ${d.validTo})` : ''}`)
            .join(' · ')}
        />
      )}

      <Card
        title={
          <Segmented
            value={view}
            onChange={(v) => setView(v as typeof view)}
            options={[
              { value: 'checklist', label: `Checklist (${missing.length + expired.length} outstanding)` },
              { value: 'files', label: `Files (${received.length})` },
              { value: 'archive', label: `Archive (${archive.length})` },
            ]}
          />
        }
        extra={
          <Button size="small" onClick={() => setAddOpen(true)}>
            Add requirement
          </Button>
        }
        styles={{ body: { padding: 0 } }}
      >
        {view === 'archive' ? (
          <Table
            rowKey="key"
            size="small"
            pagination={false}
            dataSource={archive}
            locale={{ emptyText: 'Nothing superseded yet' }}
            columns={[
              { title: 'Document', dataIndex: 'name' },
              { title: 'Type', dataIndex: 'docType', responsive: ['lg'] },
              { title: 'Version', dataIndex: 'version', width: 90, render: (v) => `v${v}` },
              {
                title: 'File',
                dataIndex: 'fileName',
                render: (v) => <span className="mono" style={{ fontSize: 12 }}>{v}</span>,
              },
              { title: 'Uploaded by', dataIndex: 'uploadedBy', width: 130 },
              { title: 'Archived', dataIndex: 'archivedAt', width: 150 },
            ]}
          />
        ) : (
          <Table
            rowKey="id"
            size="small"
            pagination={false}
            dataSource={
              view === 'files'
                ? client.documents.filter((d) => d.status === 'Received')
                : client.documents.filter((d) => d.status !== 'Received')
            }
            locale={{ emptyText: view === 'files' ? 'Nothing uploaded yet' : 'Checklist complete' }}
            columns={columns}
          />
        )}
      </Card>

      <Modal
        open={!!uploadFor}
        title={`Upload — ${uploadFor?.name}`}
        okText="Upload"
        onOk={upload}
        onCancel={() => setUploadFor(undefined)}
      >
        {uploadFor?.fileName && (
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 14 }}
            message={`Replacing version ${uploadFor.version}`}
            description={`${uploadFor.fileName} will be archived, not deleted.`}
          />
        )}
        <Upload.Dragger beforeUpload={() => false} showUploadList={false} style={{ marginBottom: 14 }}>
          <p className="ant-upload-drag-icon"><InboxOutlined /></p>
          <p className="ant-upload-text" style={{ fontSize: 13 }}>Drop the signed document here</p>
        </Upload.Dragger>
        <Form form={form} layout="vertical" size="small">
          <Form.Item name="fileName" label="File name" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Space size={12}>
            <Form.Item name="validFrom" label="Valid from" rules={[{ required: true }]}>
              <DatePicker />
            </Form.Item>
            <Form.Item name="validTo" label="Valid to">
              <DatePicker />
            </Form.Item>
          </Space>
        </Form>
      </Modal>

      <Modal
        open={addOpen}
        title="Add a document requirement"
        okText="Add"
        onOk={addRequirement}
        onCancel={() => setAddOpen(false)}
      >
        <Form
          form={addForm}
          layout="vertical"
          size="small"
          initialValues={{ docType: 'Other / Additional', category: 'Compliance', access: 'Ops + Compliance + PM' }}
        >
          <Form.Item name="name" label="Document name" rules={[{ required: true }]}>
            <Input placeholder="Board resolution" />
          </Form.Item>
          <Form.Item name="docType" label="Agreement type">
            <Select options={DOCUMENT_TYPES.map((v) => ({ value: v, label: v }))} />
          </Form.Item>
          <Form.Item name="category" label="Category">
            <Select options={['KYC', 'Mandate', 'Account', 'Compliance'].map((v) => ({ value: v, label: v }))} />
          </Form.Item>
          <Form.Item name="access" label="Access" tooltip="Restricted documents are hidden from Operations">
            <Select
              options={[
                { value: 'Ops + Compliance + PM', label: 'Operations + Compliance + PM' },
                { value: 'Compliance + PM only', label: 'Compliance + PM only' },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>
    </>
  )
}
