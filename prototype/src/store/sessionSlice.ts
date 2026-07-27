import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { Role } from '../domain/types'
import { CURRENT_USERS } from '../domain/seed'

export interface SessionState {
  role: Role
  user: string
  /** Shows the "why is this a workflow / screen / backend" annotations. */
  showAnnotations: boolean
}

const initialState: SessionState = {
  role: 'Portfolio Manager',
  user: CURRENT_USERS['Portfolio Manager'],
  showAnnotations: true,
}

const slice = createSlice({
  name: 'session',
  initialState,
  reducers: {
    roleChanged(state, action: PayloadAction<Role>) {
      state.role = action.payload
      state.user = CURRENT_USERS[action.payload] ?? action.payload
    },
    annotationsToggled(state) {
      state.showAnnotations = !state.showAnnotations
    },
  },
})

export const { roleChanged, annotationsToggled } = slice.actions
export default slice.reducer
