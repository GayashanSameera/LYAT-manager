/**
 * User Management state.
 *
 * Roles and their permissions are ATrad-owned (UM-01) — the screens can read
 * them but only the Admin-with-ATrad-mandate view writes them. Users, advisor
 * codes are Lynear-owned and go through the same approval engine as
 * every other entity, so a user creation is staged until a checker decides.
 */
import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type {
  AdvisorCode,
  AppUser,
  PermissionDef,
  RoleDefinition,
  SecurityPolicy,
  UserAuditAction,
  UserAuditEntry,
  UserStatus,
} from '../domain/types'
import {
  seedAdvisorCodes,
  seedPermissions,
  seedRoleDefs,
  seedSecurityPolicy,
  seedUserAudit,
  seedUsers,
} from '../domain/seed'
import { changeApplied, changeRejected } from './approvalsSlice'

export interface UsersState {
  users: AppUser[]
  roles: RoleDefinition[]
  permissions: PermissionDef[]
  advisorCodes: AdvisorCode[]
  policy: SecurityPolicy
  audit: UserAuditEntry[]
}

const initialState: UsersState = {
  users: seedUsers,
  roles: seedRoleDefs,
  permissions: seedPermissions,
  advisorCodes: seedAdvisorCodes,
  policy: seedSecurityPolicy,
  audit: seedUserAudit,
}

const stamp = () => new Date().toISOString().slice(0, 16).replace('T', ' ')
let auditSeq = 1041

function log(
  state: UsersState,
  username: string,
  action: UserAuditAction,
  description: string,
  by: string,
) {
  auditSeq += 1
  state.audit.unshift({ id: `UA-${auditSeq}`, at: stamp(), username, action, description, by })
}

const slice = createSlice({
  name: 'users',
  initialState,
  reducers: {
    userAdded: {
      reducer(state, action: PayloadAction<{ user: AppUser; by: string }>) {
        state.users.unshift(action.payload.user)
        const u = action.payload.user
        log(
          state,
          u.username,
          'User created',
          `Created with role${u.roles.length > 1 ? 's' : ''} ${u.roles.join(', ')}${
            u.advisorCodes.length ? ` · advisor code ${u.advisorCodes.join(', ')}` : ''
          }`,
          action.payload.by,
        )
        log(
          state,
          u.username,
          'Password reset',
          'Initial password set — forced change on first login, verified by email',
          action.payload.by,
        )
      },
      prepare(user: AppUser, by: string) {
        return { payload: { user, by } }
      },
    },

    userPatched(
      state,
      action: PayloadAction<{ id: string; patch: Partial<AppUser>; by: string; note?: string }>,
    ) {
      const u = state.users.find((x) => x.id === action.payload.id)
      if (!u) return
      // Username is immutable once created — UM-10.
      const { username: _ignored, ...patch } = action.payload.patch
      Object.assign(u, patch)
      log(
        state,
        u.username,
        'User updated',
        action.payload.note ?? `Fields changed: ${Object.keys(patch).join(', ')}`,
        action.payload.by,
      )
    },

    userStatusChanged(
      state,
      action: PayloadAction<{ id: string; status: UserStatus; by: string; reason?: string }>,
    ) {
      const u = state.users.find((x) => x.id === action.payload.id)
      if (!u) return
      u.status = action.payload.status
      if (action.payload.status === 'Active') u.failedAttempts = 0
      log(
        state,
        u.username,
        action.payload.status === 'Active'
          ? 'User activated'
          : action.payload.status === 'Blocked'
            ? 'User blocked'
            : 'User deactivated',
        action.payload.reason ?? `Status set to ${action.payload.status}`,
        action.payload.by,
      )
    },

    /** Admin reset is the only way out of a Blocked account — UM-18. */
    passwordReset(state, action: PayloadAction<{ id: string; by: string; days: number }>) {
      const u = state.users.find((x) => x.id === action.payload.id)
      if (!u) return
      u.failedAttempts = 0
      u.mustChangePassword = true
      u.status = u.status === 'Blocked' ? 'Active' : u.status
      u.passwordSetAt = new Date().toISOString().slice(0, 10)
      u.passwordExpiresAt = new Date(Date.now() + action.payload.days * 864e5)
        .toISOString()
        .slice(0, 10)
      log(
        state,
        u.username,
        'Password reset',
        'Temporary password issued after identity verification — change forced on next login',
        action.payload.by,
      )
    },

    /** Demo affordance: shows the lockout counter reaching the policy limit. */
    loginFailureSimulated(state, action: PayloadAction<{ id: string }>) {
      const u = state.users.find((x) => x.id === action.payload.id)
      if (!u || u.status !== 'Active') return
      u.failedAttempts += 1
      if (u.failedAttempts >= state.policy.lockoutAttempts) {
        u.status = 'Blocked'
        log(
          state,
          u.username,
          'User blocked',
          `${state.policy.lockoutAttempts} consecutive failed logins — indefinite lock, admin reset required`,
          'System',
        )
      } else {
        log(
          state,
          u.username,
          'Login failed',
          `Attempt ${u.failedAttempts} of ${state.policy.lockoutAttempts}`,
          'System',
        )
      }
    },

    rolePermissionToggled(
      state,
      action: PayloadAction<{ role: string; permission: string; by: string }>,
    ) {
      const r = state.roles.find((x) => x.key === action.payload.role)
      if (!r) return
      const has = r.permissions.includes(action.payload.permission)
      r.permissions = has
        ? r.permissions.filter((p) => p !== action.payload.permission)
        : [...r.permissions, action.payload.permission]
      log(
        state,
        'ALL',
        'Role permissions changed',
        `${has ? 'Removed' : 'Added'} "${action.payload.permission}" ${has ? 'from' : 'to'} ${r.key}`,
        action.payload.by,
      )
    },

    advisorCodeAdded(state, action: PayloadAction<{ code: AdvisorCode; by: string }>) {
      state.advisorCodes.unshift(action.payload.code)
      log(
        state,
        'ALL',
        'Advisor code created',
        `${action.payload.code.code} — ${action.payload.code.name}`,
        action.payload.by,
      )
    },

    advisorCodePatched(
      state,
      action: PayloadAction<{ id: string; patch: Partial<AdvisorCode> }>,
    ) {
      const c = state.advisorCodes.find((x) => x.id === action.payload.id)
      if (c) Object.assign(c, action.payload.patch)
    },



    notificationGroupChanged(state, action: PayloadAction<string[]>) {
      state.policy.notificationGroup = action.payload
    },
  },

  extraReducers: (b) => {
    b.addCase(changeApplied, (state, action) => {
      if (action.payload.entity !== 'User') return
      const u = state.users.find((x) => x.id === action.payload.entityId)
      if (!u) return
      Object.assign(u, action.payload.payload)
      u.pendingChange = false
      log(
        state,
        u.username,
        action.payload.action === 'CREATE' ? 'User created' : 'User updated',
        `${action.payload.approvalId} applied${
          action.payload.autoApproved ? ' (no rule matched — auto-approved, still audited)' : ''
        }`,
        'System',
      )
    })
    b.addCase(changeRejected, (state, action) => {
      if (action.payload.entity !== 'User') return
      const u = state.users.find((x) => x.id === action.payload.entityId)
      if (!u) return
      u.pendingChange = false
      u.status = 'Inactive'
      log(
        state,
        u.username,
        'User updated',
        `${action.payload.approvalId} returned by the checker: ${action.payload.comment}`,
        'System',
      )
    })
  },
})

export const {
  userAdded,
  userPatched,
  userStatusChanged,
  passwordReset,
  loginFailureSimulated,
  rolePermissionToggled,
  advisorCodeAdded,
  advisorCodePatched,
  notificationGroupChanged,
} = slice.actions

export default slice.reducer
