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
import { useAuth } from '../context/Auth'
const features = [
  [
    Globe2,
    'Uptime monitoring',
    'The server checks your endpoints as often as once a minute, even with your browser closed.',
  ],
  [
    BellRing,
    'Incident alerts',
    'Enable email alerts for three consecutive failures and for the first successful check after an outage.',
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
          <div className="pitch">
            <div className="eyebrow">
              <Activity size={16} /> Website & API monitoring
            </div>
            <h1>
              Catch outages early.
              <br />
              <span>Track every recovery.</span>
            </h1>
            <p>
              Check your websites and APIs on a schedule. See what failed, add investigation notes
              and follow each incident through recovery.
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
          <figure>
            <img
              src="/overview.png"
              width="1360"
              height="860"
              alt="Demo dashboard showing monitor status, check-based uptime and an active incident"
            />
            <figcaption>IncidentPulse overview · Local demo</figcaption>
          </figure>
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
        <a href="#how">How it works ↑</a>
      </footer>
    </div>
  )
}
