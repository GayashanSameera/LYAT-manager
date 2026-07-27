import type { SecurityPolicy } from './types'

export interface PasswordCheck {
  label: string
  ok: boolean
}

/** UM-17 rendered as a live checklist so the rule is visible while typing. */
export function checkPassword(value: string, policy: SecurityPolicy): PasswordCheck[] {
  const v = value ?? ''
  const checks: PasswordCheck[] = [
    { label: `At least ${policy.minLength} characters`, ok: v.length >= policy.minLength },
  ]
  if (policy.requireUpper) checks.push({ label: 'An uppercase letter', ok: /[A-Z]/.test(v) })
  if (policy.requireLower) checks.push({ label: 'A lowercase letter', ok: /[a-z]/.test(v) })
  if (policy.requireNumber) checks.push({ label: 'A number', ok: /\d/.test(v) })
  if (policy.requireSpecial)
    checks.push({ label: 'A special character', ok: /[^A-Za-z0-9]/.test(v) })
  return checks
}

export const passwordMeetsPolicy = (value: string, policy: SecurityPolicy) =>
  checkPassword(value, policy).every((c) => c.ok)
