export function startJobs(engine, mailer) {
  function tick() {
    engine.tick().catch((err) => console.error('Scheduler unavailable', err.name))
    mailer.flush().catch((err) => console.error('Notification queue unavailable', err.name))
  }
  const timer = setInterval(tick, 1000)
  tick()
  return async () => {
    clearInterval(timer)
    await engine.stop()
    await mailer.stop()
  }
}
