import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
dotenv.config({ path: fileURLToPath(new URL('../../../.env', import.meta.url)), quiet: true })
export function config(source = process.env) {
  const parsed = z
    .object({
      NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
      PORT: z.coerce.number().int().min(1).max(65535).default(4000),
      TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(0),
      MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//),
      CLIENT_URL: z.url({ protocol: /^https?$/ }).transform((v) => new URL(v).origin),
      JWT_SECRET: z.string().min(32),
      JWT_EXPIRES_IN: z
        .string()
        .regex(/^[1-9]\d{0,3}[mhd]$/)
        .default('8h'),
      MONITOR_ALLOWED_HOSTS: z
        .string()
        .default('')
        .transform((s) =>
          s
            .split(',')
            .map((v) => v.toLowerCase().trim())
            .filter(Boolean),
        ),
      HEALTH_CHECK_RETENTION_DAYS: z.coerce.number().int().min(1).max(3650).default(90),
      SMTP_HOST: z.string().optional(),
      SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
      SMTP_USER: z.string().optional(),
      SMTP_PASS: z.string().optional(),
      EMAIL_FROM: z.string().optional(),
    })
    .safeParse(source)
  if (!parsed.success)
    throw new Error(
      'Check environment settings for ' +
        parsed.error.issues.map((i) => i.path.join('.')).join(', '),
    )
  const env = parsed.data
  if (env.NODE_ENV === 'production' && !env.CLIENT_URL.startsWith('https://'))
    throw new Error('Production requires HTTPS')
  return env
}
