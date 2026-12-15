import { useOutletContext } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { profile, changePassword, preferences } from '../../../shared/validation'
import { useAuth } from '../context/Auth'
import { api } from '../services/api'
import { Field, Notice, Panel, Button } from '../components/ui/Core'
function Group({ schema, title, endpoint, defaults, children }) {
  const { setUser } = useAuth(),
    { notify } = useOutletContext()
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { isSubmitting, errors },
  } = useForm({ defaultValues: defaults, resolver: zodResolver(schema) })
  async function submit(values) {
    try {
      setUser(await api.patch('/users/' + endpoint, values))
      notify('Changes saved')
      if (endpoint === 'password') reset()
    } catch (e) {
      setError('root', { message: e.message })
    }
  }
  return (
    <Panel title={title}>
      <form noValidate className="inset" onSubmit={handleSubmit(submit)}>
        {children(register, errors)}
        <Notice message={errors.root?.message} />
        <Button disabled={isSubmitting}>Save changes</Button>
      </form>
    </Panel>
  )
}
export default function Settings() {
  const { user } = useAuth(),
    { signOut } = useOutletContext()
  return (
    <div className="settings">
      <Group title="Profile" endpoint="profile" defaults={{ name: user.name }} schema={profile}>
        {(reg, e) => (
          <>
            <p>{user.email}</p>
            <Field title="Full name" {...reg('name')} error={e.name} />
          </>
        )}
      </Group>
      <Group
        title="Notifications"
        endpoint="preferences"
        schema={preferences}
        defaults={{ emailNotificationsEnabled: user.emailNotificationsEnabled }}
      >
        {(reg) => (
          <label className="check">
            <input type="checkbox" {...reg('emailNotificationsEnabled')} />
            Allow downtime and recovery emails for enabled monitors
          </label>
        )}
      </Group>
      <Group title="Change password" endpoint="password" schema={changePassword}>
        {(reg, e) => (
          <>
            <Field
              title="Current password"
              type="password"
              autoComplete="current-password"
              {...reg('currentPassword')}
              error={e.currentPassword}
            />
            <Field
              title="New password"
              type="password"
              autoComplete="new-password"
              {...reg('password')}
              error={e.password}
              hint="8+ characters, uppercase, lowercase and a number."
            />
          </>
        )}
      </Group>
      <Button onClick={signOut}>Log out of all sessions</Button>
    </div>
  )
}
