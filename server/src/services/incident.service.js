import { Incident, Notification, User } from '../models/index.js'
export function withElapsed(incident, now = new Date()) {
  // Recovery can commit between capturing the report time and reading incidents.
  const elapsedMs = Math.max(0, now - incident.detectedAt)
  if (incident.resolvedAt > now || incident.acknowledgedAt > now) {
    const acknowledged = incident.acknowledgedAt && incident.acknowledgedAt <= now
    return {
      ...incident,
      active: true,
      status: acknowledged ? 'ACKNOWLEDGED' : 'OPEN',
      acknowledgedAt: acknowledged ? incident.acknowledgedAt : null,
      resolvedAt: null,
      durationMs: null,
      elapsedMs,
    }
  }
  return { ...incident, elapsedMs: incident.durationMs ?? elapsedMs }
}
async function queue(monitor, incident, type, session) {
  const user = await User.findById(monitor.userId).session(session)
  if (!monitor.notificationsEnabled || !user?.emailNotificationsEnabled) return
  await Notification.create(
    [{ userId: monitor.userId, monitorId: monitor.id, incidentId: incident.id, type }],
    { session },
  )
}
export async function transition(monitor, check, session) {
  const at = check.checkedAt
  if (!check.success) {
    monitor.consecutiveFailures++
    if (monitor.consecutiveFailures !== 3) return
    monitor.status = 'DOWN'
    const [incident] = await Incident.create(
      [
        {
          userId: monitor.userId,
          monitorId: monitor.id,
          monitorName: monitor.name,
          url: monitor.url,
          errorMessage: check.errorMessage,
          statusCode: check.statusCode,
          detectedAt: at,
          timeline: [{ event: 'Three consecutive checks failed', at }],
        },
      ],
      { session },
    )
    await queue(monitor, incident, 'DOWN', session)
    return
  }
  monitor.status = 'UP'
  monitor.consecutiveFailures = 0
  const incident = await Incident.findOne({ monitorId: monitor.id, active: true }).session(session)
  if (!incident) return
  Object.assign(incident, {
    status: 'RESOLVED',
    active: false,
    resolvedAt: at,
    durationMs: Math.max(0, +at - incident.detectedAt),
  })
  incident.timeline.push({ event: 'Automatically resolved by successful check', at })
  await incident.save({ session })
  await queue(monitor, incident, 'RECOVERED', session)
}
