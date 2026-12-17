import { useState } from 'react'
import { useParams, Link, useOutletContext } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { note } from '../../../shared/validation'
import { useData } from '../hooks/useData'
import { api } from '../services/api'
import { date, elapsed, label } from '../utils/format'
import { Button, Panel, State, Status, Stats, Field, Notice } from '../components/ui/Core'
export default function Incident() {
  const { id } = useParams(),
    { notify } = useOutletContext(),
    path = '/incidents/' + id
  const q = useData(path)
  const [acknowledging, setAcknowledging] = useState(false)
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(note) })
  async function submit(values) {
    try {
      await api.post(path + '/notes', values)
      reset()
      q.refresh()
      notify('Note added')
    } catch (e) {
      setError('root', { message: e.message })
    }
  }
  async function acknowledge() {
    setAcknowledging(true)
    try {
      await api.patch(path + '/acknowledge')
      q.refresh()
      notify('Incident acknowledged')
    } catch (e) {
      notify(e.message)
    } finally {
      setAcknowledging(false)
    }
  }
  return (
    <State query={q}>
      {(i) => (
        <>
          <Link to="/incidents">← All incidents</Link>
          <div className="between detail">
            <div>
              <h2>
                {i.monitorName} · #{id.slice(-7)}
              </h2>
              <p>{i.url}</p>
            </div>
            <Status value={i.status} />
          </div>
          <Panel
            title={i.errorMessage}
            action={
              i.status === 'OPEN' && (
                <Button variant="primary" disabled={acknowledging} onClick={acknowledge}>
                  Acknowledge
                </Button>
              )
            }
          >
            <div className="inset">
              HTTP {i.statusCode ?? 'N/A'} · {label(i.severity)} severity ·{' '}
              {i.active
                ? 'Automatically resolves after a successful check.'
                : 'Automatically resolved by a successful check.'}
            </div>
          </Panel>
          <Stats
            items={[
              ['Detected', date(i.detectedAt)],
              ['Resolved', date(i.resolvedAt)],
              ['Recorded duration', elapsed(i)],
            ]}
          />
          <div className="pair">
            <Panel title="Activity timeline" className="timeline">
              {i.timeline.map((t) => (
                <div key={t._id} className="item">
                  {t.event}
                  <small>{date(t.at)}</small>
                </div>
              ))}
            </Panel>
            <Panel title="Email notifications">
              {i.notifications.length ? (
                i.notifications.map((n) => (
                  <div key={n._id} className="item">
                    <div>
                      {label(n.type)}
                      <small>{n.errorMessage || date(n.sentAt)}</small>
                    </div>
                    <Status value={n.deliveryStatus} />
                  </div>
                ))
              ) : (
                <p className="inset">No email queued.</p>
              )}
            </Panel>
          </div>
          <Panel title="Investigation notes">
            {i.notes.map((n) => (
              <div className="item" key={n._id}>
                {n.text}
                <small>{date(n.at)}</small>
              </div>
            ))}
            <form className="inset" onSubmit={handleSubmit(submit)}>
              <Field title="Add a note" error={errors.text}>
                <textarea {...register('text')} rows="3" />
              </Field>
              <Notice message={errors.root?.message} />
              <Button variant="primary" disabled={isSubmitting}>
                Save note
              </Button>
            </form>
          </Panel>
        </>
      )}
    </State>
  )
}
