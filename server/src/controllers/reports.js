import { metricTrend, summary } from '../services/analytics.service.js'
import { range, since } from '../validators/query.js'
import { send } from '../utils/http.js'
import { HealthCheck } from '../models/index.js'
export async function stats(req, res) {
  send(res, await summary(req.user._id, range.parse(req.query.range)))
}
export async function activity(req, res) {
  const now = new Date()
  const checks = await HealthCheck.find({
    userId: req.user._id,
    checkedAt: { $gte: since(range.parse(req.query.range), now), $lte: now },
  })
    .sort({ checkedAt: -1, _id: -1 })
    .limit(8)
    .populate('monitorId', 'name deletedAt')
  send(res, checks)
}
export const trend = (type) => async (req, res) => {
  const field = type === 'response-time' ? 'average' : type
  send(res, await metricTrend(req.user._id, range.parse(req.query.range), field))
}
