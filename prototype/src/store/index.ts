import { configureStore, combineReducers } from '@reduxjs/toolkit'
import { useDispatch, useSelector } from 'react-redux'
import approvals from './approvalsSlice'
import session from './sessionSlice'
import users from './usersSlice'
import trading from './tradingSlice'
import clientAdmin from './clientAdminSlice'
import equityFo from './equitySlice'
import backOffice from './backOfficeSlice'
import fiDesk from './fixedIncomeSlice'
import { entityReducers } from './entitiesSlice'

const rootReducer = combineReducers({
  session,
  approvals,
  users,
  trading,
  clientAdmin,
  equityFo,
  backOffice,
  fiDesk,
  ...entityReducers,
})

const STORAGE_KEY = 'atrad-prototype-state-v10'

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : undefined
  } catch {
    return undefined
  }
}

export const store = configureStore({
  reducer: rootReducer,
  preloadedState: loadState(),
})

let saveTimer: number | undefined
store.subscribe(() => {
  window.clearTimeout(saveTimer)
  saveTimer = window.setTimeout(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store.getState()))
    } catch {
      /* quota — the prototype still works from memory */
    }
  }, 250)
})

/** Wipes local changes and returns every screen to the prefilled demo data. */
export function resetDemoData() {
  localStorage.removeItem(STORAGE_KEY)
  window.location.reload()
}

export type RootState = ReturnType<typeof rootReducer>
export type AppDispatch = typeof store.dispatch
export const useAppDispatch = () => useDispatch<AppDispatch>()
export const useAppSelector = useSelector.withTypes<RootState>()
