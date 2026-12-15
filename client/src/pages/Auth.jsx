import { Link, Navigate, useNavigate, useLocation } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { login, signUp } from '../../../shared/validation'
import { useAuth } from '../context/Auth'
import { api } from '../services/api'
import { Brand, Button, Field, Notice } from '../components/ui/Core'
export default function Auth({ signup = false }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(signup ? signUp : login) })
  const { user, setUser } = useAuth(),
    navigate = useNavigate()
  const { state } = useLocation()
  const title = signup ? 'Create account' : 'Log in'
  if (user) return <Navigate to="/dashboard" replace />
  async function submit(values) {
    delete values.confirmPassword
    try {
      setUser(await api.post(signup ? '/auth/register' : '/auth/login', values))
      navigate('/dashboard', { replace: true })
    } catch (e) {
      setError('root', { message: e.message })
    }
  }
  const field = (key, title, type, autoComplete, hint) => (
    <Field
      {...register(key)}
      error={errors[key]}
      title={title}
      type={type}
      autoComplete={autoComplete}
      hint={hint}
    />
  )
  return (
    <main className="auth">
      <Brand />
      <div className="panel">
        <h1>{signup ? 'Create your account' : 'Welcome back'}</h1>
        <p>
          {signup
            ? 'Start monitoring your websites and APIs.'
            : state?.protectedPage
              ? 'Sign in to access this protected workspace.'
              : 'Log in to your monitoring workspace.'}
        </p>
        <form noValidate onSubmit={handleSubmit(submit)}>
          {signup && field('name', 'Full name', 'text', 'name')}
          {field('email', 'Email', 'email', 'email')}
          {field(
            'password',
            'Password',
            'password',
            signup ? 'new-password' : 'current-password',
            signup ? '8+ characters, uppercase, lowercase and a number.' : null,
          )}
          {signup && field('confirmPassword', 'Confirm password', 'password', 'new-password')}
          <Notice message={errors.root?.message} />
          <Button variant="primary" disabled={isSubmitting}>
            {isSubmitting ? 'Please wait…' : title}
          </Button>
        </form>
        <p>
          {signup ? 'Already have an account?' : 'New to IncidentPulse?'}{' '}
          <Link to={signup ? '/login' : '/register'}>{signup ? 'Log in' : 'Create account'}</Link>
        </p>
      </div>
    </main>
  )
}
