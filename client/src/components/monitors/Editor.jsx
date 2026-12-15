import { Modal } from '../ui/Modal'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { intervals, monitorSchema } from '../../../../shared/validation'
import { api } from '../../services/api'
import { Field, Button, Notice } from '../ui/Core'
export function Editor({ monitor, close, done }) {
  const demo = import.meta.env.VITE_DEMO === '1'
  const defaults = {
    name: '',
    url: demo ? 'https://demo.test/health' : '',
    intervalSeconds: 60,
    timeoutMs: 10000,
    expectedStatusCode: 200,
    notificationsEnabled: true,
  }
  if (monitor) for (const key in defaults) defaults[key] = monitor[key]
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: defaults, resolver: zodResolver(monitorSchema) })
  const num = (key) => register(key, { valueAsNumber: true })
  const title = monitor ? 'Edit monitor' : 'Add monitor'
  async function submit(values) {
    try {
      if (monitor) await api.patch('/monitors/' + monitor._id, values)
      else await api.post('/monitors', values)
      done(monitor ? 'Monitor updated' : 'Monitor added. Initial check scheduled.')
      close()
    } catch (e) {
      setError('root', { message: e.message })
    }
  }
  return (
    <Modal title={title} close={close}>
      <form onSubmit={handleSubmit(submit)} noValidate>
        <Field
          title="Monitor name"
          {...register('name')}
          placeholder="Production API"
          error={errors.name}
        />
        <Field
          title="Website URL"
          {...register('url')}
          type="url"
          placeholder="https://your-domain.com/health"
          hint={
            demo
              ? 'Local demo only. This endpoint returns 200. Expect 201 to simulate failure. Email delivery is disabled.'
              : 'Use an approved public host you have permission to monitor.'
          }
          error={errors.url}
        />
        <Field title="Check interval" error={errors.intervalSeconds}>
          <select {...num('intervalSeconds')}>
            {intervals.map((v) => (
              <option key={v} value={v}>
                {v / 60} min
              </option>
            ))}
          </select>
        </Field>
        <div className="pair">
          <Field
            title="Timeout (ms)"
            type="number"
            {...num('timeoutMs')}
            error={errors.timeoutMs}
            hint="1,000–30,000 ms"
          />
          <Field
            title="Expected HTTP status"
            type="number"
            {...num('expectedStatusCode')}
            error={errors.expectedStatusCode}
          />
        </div>
        <label className="check">
          <input type="checkbox" {...register('notificationsEnabled')} />
          Email notifications
        </label>
        <Notice message={errors.root?.message} />
        <Button variant="primary" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : monitor ? 'Save changes' : title}
        </Button>
      </form>
    </Modal>
  )
}
