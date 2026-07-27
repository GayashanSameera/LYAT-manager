/**
 * The approval engine.
 *
 * Nothing opens this slice directly as a "workflow" — screens and workflow stages
 * call submitForApproval(), the engine evaluates rules held as data, and either
 * auto-approves or parks the change in `payload` until a checker decides.
 * The live entity is never written until `changeApplied` fires.
 */
import { createAction, createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type {
  ApprovalAction,
  ApprovalEntity,
  ApprovalRequest,
  ApprovalRule,
  CapabilityKind,
  Role,
} from '../domain/types'
import { seedApprovals, seedRules } from '../domain/seed'
import type { AppDispatch, RootState } from './index'

export interface ApprovalsState {
  rules: ApprovalRule[]
  requests: ApprovalRequest[]
  sequence: number
}

const initialState: ApprovalsState = {
  rules: seedRules,
  requests: seedApprovals,
  sequence: 9200,
}

/** Fired when an approved (or auto-approved) payload must hit the live record. */
export const changeApplied = createAction<{
  entity: ApprovalEntity
  entityId: string
  action: ApprovalAction
  payload: Record<string, unknown>
  approvalId: string
  autoApproved: boolean
}>('approvals/changeApplied')

/** Fired when a checker sends work back. Callers reopen at their own stage. */
export const changeRejected = createAction<{
  entity: ApprovalEntity
  entityId: string
  approvalId: string
  comment: string
}>('approvals/changeRejected')

export interface SubmitInput {
  entity: ApprovalEntity
  entityId: string
  entityLabel: string
  action: ApprovalAction
  payload: Record<string, unknown>
  before?: Record<string, unknown>
  source: string
  sourceKind: CapabilityKind
  /** Value in LKR — used by threshold rules. */
  value?: number
  /** Field names that changed — used by triggerFields rules. */
  changedFields?: string[]
  correlationId?: string
}

export function matchRule(rules: ApprovalRule[], input: SubmitInput): ApprovalRule | undefined {
  return rules.find((r) => {
    if (!r.active) return false
    if (r.entity !== input.entity) return false
    if (r.action !== '*' && r.action !== input.action) return false
    if (r.thresholdLkr !== undefined && (input.value ?? 0) <= r.thresholdLkr) return false
    if (r.triggerFields?.length) {
      const changed = input.changedFields ?? Object.keys(input.payload)
      if (!r.triggerFields.some((f) => changed.includes(f))) return false
    }
    return true
  })
}

const slice = createSlice({
  name: 'approvals',
  initialState,
  reducers: {
    approvalRaised: {
      reducer(state, action: PayloadAction<ApprovalRequest>) {
        state.requests.unshift(action.payload)
        state.sequence += 1
      },
      prepare(payload: ApprovalRequest) {
        return { payload }
      },
    },
    approvalDecided(
      state,
      action: PayloadAction<{
        id: string
        decision: 'Approved' | 'Rejected'
        by: string
        comment?: string
        at: string
      }>,
    ) {
      const req = state.requests.find((r) => r.id === action.payload.id)
      if (!req) return
      const level = req.decisions[req.currentLevel]
      if (level) {
        level.decision = action.payload.decision
        level.decidedBy = action.payload.by
        level.comment = action.payload.comment
        level.decidedAt = action.payload.at
      }
      if (action.payload.decision === 'Rejected') {
        req.status = 'Changes Requested'
        return
      }
      if (req.currentLevel < req.decisions.length - 1) {
        req.currentLevel += 1
      } else {
        req.currentLevel = req.decisions.length
        req.status = 'Approved'
      }
    },
    commentAdded(
      state,
      action: PayloadAction<{ id: string; by: string; text: string; at: string }>,
    ) {
      const req = state.requests.find((r) => r.id === action.payload.id)
      req?.comments.push({
        by: action.payload.by,
        at: action.payload.at,
        text: action.payload.text,
      })
    },
    ruleToggled(state, action: PayloadAction<string>) {
      const rule = state.rules.find((r) => r.id === action.payload)
      if (rule) rule.active = !rule.active
    },
  },
})

export const { approvalRaised, approvalDecided, commentAdded, ruleToggled } = slice.actions
export default slice.reducer

const stamp = () => new Date().toISOString().slice(0, 16).replace('T', ' ')

/**
 * Called by every screen and workflow stage that changes data.
 * Returns the approval id, or null when no rule matched (applied immediately).
 */
export const submitForApproval =
  (input: SubmitInput, actor: { name: string; role: Role }) =>
  (dispatch: AppDispatch, getState: () => RootState) => {
    const rule = matchRule(getState().approvals.rules, input)
    const seq = getState().approvals.sequence + 1
    const id = `APR-${seq}`

    if (!rule) {
      dispatch(
        approvalRaised({
          id,
          entity: input.entity,
          entityId: input.entityId,
          entityLabel: input.entityLabel,
          action: input.action,
          payload: input.payload,
          before: input.before,
          requestedBy: actor.name,
          requestedByRole: actor.role,
          source: input.source,
          sourceKind: input.sourceKind,
          status: 'Auto-approved',
          currentLevel: 0,
          decisions: [],
          correlationId: input.correlationId,
          createdAt: stamp(),
          comments: [],
        }),
      )
      dispatch(
        changeApplied({
          entity: input.entity,
          entityId: input.entityId,
          action: input.action,
          payload: input.payload,
          approvalId: id,
          autoApproved: true,
        }),
      )
      return { approvalId: id, autoApproved: true, rule: null }
    }

    dispatch(
      approvalRaised({
        id,
        entity: input.entity,
        entityId: input.entityId,
        entityLabel: input.entityLabel,
        action: input.action,
        payload: input.payload,
        before: input.before,
        requestedBy: actor.name,
        requestedByRole: actor.role,
        source: input.source,
        sourceKind: input.sourceKind,
        status: 'Pending',
        currentLevel: 0,
        decisions: rule.approverRoles.map((approverRole, level) => ({ level, approverRole })),
        correlationId: input.correlationId,
        createdAt: stamp(),
        comments: [],
      }),
    )
    return { approvalId: id, autoApproved: false, rule }
  }

/** Approver decision. On final approval the staged payload is applied. */
/** CO-09: the maker may never be the checker, whatever roles they hold. */
export const canDecide = (req: ApprovalRequest, by: string) => req.requestedBy !== by

export const decideApproval =
  (id: string, decision: 'Approved' | 'Rejected', by: string, comment?: string) =>
  (dispatch: AppDispatch, getState: () => RootState) => {
    const before = getState().approvals.requests.find((r) => r.id === id)
    if (!before) return
    // Segregation of duties is enforced here, not in the screens, so no caller
    // can route around it.
    if (!canDecide(before, by)) return { blocked: true as const }
    dispatch(approvalDecided({ id, decision, by, comment, at: stamp() }))
    const after = getState().approvals.requests.find((r) => r.id === id)!

    if (after.status === 'Approved') {
      dispatch(
        changeApplied({
          entity: after.entity,
          entityId: after.entityId,
          action: after.action,
          payload: after.payload,
          approvalId: after.id,
          autoApproved: false,
        }),
      )
    } else if (after.status === 'Changes Requested') {
      dispatch(
        changeRejected({
          entity: after.entity,
          entityId: after.entityId,
          approvalId: after.id,
          comment: comment ?? '',
        }),
      )
    }
  }
