import { beforeAll, afterAll, expect, it } from 'vitest'
import mongoose from 'mongoose'
import { database } from '../../../scripts/mongo.js'
import { connect } from '../../src/config/db.js'
import { Incident, HealthCheck } from '../../src/models/index.js'
import { metricTrend, summary } from '../../src/services/analytics.service.js'

let mongo
beforeAll(async () => {
  mongo = await database()
  await connect({ MONGODB_URI: mongo.getUri('analytics'), HEALTH_CHECK_RETENTION_DAYS: 30 })
}, 90000)
afterAll(async () => {
  await mongoose.disconnect()
  await mongo?.stop()
})

it('counts overlapping incidents separately from detections and clips both ends of the report', async () => {
  const userId = new mongoose.Types.ObjectId()
  const now = new Date(),
    start = +now - 86400000
  const outage = (detected, resolved) => ({
    userId,
    monitorId: new mongoose.Types.ObjectId(),
    monitorName: 'Report',
    url: 'https://report.example.test/',
    errorMessage: 'Unavailable',
    detectedAt: new Date(detected),
    active: !resolved,
    ...(resolved && {
      resolvedAt: new Date(resolved),
      status: 'RESOLVED',
      durationMs: resolved - detected,
    }),
  })
  await Incident.create([
    outage(start - 12000, start),
    outage(start - 10000, start + 2000),
    outage(+now - 3000),
    outage(+now - 1000, +now + 1000),
  ])
  const report = await summary(userId, '24h', undefined, now)
  expect(report.incident).toMatchObject({ total: 3, active: 2, downtime: 6000 })
  expect(report.trend.reduce((sum, b) => sum + b.incidents, 0)).toBe(2)
  expect(report.recent).toHaveLength(3)
  expect(report.recent.filter((row) => row.active).map((row) => row.elapsedMs)).toEqual([
    1000, 3000,
  ])
  expect(report.recent[0]).toMatchObject({ status: 'OPEN', resolvedAt: null })
})
it('matches individual metric routes to a fixed window with sparse data and a failed check', async () => {
  const userId = new mongoose.Types.ObjectId(),
    monitorId = new mongoose.Types.ObjectId()
  const now = new Date(),
    start = +now - 7 * 86400000
  const check = (at, success, responseTimeMs) => ({
    userId,
    monitorId,
    checkedAt: new Date(at),
    success,
    responseTimeMs,
  })
  await HealthCheck.create([
    check(start - 1, true, 999),
    check(start, true, 20),
    check(start + 1, false, 900),
    check(+now, true, 40),
    check(+now + 1, true, 999),
  ])
  await Incident.create({
    userId,
    monitorId,
    monitorName: 'Report',
    url: 'https://report.example.test/',
    errorMessage: 'Unavailable',
    detectedAt: now,
  })
  const report = await summary(userId, '7d', undefined, now)
  expect(report).toMatchObject({ total: 3, successful: 2, failed: 1, average: 30 })
  expect(report.trend[0]).toMatchObject({ uptime: 50, average: 20 })
  expect(report.trend[1]).toMatchObject({ uptime: null, average: null })
  expect(report.trend.at(-1)).toMatchObject({ uptime: 100, average: 40, incidents: 1 })
  for (const field of ['incidents', 'average', 'uptime']) {
    expect(await metricTrend(userId, '7d', field, now)).toEqual(
      report.trend.map((row) => ({ at: row.at, [field]: row[field] })),
    )
  }
})
