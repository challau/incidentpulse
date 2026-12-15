import mongoose from 'mongoose'
import { Monitor, HealthCheck } from '../models/index.js'
import { ensure } from '../utils/http.js'
import { transition } from './incident.service.js'
// Maintain the original cadence. One completed probe covers any missed slots.
export function nextDueAt(due, finished, seconds) {
  if (due > finished) return due
  const interval = seconds * 1000
  const start = due ?? finished
  const slots = Math.floor((finished - start) / interval) + 1
  return new Date(+start + slots * interval)
}
export function createEngine(probe, concurrency = 6) {
  const busy = new Set()
  let stopping = false,
    checkingDue = false
  async function exclusive(id, fn) {
    const key = String(id).toLowerCase()
    ensure(!stopping, 503, 'Monitoring is shutting down.')
    ensure(
      !busy.has(key) && busy.size < concurrency,
      409,
      'A check is running or all workers are busy. Retry shortly.',
    )
    busy.add(key)
    try {
      return await fn()
    } finally {
      busy.delete(key)
    }
  }
  async function run(id, scheduled = false) {
    return exclusive(id, async () => {
      const monitor = ensure(await Monitor.findOne({ _id: id, deletedAt: null }))
      ensure(monitor.status !== 'PAUSED', 409, 'Resume this monitor first.')
      if (scheduled && monitor.nextCheckAt > new Date()) return
      // Network I/O stays outside retryable database transactions.
      const result = await probe(monitor)
      return mongoose.connection.transaction(async (session) => {
        const current = ensure(await Monitor.findOne({ _id: id, deletedAt: null }).session(session))
        const [check] = await HealthCheck.create(
          [{ userId: current.userId, monitorId: id, ...result }],
          { session },
        )
        Object.assign(current, {
          lastCheckedAt: check.checkedAt,
          lastResponseTimeMs: check.responseTimeMs,
          lastStatusCode: check.statusCode,
          lastError: check.errorMessage,
          nextCheckAt: nextDueAt(current.nextCheckAt, check.checkedAt, current.intervalSeconds),
        })
        await transition(current, check, session)
        await current.save({ session })
        return check
      })
    })
  }
  async function tick() {
    if (checkingDue || stopping || busy.size >= concurrency) return
    checkingDue = true
    try {
      const due = await Monitor.find({
        deletedAt: null,
        status: { $ne: 'PAUSED' },
        nextCheckAt: { $lte: new Date() },
        _id: { $nin: [...busy] },
      })
        .sort({ nextCheckAt: 1 })
        .limit(concurrency - busy.size)
        .select('_id')
      for (const m of due) {
        if (stopping) break
        run(m.id, true).catch((e) => {
          if (e.status !== 409) console.error('Check failed to persist', m.id, e.name, e.code)
        })
      }
    } finally {
      checkingDue = false
    }
  }
  async function stop() {
    stopping = true
    while (checkingDue || busy.size) await new Promise((r) => setTimeout(r, 50))
  }
  return { run, exclusive, tick, stop }
}
