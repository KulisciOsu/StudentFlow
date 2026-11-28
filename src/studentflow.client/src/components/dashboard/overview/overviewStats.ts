import type { DashboardData, DashboardProject, DashboardTask } from '../../../services/dashboard/dashboardApi'
import { isDateKey } from '../../../utils/dates/dateKey'

/** Postup projektu vychází ze všech úkolů týmu, nikoli jen z úkolů uživatele. */
export function projectProgress(project: DashboardProject): number {
  return project.total > 0
    ? Math.max(0, Math.min(100, Math.round(project.completed / project.total * 100)))
    : 0
}

/** Souhrny a termíny počítáme z již autorizované odpovědi existujícího API. */
export function buildOverview(data: DashboardData) {
  const open = data.tasks.filter(task => !task.completed)
  const done = data.tasks.length - open.length
  const overdue = open.filter(task => task.overdue)
  const groups = new Map<string, { label: string; done: boolean; count: number }>()
  for (const task of data.tasks) {
    const label = task.status.trim() || 'Bez stavu'
    const key = `${task.completed}:${label}`
    const group = groups.get(key)
    if (group) group.count += 1
    else groups.set(key, { label, done: task.completed, count: 1 })
  }
  // API řadí otevřené úkoly podle skutečného data v PostgreSQL. Text DD. MM. nelze bezpečně řadit bez roku.
  const dated = open.filter(task => task.deadline.trim() !== '')
  const deadlines: DashboardTask[] = [
    ...dated.filter(task => task.overdue),
    ...dated.filter(task => !task.overdue),
  ].slice(0, 6)
  return {
    projects: data.projects.length,
    open: open.length,
    done,
    overdue: overdue.length,
    groups: [...groups.values()].sort((a, b) => Number(a.done) - Number(b.done) || a.label.localeCompare(b.label, 'cs')),
    deadlines,
  }
}

/** Převede český formát termínu projektu na řaditelný klíč, neplatná data ignoruje. */
export function projectDeadlineKey(value: string): string | null {
  const match = /^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})$/.exec(value.trim())
  if (!match) return null
  const [, day, month, year] = match
  const key = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
  return isDateKey(key) ? key : null
}

/** Termíny projektů obsahují celý rok, proto je lze bezpečně řadit. */
export function projectDeadlines(projects: DashboardProject[]) {
  return projects.flatMap(project => {
    const date = project.dueDate === undefined ? projectDeadlineKey(project.milestone) : isDateKey(project.dueDate) ? project.dueDate : null
    return date ? [{ project, date }] : []
  }).sort((a, b) => a.date.localeCompare(b.date) || a.project.id - b.project.id).slice(0, 6)
}

/** Dnešní kalendářní datum v časové zóně projektu StudentFlow. */
export function pragueToday(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Prague', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now)
  const get = (type: string) => parts.find(part => part.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

/** Oblouky grafu jsou vypočtené z počtů úkolů; prázdný graf nemá žádné segmenty. */
export function chartSegments(groups: { count: number }[]) {
  const total = groups.reduce((sum, group) => sum + group.count, 0)
  let offset = 0
  return total > 0 ? groups.map(group => {
    const length = group.count / total * 100
    const segment = { length, offset }
    offset += length
    return segment
  }) : []
}
