import { z } from 'zod'
const email = z.email('Enter a valid email address').max(254).toLowerCase()
const name = z.string().trim().min(2, 'Use at least 2 characters').max(80)
const existingPassword = z
  .string()
  .min(1, 'Enter your password')
  .refine((s) => new TextEncoder().encode(s).length <= 72, 'Use at most 72 bytes')
const password = z
  .string()
  .min(8, 'Use at least 8 characters')
  .regex(/[A-Z]/, 'Include an uppercase letter')
  .regex(/[a-z]/, 'Include a lowercase letter')
  .regex(/[0-9]/, 'Include a number')
  .refine((s) => new TextEncoder().encode(s).length <= 72, 'Use at most 72 bytes')
export const profile = z.strictObject({ name })
export const preferences = z.strictObject({ emailNotificationsEnabled: z.boolean() })
export const login = z.strictObject({
  email,
  password: existingPassword,
})
export const register = profile.extend({ email, password })
export const signUp = register
  .extend({ confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords must match',
  })
export const changePassword = z.strictObject({
  currentPassword: existingPassword,
  password,
})
export const intervals = [60, 300, 600, 1800]
export const monitorDefaults = {
  intervalSeconds: 60,
  timeoutMs: 10000,
  expectedStatusCode: 200,
  notificationsEnabled: true,
}
const monitorFields = z.strictObject({
  name,
  url: z
    .string()
    .trim()
    .max(2048)
    .refine((s) => {
      try {
        const u = new URL(s)
        return (
          /^https?:\/\/[^/]/i.test(s) &&
          !u.username &&
          !u.password &&
          !u.port &&
          !u.hash &&
          !/[\s\\]/.test(s) &&
          !s.split('/')[2].includes('@')
        )
      } catch {
        return false
      }
    }, 'Use a public HTTP or HTTPS URL without credentials, custom ports or fragments'),
  intervalSeconds: z.number().refine((n) => intervals.includes(n), 'Select a valid interval'),
  timeoutMs: z.number().int().min(1000).max(30000),
  expectedStatusCode: z.number().int().min(200).max(599),
  notificationsEnabled: z.boolean(),
})
// Keep creation defaults out of PATCH so omitted fields never overwrite saved settings.
export const monitorPatch = monitorFields
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Provide a field to update.')
export const monitorSchema = monitorFields.extend({
  intervalSeconds: monitorFields.shape.intervalSeconds.default(monitorDefaults.intervalSeconds),
  timeoutMs: monitorFields.shape.timeoutMs.default(monitorDefaults.timeoutMs),
  expectedStatusCode: monitorFields.shape.expectedStatusCode.default(
    monitorDefaults.expectedStatusCode,
  ),
  notificationsEnabled: monitorFields.shape.notificationsEnabled.default(
    monitorDefaults.notificationsEnabled,
  ),
})
export const note = z.strictObject({ text: z.string().trim().min(1, 'Enter a note').max(2000) })
