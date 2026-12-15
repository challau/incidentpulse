import { z } from 'zod'
const page = z.coerce.number().int().min(1).max(100000).default(1)
const limit = z.coerce.number().int().min(1).max(100).default(10)
export const range = z.enum(['24h', '7d', '30d']).default('24h')
export const paging = z.object({
  page,
  limit,
  range,
  search: z.string().trim().max(100).default(''),
})
export const monitorQuery = paging.extend({
  status: z.enum(['PENDING', 'UP', 'DOWN', 'PAUSED']).optional(),
  sort: z.enum(['name', 'response', 'recent']).default('name'),
})
export const incidentQuery = paging.extend({
  monitorId: z
    .string()
    .regex(/^[a-f0-9]{24}$/i)
    .optional(),
  status: z.enum(['OPEN', 'ACKNOWLEDGED', 'RESOLVED', 'ACTIVE']).optional(),
  range: z.enum(['24h', '7d', '30d', 'all']).default('all'),
})
export function pattern(value) {
  return new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
}
export function since(key, now = new Date()) {
  return new Date(+now - { '24h': 1, '7d': 7, '30d': 30 }[key] * 86400000)
}
export function pageOf(rows, total, { page, limit }) {
  return { rows, total, page, pages: Math.ceil(total / limit) }
}
