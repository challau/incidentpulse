import { NavLink, Link, Outlet, useLocation, Navigate } from 'react-router-dom'
import { useState, useEffect } from 'react'
import {
  LayoutDashboard,
  Monitor,
  TriangleAlert,
  ChartSpline,
  Settings,
  LogOut,
  Menu,
  Plus,
} from 'lucide-react'
import * as Dialog from '@radix-ui/react-dialog'
import { useAuth } from '../context/Auth'
import { Brand, Button } from '../components/ui/Core'
import { Editor } from '../components/monitors/Editor'
import { Problem } from '../pages/Problem'
const links = [
  ['dashboard', 'Overview', LayoutDashboard],
  ['monitors', 'Monitors', Monitor],
  ['incidents', 'Incidents', TriangleAlert],
  ['analytics', 'Analytics', ChartSpline],
  ['settings', 'Settings', Settings],
]
export default function Workspace() {
  const { user, logout, error } = useAuth()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false),
    [edit, setEdit] = useState(false),
    [revision, setRevision] = useState(0),
    [notice, notify] = useState('')
  const add = () => setEdit(true)
  useEffect(() => {
    const timer = setTimeout(() => notify(''), 4500)
    return () => clearTimeout(timer)
  }, [notice])
  if (user === undefined) return <main className="empty">Loading workspace…</main>
  if (error) return <Problem title="API unavailable" description={error} retry />
  if (!user) return <Navigate to="/login" replace state={{ protectedPage: true }} />
  const title = links.find(([path]) => pathname.startsWith('/' + path))?.[1]
  const signOut = () => logout().catch((e) => notify(e.message))
  const nav = (
    <>
      <Brand />
      <nav>
        {links.map(([route, text, Icon]) => (
          <NavLink onClick={() => setOpen(false)} key={route} to={'/' + route}>
            <Icon />
            {text}
          </NavLink>
        ))}
      </nav>
      <button onClick={signOut}>
        <LogOut />
        Log out
      </button>
    </>
  )
  return (
    <div className="workspace">
      <aside className="side">{nav}</aside>
      <div className="content">
        <header className="top between">
          <div className="actions">
            <Dialog.Root open={open} onOpenChange={setOpen}>
              <Dialog.Trigger className="mobile icon" aria-label="Open navigation">
                <Menu />
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="shade" />
                <Dialog.Content aria-describedby={undefined} className="side drawer">
                  <Dialog.Title className="sr-only">Navigation</Dialog.Title>
                  {nav}
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
            <h1>{title}</h1>
          </div>
          <div className="actions">
            <Button variant="primary" onClick={add}>
              <Plus />
              Add monitor
            </Button>
            <Link to="/settings" className="avatar" aria-label={'Profile for ' + user.name}>
              {user.name.slice(0, 1).toUpperCase()}
            </Link>
          </div>
        </header>
        <main>
          <Outlet context={{ add, notify, signOut, monitorRevision: revision }} />
        </main>
      </div>
      {edit && (
        <Editor
          close={() => setEdit(false)}
          done={(text) => {
            setRevision((v) => v + 1)
            notify(text)
          }}
        />
      )}
      {notice && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
    </div>
  )
}
