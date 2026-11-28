
import { useCallback, useEffect, useState } from 'react'
import { RegistrationPage } from './auth/RegistrationPage'
import { LoginPage } from './auth/LoginPage'
import { AuthHeader } from './auth/AuthHeader'
import { useAuth } from './auth/AuthContext'
import { homeFor } from './auth/types'
import { CreateProjectPage } from './components/projects/create/CreateProjectPage'
import { Dashboard } from './components/dashboard/Dashboard'
import { OverviewDashboard } from './components/dashboard/overview/OverviewDashboard'
import { KanbanBoard } from './components/kanban/board/KanbanBoard'
import { ProjectSettingsPage } from './components/projects/settings/ProjectSettingsPage'
import type { HomeLink, NavigateTo } from './models/navigation/NavigationTypes'
import './App.scss'

type Route = { path: string; email?: string; notice?: string }

type Navigate = (
  path: string,
  options?: { email?: string; notice?: string; replace?: boolean },
) => void

function Redirect({ to, navigate }: { to: string; navigate: Navigate }) {
  useEffect(() => navigate(to, { replace: true }), [to, navigate])
  return <p role="status">Přesměrováváme…</p>
}

const overviewLinks: HomeLink[] = [
  { path: '/dashboard', label: 'Přehled' },
  { path: '/projects', label: 'Moje projekty' },
]

/** Navigace mezi studentskými přehledy zachovává běžné chování odkazů. */
function OverviewNavigation({ currentPath, onNavigate }: {
  currentPath: string
  onNavigate: NavigateTo
}) {
  return (
    <nav className="overview-nav" aria-label="Hlavní navigace">
      {overviewLinks.map(item => (
        <a
          key={item.path}
          href={item.path}
          aria-current={currentPath === item.path ? 'page' : undefined}
          onClick={event => {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return
            event.preventDefault()
            if (currentPath !== item.path) onNavigate(item.path)
          }}
        >
          {item.label}
        </a>
      ))}
    </nav>
  )
}

/** Volí stránky podle ověřené identity a typu účtu. */
function App() {
  const { state, refresh, signOut } = useAuth()

  const [route, setRoute] = useState<Route>({
    path: window.location.pathname,
  })

  const navigate = useCallback<Navigate>((path, options = {}) => {
    window.history[options.replace ? 'replaceState' : 'pushState'](
      null,
      '',
      path,
    )
    setRoute({ path, email: options.email, notice: options.notice })
  }, [])

  useEffect(() => {
    const back = () => setRoute({ path: window.location.pathname })

    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [])

  useEffect(() => {
    const heading = document.querySelector<HTMLElement>('main h2')
    heading?.setAttribute('tabindex', '-1')
    heading?.focus()
  }, [route.path, state.status])

  let content

  if (state.status === 'loading') {
    content = <p role="status">Ověřujeme přihlášení…</p>
  } else if (state.status === 'error') {
    content = (
      <section>
        <h2>Přihlášení se nepodařilo ověřit</h2>
        <p role="alert">
          Zkontrolujte připojení a zkuste to znovu.
        </p>
        <button onClick={() => void refresh()}>Zkusit znovu</button>
      </section>
    )
  } else if (state.status === 'loggingOut') {
    content = <p role="status">Odhlašujeme…</p>
  } else if (state.status === 'logoutError') {
    content = (
      <section>
        <h2>Odhlášení se nepodařilo potvrdit</h2>
        <p role="alert">
          Zkontrolujte připojení a zkuste to znovu.
        </p>
        <button onClick={() => void signOut()}>
          Zkusit odhlášení znovu
        </button>
      </section>
    )
  } else if (state.status === 'anonymous') {
    if (route.path === '/register') {
      content = (
        <RegistrationPage
          onLogin={() => navigate('/login')}
          onRegistered={(user) =>
            navigate('/login', {
              email: user.email,
              notice: 'Účet je vytvořený. Teď se můžete přihlásit.',
            })
          }
        />
      )
    } else if (route.path === '/login') {
      content = (
        <LoginPage
          initialEmail={route.email}
          notice={
            route.notice
            ?? (state.notice === 'expired'
              ? 'Přihlášení již neplatí. Přihlaste se znovu.'
              : state.notice === 'loggedOut'
                ? 'Byli jste odhlášeni.'
                : undefined)
          }
          onRegister={() => navigate('/register')}
        />
      )
    } else {
      content = <Redirect to="/login" navigate={navigate} />
    }
  } else if (state.status === 'authenticated') {
    const { user } = state.identity
    const home = homeFor(user)
    const homeLabel = user.accountType === 'STUDENT' ? 'Moje projekty' : 'Můj přehled'
    // Drobečková navigace projektů vede na seznam, nikoli na úvodní přehled.
    const projectHome = user.accountType === 'STUDENT' ? '/projects' : home

    const boardMatch = route.path.match(/^\/board\/(\d+)$/)
    const projectId = boardMatch ? Number(boardMatch[1]) : null
    const creatingProject = route.path === '/projects/new'
    const settingsMatch = route.path.match(/^\/projects\/(\d{1,9})\/settings$/)

    const wrongType =
      (user.accountType === 'STUDENT' && route.path === '/teaching')
      || (user.accountType !== 'STUDENT' &&
        (route.path === '/dashboard' || route.path === '/projects' || creatingProject))

    if (
      route.path === '/'
      || route.path === '/login'
      || route.path === '/register'
    ) {
      content = <Redirect to={home} navigate={navigate} />
    } else {
      content = (
        <>
          <AuthHeader />
          {user.accountType === 'STUDENT' && (route.path === '/dashboard' || route.path === '/projects') && (
            <OverviewNavigation currentPath={route.path} onNavigate={navigate} />
          )}

          {wrongType ? (
            <section>
              <h2>Přístup odepřen</h2>
              <p>Tento pohled není určen pro váš typ účtu.</p>
              <a
                href={home}
                onClick={(event) => {
                  event.preventDefault()
                  navigate(home)
                }}
              >
                Přejít na můj přehled
              </a>
            </section>
          ) : creatingProject ? (
            <CreateProjectPage
              onBack={() => navigate(projectHome)}
              onCreated={(id) => navigate(`/board/${id}`)}
            />
          ) : settingsMatch ? (
            <ProjectSettingsPage
              key={settingsMatch[1]}
              projectId={Number(settingsMatch[1])}
              currentUserId={user.id}
              home={{ path: projectHome, label: homeLabel }}
              onNavigate={navigate}
            />
          ) : projectId !== null
            && Number.isSafeInteger(projectId)
            && projectId > 0 ? (
            <KanbanBoard
              projectId={projectId}
              home={{ path: projectHome, label: homeLabel }}
              onNavigate={navigate}
            />
          ) : route.path === '/dashboard' && user.accountType === 'STUDENT' ? (
            <OverviewDashboard
              key={user.id}
              onCreateProject={() => navigate('/projects/new')}
              onProjects={() => navigate('/projects')}
              onOpenProject={(id) => navigate(`/board/${id}`)}
            />
          ) : route.path === '/projects' && user.accountType === 'STUDENT' ? (
            <Dashboard
              key={user.id}
              onCreateProject={() => navigate('/projects/new')}
              onOpenProject={(id) => navigate(`/board/${id}`)}
            />
          ) : route.path === home ? (
              <section>
                <h2>Přehled vyučujícího</h2>
                <p role="status">
                  Zatím nemáte přístup k žádnému projektu. Projekty, které vám
                  budou zpřístupněny, se zobrazí zde.
                </p>
              </section>
          ) : (
            <section>
              <h2>Stránka nebyla nalezena</h2>
              <a
                href={home}
                onClick={(event) => {
                  event.preventDefault()
                  navigate(home)
                }}
              >
                Přejít na můj přehled
              </a>
            </section>
          )}
        </>
      )
    }
  }

  const homePath =
    state.status === 'authenticated' ? homeFor(state.identity.user) : null

  const formLayout =
    state.status === 'anonymous' && route.path === '/register'
      ? ' app--register'
      : state.status === 'anonymous' && route.path === '/login'
        ? ' app--login'
        : ''

  return (
    <main
      className={`app ${
        state.status === 'authenticated' ? 'app--workspace' : 'app--auth'
      }${formLayout}`}
    >
      <h1>
        {homePath ? (
          <a
            className="app-home-link"
            href={homePath}
            onClick={(event) => {
              event.preventDefault()
              navigate(homePath)
            }}
          >
            StudentFlow
          </a>
        ) : 'StudentFlow'}
      </h1>
      {content}
    </main>
  )
}

export default App
