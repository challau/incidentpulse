import { it, expect } from 'vitest'
import { createEngine, nextDueAt } from '../../src/services/monitoring.service.js'

it.each([
  ['manual check before the next slot', -10000, 0],
  ['on-time completion', 0, 60000],
  ['slow request', 30000, 60000],
  ['completion exactly on a later slot', 60000, 120000],
  ['overdue after restart', 201000, 240000],
])('maintains a one-minute cadence for %s', (_, elapsed, expected) => {
  const due = new Date('2026-01-01T00:00:00Z')
  expect(nextDueAt(due, new Date(+due + elapsed), 60)).toEqual(new Date(+due + expected))
})

it('bounds concurrency and releases slots even after a failed operation', async () => {
  const engine = createEngine(null, 2)
  const pending = Promise.withResolvers()
  const first = engine.exclusive('first', () => pending.promise)
  const second = engine.exclusive('second', () => pending.promise)
  await expect(engine.exclusive('third', () => true)).rejects.toMatchObject({ status: 409 })
  pending.resolve()
  await Promise.all([first, second])
  await expect(
    engine.exclusive('first', () => {
      throw new Error('interrupted')
    }),
  ).rejects.toThrow('interrupted')
  await expect(engine.exclusive('first', () => true)).resolves.toBe(true)
  await engine.stop()
  await expect(engine.exclusive('first', () => true)).rejects.toMatchObject({ status: 503 })
})
