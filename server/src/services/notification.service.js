import nodemailer from 'nodemailer'
import { Incident, Monitor, Notification, User } from '../models/index.js'
function escape(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}
export function message(from, to, incident, type) {
  const rows = [
    ['Monitor', incident.monitorName],
    ['Website', incident.url],
    ['Status', type],
    ['Reason', incident.errorMessage],
    ['Detected', incident.detectedAt.toISOString()],
  ]
  if (type === 'RECOVERED')
    rows.push(
      ['Recovered', incident.resolvedAt.toISOString()],
      ['Recorded downtime', incident.durationMs + ' ms'],
    )
  return {
    from,
    to,
    subject: '[IncidentPulse] ' + type + ' • ' + incident.monitorName,
    text: rows.map((r) => r.join(' — ')).join('\n'),
    html:
      '<h2>IncidentPulse</h2>' +
      rows.map(([k, v]) => '<p><strong>' + k + '</strong><br>' + escape(v) + '</p>').join(''),
  }
}
export function createMailer(env, transport) {
  const {
    SMTP_HOST: host,
    SMTP_PORT: port,
    SMTP_USER: user,
    SMTP_PASS: pass,
    EMAIL_FROM: from,
  } = env
  const smtp =
    transport ||
    (host && from && user && pass
      ? nodemailer.createTransport({
          host,
          port,
          secure: port === 465,
          requireTLS: port !== 465,
          auth: { user, pass },
          connectionTimeout: 5000,
          greetingTimeout: 5000,
          socketTimeout: 10000,
        })
      : null)
  let running
  async function deliver() {
    const item = await Notification.findOneAndUpdate(
      { deliveryStatus: 'PENDING' },
      { $set: { deliveryStatus: 'SENDING' } },
      { sort: { createdAt: 1, _id: 1 }, returnDocument: 'after' },
    )
    if (!item) return
    try {
      const [owner, monitor, incident] = await Promise.all([
        User.findById(item.userId),
        Monitor.findById(item.monitorId),
        Incident.findById(item.incidentId),
      ])
      if (!smtp || !owner?.emailNotificationsEnabled || !monitor?.notificationsEnabled) {
        item.deliveryStatus = 'SKIPPED'
        item.errorMessage = smtp ? 'Notifications disabled' : 'SMTP is not configured'
      } else {
        await smtp.sendMail(message(from, owner.email, incident, item.type))
        item.deliveryStatus = 'SENT'
        item.sentAt = new Date()
      }
    } catch {
      item.deliveryStatus = 'FAILED'
      item.errorMessage = 'Delivery failed. Check SMTP configuration.'
    }
    await item.save()
  }
  return {
    async recover() {
      await Notification.updateMany(
        { deliveryStatus: 'SENDING' },
        {
          $set: {
            deliveryStatus: 'FAILED',
            errorMessage: 'Delivery interrupted. Outcome unknown.',
          },
        },
      )
    },
    flush() {
      if (!running)
        running = deliver().finally(() => {
          running = null
        })
      return running
    },
    async stop() {
      await running
      smtp?.close?.()
    },
  }
}
