import dns from 'node:dns/promises'
import ipaddr from 'ipaddr.js'
import { ensure, ApiError } from '../utils/http.js'
import { monitorSchema } from '../../../shared/validation.js'
export function isPublic(address) {
  if (!ipaddr.isValid(address)) return false
  const ip = ipaddr.parse(address)
  if (ip.range() !== 'unicast') return false
  if (ip.kind() === 'ipv4') return address !== '168.63.129.16'
  return (
    ip.match(ipaddr.parse('2000::'), 3) &&
    !['2001::/23', '2001:db8::/32', '2002::/16', '3fff::/20'].some((c) =>
      ip.match(ipaddr.parseCIDR(c)),
    )
  )
}
export function destinationPolicy(hosts, lookup = dns.lookup) {
  return async (raw, signal) => {
    const url = new URL(monitorSchema.shape.url.parse(raw))
    const host = url.hostname
    ensure(
      hosts.includes(host) &&
        host.includes('.') &&
        !ipaddr.isValid(host) &&
        !/(^|\.)(local|internal|localhost|home|arpa|lan|invalid|test|example|onion)$/.test(host),
      400,
      'Use an approved public hostname.',
    )
    let records
    try {
      signal.throwIfAborted()
      records = await Promise.race([
        lookup(host, { all: true, verbatim: true }),
        new Promise((_, reject) =>
          signal.addEventListener('abort', () => reject(signal.reason), { once: true }),
        ),
      ])
    } catch {
      if (signal.aborted) throw signal.reason
      throw new ApiError(400, 'Hostname could not be resolved.')
    }
    ensure(
      records.length && records.every((r) => isPublic(r.address)),
      400,
      'Only public addresses are allowed.',
    )
    return { url, address: records[0].address, family: records[0].family }
  }
}
