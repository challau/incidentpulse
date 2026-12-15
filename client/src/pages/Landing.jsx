import {
  ArrowRight,
  Globe2,
  BellRing,
  ChartNoAxesCombined,
  ArrowDown,
  Activity,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { Brand } from '../components/ui/Core'
import { Wave } from '../components/ui/Wave'
import { useAuth } from '../context/Auth'
const features = [
  [
    Globe2,
    'Uptime monitoring',
    'Check websites and APIs every minute, even when your browser is closed.',
  ],
  [
    BellRing,
    'Incident alerts',
    'Get an email after three consecutive failures and another when service returns.',
  ],
  [
    ChartNoAxesCombined,
    'Performance analytics',
    'Trace slow responses, measure availability and review recorded downtime.',
  ],
]
export default function Landing() {
  const { user } = useAuth()
  const target = user ? '/dashboard' : '/register'
  return (
    <div className="landing" data-demo={import.meta.env.VITE_DEMO}>
      <header>
        <nav className="between wrap">
          <Brand />
          <div className="anchors">
            <a href="#features">Features</a>
            <a href="#how">How it works</a>
          </div>
          <div className="actions">
            {!user && <Link to="/login">Log in</Link>}
            <Link className="btn primary" to={target}>
              {user ? 'Dashboard' : 'Get started'}
              <ArrowRight />
            </Link>
          </div>
        </nav>
      </header>
      <main>
        <section className="hero">
          <Wave />
          <div className="pitch">
            <div className="eyebrow">
              <Activity size={16} /> Website & API monitoring
            </div>
            <h1>
              Monitor websites.
              <br />
              <span>Manage incidents.</span>
            </h1>
            <p>
              Detect failures before your users do. Track uptime, response times, and recovery in
              one dashboard.
            </p>
            <div className="actions">
              <Link to={target} className="btn primary">
                {user ? 'View dashboard' : 'Start monitoring'} <ArrowRight />
              </Link>
              <a className="btn secondary" href="#how">
                How it works <ArrowDown />
              </a>
            </div>
          </div>
        </section>
        <section className="features wrap" id="features">
          {features.map(([Icon, title, text]) => (
            <article key={title}>
              <Icon />
              <h2>{title}</h2>
              <p>{text}</p>
            </article>
          ))}
        </section>
        <section id="how" className="wrap how">
          <h2>How it works</h2>
          <ol>
            {[
              'Add an approved website or API and choose the HTTP status you expect.',
              'Set a check interval from one to thirty minutes. Review each result in your dashboard.',
              'Acknowledge outages and add investigation notes. The next successful check resolves the incident.',
            ].map((v, i) => (
              <li key={v}>
                <span>0{i + 1}</span>
                {v}
              </li>
            ))}
          </ol>
          <Link className="btn primary" to={target}>
            {user ? 'Dashboard' : 'Create account'}
            <ArrowRight />
          </Link>
        </section>
      </main>
      <footer className="wrap between">
        <Brand />
        Monitor Websites. Detect Failures. Manage Incidents.
      </footer>
    </div>
  )
}
