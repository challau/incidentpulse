import { Component } from 'react'
import { Link } from 'react-router-dom'
import { Brand, Button } from '../components/ui/Core'
export function Problem({
  title = '404 · Page not found',
  description = 'This page does not exist.',
  retry,
}) {
  return (
    <main className="auth">
      <Brand />
      <h1>{title}</h1>
      <p>{description}</p>
      {retry ? (
        <Button onClick={() => location.reload()}>Retry</Button>
      ) : (
        <Link to="/" className="btn">
          Return home
        </Link>
      )}
    </main>
  )
}
export class Boundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <Problem title="Something went wrong" description="Reload to reopen your workspace." retry />
    ) : (
      this.props.children
    )
  }
}
