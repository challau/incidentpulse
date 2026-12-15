import { HealthCheck, Incident, Monitor } from '../models/index.js'
import { since } from '../validators/query.js'
import { withElapsed } from './incident.service.js'
const measures = {
  total: { $sum: 1 },
  successful: { $sum: { $cond: ['$success', 1, 0] } },
  average: { $avg: { $cond: ['$success', '$responseTimeMs', null] } },
}
export function metrics({ total = 0, successful = 0, average = null } = {}) {
  return {
    total,
    successful,
    failed: total - successful,
    average: average == null ? null : Math.round(average),
    uptime: total ? (100 * successful) / total : null,
  }
}
export async function withPerformance(userId, monitors, key) {
  if (!monitors.length) return []
  const now = new Date()
  const rows = await HealthCheck.aggregate([
    {
      $match: {
        userId,
        monitorId: { $in: monitors.map((m) => m._id) },
        checkedAt: { $gte: since(key, now), $lte: now },
      },
    },
    {
      $group: {
        _id: '$monitorId',
        ...measures,
        recent: { $topN: { n: 32, sortBy: { checkedAt: -1, _id: -1 }, output: '$success' } },
      },
    },
  ])
  const map = new Map(rows.map((row) => [String(row._id), row]))
  return monitors.map((m) => {
    const row = map.get(String(m._id))
    return { ...m, metrics: metrics(row), recent: row?.recent.reverse() || [] }
  })
}
function reportWindow(key, now) {
  const from = since(key, now)
  const bucketCount = { '24h': 24, '7d': 28, '30d': 30 }[key],
    width = (now - from) / bucketCount
  const bucket = (field) => ({
    $min: [bucketCount - 1, { $floor: { $divide: [{ $subtract: [field, from] }, width] } }],
  })
  return {
    from,
    checkGroup: { $group: { _id: bucket('$checkedAt'), ...measures } },
    detectionGroup: { $group: { _id: bucket('$detectedAt'), count: { $sum: 1 } } },
    buckets: Array.from({ length: bucketCount }, (_, i) => new Date(+from + i * width)),
  }
}
function trendRows(buckets, checks, incidents) {
  const measurements = new Map(checks.map((row) => [row._id, row]))
  const detections = new Map(incidents.map((row) => [row._id, row.count]))
  return buckets.map((at, i) => ({
    at,
    ...metrics(measurements.get(i)),
    incidents: detections.get(i) ?? 0,
  }))
}
export async function metricTrend(userId, key, field, now = new Date()) {
  const { from, buckets, checkGroup, detectionGroup } = reportWindow(key, now)
  const detections = field === 'incidents'
  const model = detections ? Incident : HealthCheck
  const dateField = detections ? 'detectedAt' : 'checkedAt'
  const rows = await model.aggregate([
    { $match: { userId, [dateField]: { $gte: from, $lte: now } } },
    detections ? detectionGroup : checkGroup,
  ])
  const trend = trendRows(buckets, detections ? [] : rows, detections ? rows : [])
  return trend.map((row) => ({ at: row.at, [field]: row[field] }))
}
export async function summary(userId, key, monitorId, now = new Date()) {
  const { from, buckets, checkGroup, detectionGroup } = reportWindow(key, now)
  const scope = monitorId ? { userId, monitorId } : { userId }
  const checks = { ...scope, checkedAt: { $gte: from, $lte: now } }
  const incidents = {
    ...scope,
    detectedAt: { $lte: now },
    $or: [{ active: true }, { resolvedAt: { $gt: from } }],
  }
  const [[history], [outages], statuses] = await Promise.all([
    HealthCheck.aggregate([
      { $match: checks },
      {
        $facet: {
          summary: [{ $group: { _id: null, ...measures } }],
          trend: [checkGroup],
        },
      },
    ]),
    Incident.aggregate([
      { $match: incidents },
      { $project: { notes: 0, timeline: 0 } },
      {
        $facet: {
          summary: [
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                active: {
                  $sum: { $cond: [{ $or: ['$active', { $gt: ['$resolvedAt', now] }] }, 1, 0] },
                },
                downtime: {
                  $sum: {
                    $subtract: [
                      { $min: [{ $ifNull: ['$resolvedAt', now] }, now] },
                      { $max: ['$detectedAt', from] },
                    ],
                  },
                },
              },
            },
          ],
          trend: [{ $match: { detectedAt: { $gte: from } } }, detectionGroup],
          recent: [{ $sort: { detectedAt: -1, _id: -1 } }, { $limit: 5 }],
        },
      },
    ]),
    Monitor.aggregate([
      { $match: { userId, deletedAt: null, ...(monitorId ? { _id: monitorId } : {}) } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ])
  const counts = { UP: 0, DOWN: 0, PENDING: 0, PAUSED: 0, total: 0 }
  for (const s of statuses) {
    counts[s._id] = s.count
    counts.total += s.count
  }
  const incident = outages.summary[0] || { total: 0, active: 0, downtime: 0 }
  return {
    asOf: now,
    counts,
    ...metrics(history.summary[0]),
    incident,
    trend: trendRows(buckets, history.trend, outages.trend),
    recent: outages.recent.map((row) => withElapsed(row, now)),
  }
}
