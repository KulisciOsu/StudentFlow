import { isDateKey } from '../../../utils/dates/dateKey'
import type { DashboardData } from '../../../services/dashboard/dashboardApi'

export type CalendarFilter = 'all' | 'tasks' | 'projects'
export type CalendarEvent = {
  id: string
  date: string
  name: string
  context: string
  projectId: number
  kind: 'task' | 'project'
  overdue: boolean
}

/** Posune měsíc i přes hranici roku; interní výpočty probíhají v UTC. */
export function shiftMonth(month: string, delta: number): string {
  const date = new Date(`${month}-01T00:00:00Z`)
  date.setUTCMonth(date.getUTCMonth() + delta)
  return date.toISOString().slice(0, 7)
}

/** Vytvoří týdny od pondělí do neděle, prázdná políčka mají hodnotu null. */
export function monthCells(month: string): (string | null)[] {
  const start = new Date(`${month}-01T00:00:00Z`)
  const offset = (start.getUTCDay() + 6) % 7
  const end = new Date(start)
  end.setUTCMonth(end.getUTCMonth() + 1, 0)
  const days = end.getUTCDate()
  const size = Math.ceil((offset + days) / 7) * 7
  return Array.from({ length: size }, (_, i) => {
    const day = i - offset + 1
    return day >= 1 && day <= days ? `${month}-${String(day).padStart(2, '0')}` : null
  })
}

/** České datum a název měsíce nezávislé na časové zóně prohlížeče. */
export function formatCalendarDate(date: string): string {
  return new Intl.DateTimeFormat('cs-CZ', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`))
}
export function formatCalendarMonth(month: string): string {
  return new Intl.DateTimeFormat('cs-CZ', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`))
}

/** Kalendář zobrazuje pouze vlastní otevřené úkoly a termíny dostupných projektů. Rok nikdy neodhadujeme. */
export function calendarEvents(data: DashboardData, today: string): CalendarEvent[] {
  const events: CalendarEvent[] = []
  for (const task of data.tasks) {
    if (task.completed || !isDateKey(task.dueDate)) continue
    events.push({ id: `task:${task.projectId}:${task.id}`, date: task.dueDate, name: task.name,
      context: `${task.project} · ${task.status}`, projectId: task.projectId, kind: 'task', overdue: task.dueDate < today })
  }
  for (const project of data.projects) {
    if (!isDateKey(project.dueDate)) continue
    // U projektu neznáme skutečný stav odevzdání, proto uplynulý termín neoznačujeme jako zpoždění.
    events.push({ id: `project:${project.id}`, date: project.dueDate, name: project.name,
      context: project.team, projectId: project.id, kind: 'project', overdue: false })
  }
  return events.sort((a, b) => a.date.localeCompare(b.date) || Number(b.overdue) - Number(a.overdue) || a.name.localeCompare(b.name, 'cs') || a.id.localeCompare(b.id))
}

/** Seskládá filtrované události podle celého data, včetně více termínů v jednom dni. */
export function eventsByDate(events: CalendarEvent[], filter: CalendarFilter): Map<string, CalendarEvent[]> {
  const grouped = new Map<string, CalendarEvent[]>()
  for (const event of events) {
    if (filter !== 'all' && event.kind !== (filter === 'tasks' ? 'task' : 'project')) continue
    const day = grouped.get(event.date) ?? []
    day.push(event)
    grouped.set(event.date, day)
  }
  return grouped
}
