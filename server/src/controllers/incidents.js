import { Incident, Notification } from '../models/index.js'
import { note } from '../../../shared/validation.js'
import { send, ensure } from '../utils/http.js'
import { incidentQuery, pageOf, pattern, since } from '../validators/query.js'
import { withElapsed } from '../services/incident.service.js'
const owned = (req) => ({ _id: req.params.id, userId: req.user._id })
export async function list(req, res) {
  const q = incidentQuery.parse(req.query),
    filter = { userId: req.user._id }
  if (q.monitorId) filter.monitorId = q.monitorId
  if (q.status === 'ACTIVE') filter.active = true
  else if (q.status) filter.status = q.status
  if (q.range !== 'all') filter.detectedAt = { $gte: since(q.range) }
  if (q.search) {
    const regex = pattern(q.search)
    filter.$or = [
      { monitorName: regex },
      { errorMessage: regex },
      { $expr: { $regexMatch: { input: { $toString: '$_id' }, regex } } },
    ]
  }
  const [rows, total] = await Promise.all([
    Incident.find(filter)
      .select('-notes -timeline')
      .sort({ detectedAt: -1, _id: -1 })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .lean(),
    Incident.countDocuments(filter),
  ])
  const now = new Date()
  send(
    res,
    pageOf(
      rows.map((row) => withElapsed(row, now)),
      total,
      q,
    ),
  )
}
export async function get(req, res) {
  const incident = ensure(await Incident.findOne(owned(req)).lean())
  const notifications = await Notification.find({
    userId: req.user._id,
    incidentId: incident._id,
  }).sort({ createdAt: 1 })
  send(res, { ...withElapsed(incident), notifications })
}
export async function acknowledge(req, res) {
  const at = new Date()
  const incident = await Incident.findOneAndUpdate(
    { ...owned(req), status: 'OPEN' },
    {
      $set: { status: 'ACKNOWLEDGED', acknowledgedAt: at },
      $push: { timeline: { event: 'Acknowledged', at } },
    },
    { returnDocument: 'after' },
  )
  if (!incident) {
    ensure(await Incident.exists(owned(req)))
    ensure(false, 409, 'Only open incidents can be acknowledged.')
  }
  send(res, incident)
}
export async function addNote(req, res) {
  const { text } = note.parse(req.body)
  const at = new Date()
  const incident = await Incident.findOneAndUpdate(
    owned(req),
    { $push: { notes: { text, at }, timeline: { event: 'Investigation note added', at } } },
    { returnDocument: 'after' },
  )
  send(res, ensure(incident), 201)
}
