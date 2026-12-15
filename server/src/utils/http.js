import { ZodError } from 'zod'
export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
export function ensure(condition, status = 404, message = 'Record not found') {
  if (!condition) throw new ApiError(status, message)
  return condition
}
export function send(res, data, status = 200) {
  return res.status(status).json({ data })
}
export function errors(err, _req, res, _next) {
  let status = 500,
    message = 'Something went wrong. Try again.'
  if (err instanceof ZodError) {
    status = 400
    message = err.issues[0].message
  } else if (err instanceof ApiError) {
    status = err.status
    message = err.message
  } else if (err.name === 'TimeoutError') {
    status = 400
    message = 'Hostname lookup timed out.'
  } else if (err.code === 11000) {
    status = 409
    message = err.keyPattern?.email
      ? 'This email is already registered.'
      : 'A matching record exists.'
  } else if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') {
    status = 400
    message = 'Invalid request body'
  } else if (err.name?.includes('Mongo') || err.name === 'MongooseError') {
    status = 503
    message = 'Database unavailable. Try again shortly.'
  }
  if (status >= 500) console.error('Request failed', err.name, err.code)
  res.status(status).json({ error: { message } })
}
