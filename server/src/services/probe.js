import http from 'node:http'
import https from 'node:https'
const maxBytes = 1024 * 1024
// Connect directly to the validated IP. Keep the original HTTP Host and TLS identity.
export function requestStatus({ url, address, family }, signal) {
  return new Promise((resolve, reject) => {
    const tls = url.protocol === 'https:'
    const request = (tls ? https : http).request(
      {
        hostname: address,
        family,
        port: url.port || (tls ? 443 : 80),
        servername: tls ? url.hostname : undefined,
        headers: {
          Host: url.host,
          'User-Agent': 'IncidentPulse/1.0',
          'Accept-Encoding': 'identity',
        },
        path: url.pathname + url.search,
        method: 'GET',
        agent: false,
        signal,
        maxHeaderSize: 16384,
      },
      (response) => {
        let size = 0
        function tooLarge() {
          const err = Object.assign(new Error('Response too large'), {
            code: 'LIMIT',
            statusCode: response.statusCode,
          })
          reject(err)
          response.destroy()
        }
        response.on('error', reject)
        if (Number(response.headers['content-length']) > maxBytes) return tooLarge()
        response.on('data', (chunk) => {
          size += chunk.length
          if (size > maxBytes) tooLarge()
        })
        response.on('end', () => resolve(response.statusCode))
      },
    )
    request.on('error', reject)
    request.on('upgrade', (_res, socket) => {
      socket.destroy()
      reject(new Error('Unsupported upgrade'))
    })
    request.end()
  })
}
export function makeProbe(resolve, request = requestStatus) {
  return async (monitor) => {
    const start = performance.now(),
      signal = AbortSignal.timeout(monitor.timeoutMs)
    let statusCode = null,
      errorType = null,
      errorMessage = null
    try {
      const target = await resolve(monitor.url, signal)
      statusCode = await request(target, signal)
      if (statusCode !== monitor.expectedStatusCode) {
        errorType = 'HTTP'
        errorMessage = 'Expected HTTP ' + monitor.expectedStatusCode + ', received ' + statusCode
      }
    } catch (err) {
      statusCode = err.statusCode ?? null
      if (signal.aborted) {
        errorType = 'TIMEOUT'
        errorMessage = 'Request timed out'
      } else if (err.code === 'LIMIT') {
        errorType = 'SIZE'
        errorMessage = 'Response exceeded 1 MiB'
      } else if (err.status === 400) {
        errorType = 'DESTINATION'
        errorMessage = err.message
      } else {
        errorType = 'NETWORK'
        errorMessage = 'Could not complete the connection'
      }
    }
    return {
      success: !errorType,
      statusCode,
      responseTimeMs: Math.round(performance.now() - start),
      errorType,
      errorMessage,
      checkedAt: new Date(),
    }
  }
}
