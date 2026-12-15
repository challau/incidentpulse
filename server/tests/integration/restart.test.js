import { it, expect, vi } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import mongoose from 'mongoose'
import { Monitor, HealthCheck } from '../../src/models/index.js'
import { connect } from '../../src/config/db.js'
import { database } from '../../../scripts/mongo.js'
import { createEngine } from '../../src/services/monitoring.service.js'

it('retains an overdue monitor and its history across a replica set restart', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'incidentpulse-test-'))
  let replica = await database(dir, 0)
  const uri = replica.getUri('restart_test')
  const port = Number(new URL(uri).port)
  const env = { MONGODB_URI: uri, HEALTH_CHECK_RETENTION_DAYS: 30 }
  const probe = vi.fn(async () => ({
    success: true,
    checkedAt: new Date(),
    responseTimeMs: 20,
    statusCode: 200,
  }))
  const engine = createEngine(probe)
  try {
    await connect(env)
    const m = await Monitor.create({
      userId: new mongoose.Types.ObjectId(),
      name: 'Restart test',
      url: 'https://service.example.test/',
    })
    await engine.run(m.id)
    await Monitor.updateOne({ _id: m.id }, { nextCheckAt: new Date(0) })
    await mongoose.disconnect()
    await replica.stop({ doCleanup: false })
    replica = await database(dir, port)
    await connect({ ...env, HEALTH_CHECK_RETENTION_DAYS: 60 })
    expect(
      (await HealthCheck.collection.indexes()).find((i) => i.name === 'check_retention')
        .expireAfterSeconds,
    ).toBe(60 * 86400)
    const restarted = createEngine(probe)
    await restarted.tick()
    await restarted.stop()
    expect(await HealthCheck.countDocuments({ monitorId: m.id })).toBe(2)
    expect(probe).toHaveBeenCalledTimes(2)
  } finally {
    await mongoose.disconnect()
    await replica.stop({ doCleanup: true, force: true })
  }
}, 90000)
