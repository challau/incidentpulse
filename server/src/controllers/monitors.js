import { monitorPatch, monitorSchema } from '../../../shared/validation.js'
import { Monitor, Incident, HealthCheck } from '../models/index.js'
import { send, ensure } from '../utils/http.js'
import { monitorQuery, paging, pageOf, pattern, since, range } from '../validators/query.js'
import { summary, withPerformance } from '../services/analytics.service.js'
const owned = (req) => ({ userId: req.user._id, deletedAt: null })
const find = async (req) => ensure(await Monitor.findOne({ ...owned(req), _id: req.params.id }))
export async function create(req, res) {
  const input = monitorSchema.parse(req.body)
  await req.app.locals.resolve(input.url, AbortSignal.timeout(5000))
  const monitor = await Monitor.create({ ...input, userId: req.user._id })
  send(res, monitor, 201)
}
export async function list(req, res) {
  const q = monitorQuery.parse(req.query)
  const filter = owned(req)
  if (q.status) filter.status = q.status
  if (q.search) filter.$or = [{ name: pattern(q.search) }, { url: pattern(q.search) }]
  const sort = {
    name: { name: 1 },
    response: { lastResponseTimeMs: -1 },
    recent: { lastCheckedAt: -1 },
  }[q.sort]
  const [monitors, total] = await Promise.all([
    Monitor.find(filter)
      .sort({ ...sort, _id: 1 })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .lean(),
    Monitor.countDocuments(filter),
  ])
  send(res, pageOf(await withPerformance(req.user._id, monitors, q.range), total, q))
}
export async function get(req, res) {
  send(res, await find(req))
}
export async function stats(req, res) {
  const m = await find(req)
  send(res, await summary(req.user._id, range.parse(req.query.range), m._id))
}
export async function history(req, res) {
  const m = await find(req),
    q = paging.parse(req.query)
  const now = new Date()
  const filter = {
    userId: req.user._id,
    monitorId: m._id,
    checkedAt: { $gte: since(q.range, now), $lte: now },
  }
  const [rows, total] = await Promise.all([
    HealthCheck.find(filter)
      .sort({ checkedAt: -1, _id: -1 })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit),
    HealthCheck.countDocuments(filter),
  ])
  send(res, pageOf(rows, total, q))
}
export async function check(req, res) {
  await find(req)
  send(res, await req.app.locals.engine.run(req.params.id))
}
export const mutate = (action) => async (req, res) => {
  const { engine, resolve } = req.app.locals
  await engine.exclusive(req.params.id, async () => {
    const monitor = await find(req)
    if (action === 'pause') {
      ensure(monitor.status !== 'PAUSED', 409, 'Already paused.')
      monitor.previousStatus = monitor.status
      monitor.status = 'PAUSED'
      monitor.nextCheckAt = null
    } else if (action === 'resume') {
      ensure(monitor.status === 'PAUSED', 409, 'Monitor is running.')
      monitor.status = monitor.previousStatus
      monitor.nextCheckAt = new Date()
    } else if (action === 'delete') {
      ensure(
        !(await Incident.exists({ monitorId: monitor.id, active: true })),
        409,
        'Wait for recovery before deleting this monitor. You can pause checks instead.',
      )
      monitor.deletedAt = new Date()
      monitor.nextCheckAt = null
      await monitor.save()
      return res.sendStatus(204)
    } else {
      const changes = monitorPatch.parse(req.body)
      const changed = (key) => Object.hasOwn(changes, key) && changes[key] !== monitor[key]
      const probeChanged = ['url', 'expectedStatusCode', 'timeoutMs'].some(changed)
      if (changed('url')) {
        ensure(
          !(await Incident.exists({ monitorId: monitor.id, active: true })),
          409,
          'Wait for recovery before changing the URL.',
        )
        await resolve(changes.url, AbortSignal.timeout(5000))
      }
      const paused = monitor.status === 'PAUSED'
      const state = paused ? 'previousStatus' : 'status'
      // A change of check rules starts a fresh streak. Only a pass can end an outage.
      if (probeChanged && monitor[state] !== 'DOWN') {
        Object.assign(monitor, {
          [state]: 'PENDING',
          consecutiveFailures: 0,
          lastCheckedAt: null,
          lastStatusCode: null,
          lastResponseTimeMs: null,
          lastError: null,
        })
      }
      if (!paused && (probeChanged || changed('intervalSeconds'))) monitor.nextCheckAt = new Date()
      Object.assign(monitor, changes)
    }
    await monitor.save()
    send(res, monitor)
  })
}
