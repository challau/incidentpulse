import { HealthCheck, Incident, Monitor } from '../models/index.js'
import { since } from '../validators/query.js'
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
export async function withPerformance(userId, monitors, from) {
  const rows = await HealthCheck.aggregate([
    {
      $match: { userId, monitorId: { $in: monitors.map((m) => m._id) }, checkedAt: { $gte: from } },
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
export async function summary(userId, key, monitorId) {
  const now = new Date(),
    from = since(key, now)
  const scope = monitorId ? { userId, monitorId } : { userId }
  const checks = { ...scope, checkedAt: { $gte: from, $lte: now } }
  const incidents = {
    ...scope,
    detectedAt: { $lte: now },
    $or: [{ active: true }, { resolvedAt: { $gte: from } }],
  }
  const bucketCount = { '24h': 24, '7d': 28, '30d': 30 }[key],
    width = (now - from) / bucketCount
  const bucket = (field) => ({
    $min: [bucketCount - 1, { $floor: { $divide: [{ $subtract: [field, from] }, width] } }],
  })
  const [[history], [outages], statuses] = await Promise.all([
    HealthCheck.aggregate([
      { $match: checks },
      {
        $facet: {
          summary: [{ $group: { _id: null, ...measures } }],
          trend: [{ $group: { _id: bucket('$checkedAt'), ...measures } }],
        },
      },
    ]),
    Incident.aggregate([
      { $match: incidents },
      {
        $facet: {
          summary: [
            {
              $group: {
                _id: null,
                total: { $sum: 1 },
                active: { $sum: { $cond: ['$active', 1, 0] } },
                downtime: {
                  $sum: {
                    $subtract: [{ $ifNull: ['$resolvedAt', now] }, { $max: ['$detectedAt', from] }],
                  },
                },
              },
            },
          ],
          trend: [
            { $match: { detectedAt: { $gte: from } } },
            { $group: { _id: bucket('$detectedAt'), count: { $sum: 1 } } },
          ],
          recent: [
            { $sort: { detectedAt: -1 } },
            { $limit: 5 },
            { $project: { notes: 0, timeline: 0 } },
          ],
        },
      },
    ]),
    Monitor.aggregate([
      { $match: { userId, deletedAt: null, ...(monitorId ? { _id: monitorId } : {}) } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ])
  const trend = Array.from({ length: bucketCount }, (_, i) => ({
    at: new Date(+from + i * width),
    ...metrics(history.trend.find((t) => t._id === i)),
    incidents: outages.trend.find((t) => t._id === i)?.count || 0,
  }))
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
    trend,
    recent: outages.recent,
  }
}
