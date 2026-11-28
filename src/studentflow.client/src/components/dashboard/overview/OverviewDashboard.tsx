import { useEffect, useState } from 'react'
import { getDashboard } from '../../../services/dashboard/dashboardApi'
import type { DashboardData } from '../../../services/dashboard/dashboardApi'
import { buildOverview, projectProgress, projectDeadlines, pragueToday, chartSegments } from './overviewStats'
import './OverviewDashboard.scss'
import { DashboardCalendar } from './DashboardCalendar'
import { formatCalendarDate } from './calendarDates'
import { isDateKey } from '../../../utils/dates/dateKey'

type MetricIcon = 'projects' | 'open' | 'done' | 'overdue'

/** Jednoduché dekorativní ikony bez další závislosti. */
function OverviewIcon({ kind }: { kind: MetricIcon }) {
  const paths: Record<MetricIcon, string> = {
    projects: 'M3 7V5a1 1 0 0 1 1-1h5l2 3h9a1 1 0 0 1 1 1v11H3V7Z',
    open: 'M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1',
    done: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM7 12l3 3 7-7',
    overdue: 'M12 8v5m0 3h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
  }
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[kind]} /></svg>
}

const openColors = ['#416da4', '#956019', '#8061ad', '#087d91', '#536579']
const doneColors = ['#26775c', '#52936c', '#376b79']

/** Barvy stavů zachovávají význam dokončených úkolů a legendu. */
function statusColors(groups: { done: boolean }[]) {
  let open = 0
  let done = 0
  return groups.map(group => group.done ? doneColors[done++ % doneColors.length] : openColors[open++ % openColors.length])
}

type OverviewProps = {
  onOpenProject: (id: number) => void
  onProjects: () => void
  onCreateProject: () => void
}

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: DashboardData }

/** Úvodní přehled studenta včetně kalendáře; do databáze nezapisuje. */
export function OverviewDashboard({ onOpenProject, onProjects, onCreateProject }: OverviewProps) {
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  const [revision, setRevision] = useState(0)
  const [deadlineView, setDeadlineView] = useState<'tasks' | 'projects'>('tasks')

  useEffect(() => {
    const controller = new AbortController()
    void getDashboard(controller.signal).then(data => {
      if (!controller.signal.aborted) setState({ status: 'ready', data })
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setState({ status: 'error', message: error instanceof Error ? error.message : 'Přehled se nepodařilo načíst.' })
    })
    return () => controller.abort()
  }, [revision])

  const stats = state.status === 'ready' ? buildOverview(state.data) : null

  const projectDates = state.status === 'ready' ? projectDeadlines(state.data.projects) : []
  const today = pragueToday()
  const segments = chartSegments(stats?.groups ?? [])
  const colors = statusColors(stats?.groups ?? [])

  return (
    <section className="overview" aria-labelledby="overview-title">
      <div className="overview__heading">
        <div>
          <h2 id="overview-title">Úvodní dashboard</h2>
          <p>Vaše projekty, úkoly a termíny na jednom místě.</p>
        </div>
        <button type="button" className="overview__primary" onClick={onCreateProject}>+ Založit projekt</button>
      </div>
      {state.status === 'loading' && <p role="status">Načítáme přehled…</p>}
      {state.status === 'error' && <div className="overview__panel" role="alert">
        <p>{state.message}</p>
        <button type="button" onClick={() => { setState({ status: 'loading' }); setRevision(value => value + 1) }}>Zkusit znovu</button>
      </div>}
      {state.status === 'ready' && stats && <>
        <dl className="overview__metrics" aria-label="Souhrn práce">
          {[
            { label: 'Moje projekty', value: stats.projects, tone: 'blue', icon: 'projects' as const },
            { label: 'Otevřené úkoly', value: stats.open, tone: 'amber', icon: 'open' as const },
            { label: 'Dokončené úkoly', value: stats.done, tone: 'green', icon: 'done' as const },
            { label: 'Úkoly po termínu', value: stats.overdue, tone: 'red', icon: 'overdue' as const },
          ].map(metric => <div className={`overview__metric overview__metric--${metric.tone}`} key={metric.label}>
            <dt>{metric.label}</dt><dd>{metric.value}</dd><span className="overview__metric-icon"><OverviewIcon kind={metric.icon} /></span>
          </div>)}
        </dl>
        <div className="overview__grid">
          <section className="overview__panel" aria-labelledby="overview-projects">
            <div className="overview__panel-heading">
              <h3 id="overview-projects">Postup projektů</h3>
              <button type="button" className="overview__link" onClick={onProjects}>Všechny projekty</button>
            </div>
            {state.data.projects.length === 0 ? <p>Zatím nemáte žádný projekt.</p> : <ul className="overview__list">
              {state.data.projects.map(project => <li key={project.id}>
                <div className="overview__line">
                  <button type="button" className="overview__link" onClick={() => onOpenProject(project.id)}>{project.name}</button>
                  <strong>{projectProgress(project)} %</strong>
                </div>
                <progress aria-label={`Postup projektu ${project.name}`} value={projectProgress(project)} max={100} />
                <small>{project.total === 0 ? 'Projekt zatím nemá úkoly.' : `${project.completed} z ${project.total} úkolů týmu hotovo`}</small>
              </li>)}
            </ul>}
          </section>
          <div className="overview__side">
            <section className="overview__panel" aria-labelledby="overview-status">
              <h3 id="overview-status">Moje úkoly podle stavu</h3>
              <div className="overview__chart-layout">
                <div className="overview__chart" aria-hidden="true">
                  <svg viewBox="0 0 120 120">
                    <circle cx="60" cy="60" r="47" fill="none" stroke="#e5eaf1" strokeWidth="13" />
                    {segments.map((segment, index) => <circle key={index} cx="60" cy="60" r="47" pathLength="100"
                      fill="none" stroke={colors[index]} strokeWidth="13" strokeDasharray={`${segment.length} ${100 - segment.length}`}
                      strokeDashoffset={-segment.offset} transform="rotate(-90 60 60)" />)}
                  </svg>
                  <div className="overview__chart-center"><strong>{stats.open + stats.done}</strong><span>úkolů celkem</span></div>
                </div>
                {stats.groups.length === 0 ? <p>Zatím nemáte žádné úkoly.</p> : <ul className="overview__legend" aria-label="Počty úkolů podle stavu">
                  {stats.groups.map((group, index) => <li key={`${group.done}:${group.label}`}>
                    <span className="overview__swatch" style={{ backgroundColor: colors[index] }} aria-hidden="true" />
                    <span>{group.label}{group.done ? ' (dokončeno)' : ''}</span><strong>{group.count}</strong>
                  </li>)}
                </ul>}
              </div>
              <div className="overview__chart-summary"><span>Otevřené <strong>{stats.open}</strong></span><span>Dokončené <strong>{stats.done}</strong></span></div>
            </section>
            <DashboardCalendar data={state.data} today={today} onOpenProject={onOpenProject} />
          </div>
          <section className="overview__panel overview__panel--wide" aria-labelledby="overview-deadlines">
            <div className="overview__panel-heading">
              <h3 id="overview-deadlines">Nejbližší termíny</h3>
              <div className="overview__tabs" role="group" aria-label="Typ termínů">
                <button type="button" aria-pressed={deadlineView === 'tasks'} onClick={() => setDeadlineView('tasks')}>Moje úkoly</button>
                <button type="button" aria-pressed={deadlineView === 'projects'} onClick={() => setDeadlineView('projects')}>Projekty</button>
              </div>
            </div>
            {deadlineView === 'tasks' ? <>
              <p className="overview__hint">Nejprve úkoly po termínu, poté nejbližší termíny. Zobrazeno nejvýše šest úkolů.</p>
              {stats.deadlines.length === 0 ? <div className="overview__empty"><OverviewIcon kind="done" /><p>Nemáte otevřené úkoly s termínem.</p></div> : <ul className="overview__list">
                {stats.deadlines.map(task => <li className="overview__deadline" key={`${task.projectId}:${task.id}`}>
                  <div><button type="button" className="overview__link" onClick={() => onOpenProject(task.projectId)}>{task.name}</button><small>{task.project} · {task.status}</small></div>
                  <span className={task.overdue ? 'overview__late' : ''}>{isDateKey(task.dueDate) ? formatCalendarDate(task.dueDate) : task.deadline}{task.overdue && ' · po termínu'}</span>
                </li>)}
              </ul>}
            </> : <>
              <p className="overview__hint">Termíny odevzdání projektů. Zobrazeno nejvýše šest projektů.</p>
              {projectDates.length === 0 ? <div className="overview__empty"><OverviewIcon kind="projects" /><p>Žádné projekty s uvedeným termínem.</p></div> : <ul className="overview__list">
                {projectDates.map(({ project, date }) => <li className="overview__deadline" key={project.id}>
                  <div><button type="button" className="overview__link" onClick={() => onOpenProject(project.id)}>{project.name}</button><small>{project.team}</small></div>
                  <span className={date < today ? 'overview__late' : ''}>{formatCalendarDate(date)}{date < today ? ' · termín uplynul' : date === today ? ' · dnes' : ''}</span>
                </li>)}
              </ul>}
            </>}
          </section>
        </div>
      </>}
    </section>
  )
}
