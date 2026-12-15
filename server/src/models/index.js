import mongoose from 'mongoose'
import { monitorDefaults } from '../../../shared/validation.js'
const { Schema, model } = mongoose
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name, required: true })
const requiredString = { type: String, required: true }
const user = new Schema(
  {
    name: requiredString,
    email: { ...requiredString, unique: true },
    passwordHash: { ...requiredString, select: false },
    tokenVersion: { type: Number, default: 0 },
    emailNotificationsEnabled: { type: Boolean, default: true },
  },
  { timestamps: true },
)
export const User = model('User', user)
const monitor = new Schema(
  {
    userId: ref('User'),
    name: requiredString,
    url: requiredString,
    intervalSeconds: { type: Number, default: monitorDefaults.intervalSeconds },
    timeoutMs: { type: Number, default: monitorDefaults.timeoutMs },
    expectedStatusCode: { type: Number, default: monitorDefaults.expectedStatusCode },
    status: { type: String, enum: ['PENDING', 'UP', 'DOWN', 'PAUSED'], default: 'PENDING' },
    consecutiveFailures: { type: Number, default: 0 },
    lastStatusCode: Number,
    lastResponseTimeMs: Number,
    lastCheckedAt: Date,
    lastError: String,
    nextCheckAt: { type: Date, default: Date.now },
    notificationsEnabled: { type: Boolean, default: monitorDefaults.notificationsEnabled },
    previousStatus: String,
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
)
monitor.index({ userId: 1, deletedAt: 1, name: 1 })
monitor.index({ deletedAt: 1, nextCheckAt: 1 })
export const Monitor = model('Monitor', monitor)
const check = new Schema({
  userId: ref('User'),
  monitorId: ref('Monitor'),
  success: { type: Boolean, required: true },
  statusCode: Number,
  responseTimeMs: Number,
  errorType: String,
  errorMessage: String,
  checkedAt: { type: Date, required: true },
})
check.index({ monitorId: 1, checkedAt: -1 })
check.index({ userId: 1, checkedAt: -1 })
export const HealthCheck = model('HealthCheck', check)
const incident = new Schema(
  {
    userId: ref('User'),
    monitorId: ref('Monitor'),
    monitorName: requiredString,
    url: requiredString,
    status: { type: String, enum: ['OPEN', 'ACKNOWLEDGED', 'RESOLVED'], default: 'OPEN' },
    active: { type: Boolean, default: true },
    severity: { type: String, default: 'HIGH' },
    errorMessage: requiredString,
    statusCode: Number,
    detectedAt: Date,
    acknowledgedAt: Date,
    resolvedAt: Date,
    durationMs: Number,
    notes: [{ text: String, at: Date }],
    timeline: [{ event: String, at: Date }],
  },
  { timestamps: true },
)
incident.index({ monitorId: 1 }, { unique: true, partialFilterExpression: { active: true } })
incident.index({ userId: 1, status: 1, detectedAt: -1 })
incident.index({ userId: 1, detectedAt: -1 })
export const Incident = model('Incident', incident)
const notification = new Schema(
  {
    userId: ref('User'),
    monitorId: ref('Monitor'),
    incidentId: ref('Incident'),
    type: { type: String, enum: ['DOWN', 'RECOVERED'], required: true },
    deliveryStatus: {
      type: String,
      enum: ['PENDING', 'SENDING', 'SENT', 'FAILED', 'SKIPPED'],
      default: 'PENDING',
    },
    sentAt: Date,
    errorMessage: String,
  },
  { timestamps: true },
)
notification.index({ incidentId: 1, type: 1 }, { unique: true })
notification.index({ deliveryStatus: 1, createdAt: 1 })
export const Notification = model('Notification', notification)
