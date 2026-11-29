import { describe, expect, it } from 'vitest'
import type { DashboardData, DashboardProject, DashboardTask } from '../../../services/dashboard/dashboardApi'
import { calendarEvents, eventsByDate, monthCells, shiftMonth } from './calendarDates'
import { isDateKey } from '../../../utils/dates/dateKey'

const project: DashboardProject = { id: 1, name: 'Projekt', team: 'Tým', membersCount: 1, role: 'Člen', completed: 0, total: 3, openTasks: 3, overdueTasks: 1, milestone: '01. 01. 2027', dueDate: '2027-01-01', members: [] }
const task: DashboardTask = { id: 1, projectId: 1, name: 'Úkol', project: 'Projekt', deadline: '31. 12.', dueDate: '2026-12-31', priority: 'Střední', status: 'K řešení', overdue: false, completed: false }

describe('Kalendář termínů', () => {
  it('ověřuje celé datum včetně přestupných roků', () => {
    expect(isDateKey('2028-02-29')).toBe(true)
    for (const invalid of ['2027-02-29', '2026-04-31', '31. 12.', '2026-01-01T00:00:00Z', null, undefined]) expect(isDateKey(invalid)).toBe(false)
  })
  it('přepíná měsíce přes hranici roku oběma směry', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2027-01', -1)).toBe('2026-12')
  })
  it('vytváří týdny od pondělí a správně zahrne přestupný den', () => {
    const feb = monthCells('2028-02')
    expect(feb[0]).toBeNull()
    expect(feb[1]).toBe('2028-02-01')
    expect(feb.filter(Boolean)).toHaveLength(29)
    expect(feb).toContain('2028-02-29')
    expect(monthCells('2026-11')).toHaveLength(42)
  })
  it('zobrazuje otevřené úkoly i projekty v přesném roce a neodhaduje chybějící datum', () => {
    const data: DashboardData = { projects: [project, { ...project, id: 2, dueDate: null }], tasks: [task, { ...task, id: 2, completed: true }, { ...task, id: 3, dueDate: null }, { ...task, id: 4, dueDate: '2027-01-01' }] }
    const events = calendarEvents(data)
    expect(events.map(e => e.id)).toEqual(['task:1:1', 'project:1', 'task:1:4'])
    expect(events[0].overdue).toBe(false)
    expect(eventsByDate(events, 'all').get('2027-01-01')).toHaveLength(2)
    expect(eventsByDate(events, 'projects').get('2027-01-01')).toHaveLength(1)
    expect(eventsByDate(events, 'tasks').get('2027-01-01')).toHaveLength(1)
  })
  it('přebírá zpoždění ze serveru a projekt neoznačuje jako zpožděný úkol', () => {
    const events = calendarEvents({ projects: [project], tasks: [{ ...task, overdue: true }] })
    expect(events.map(e => e.overdue)).toEqual([true, false])
    expect(calendarEvents({ projects: [], tasks: [task] })[0].overdue).toBe(false)
    expect(calendarEvents({ projects: [], tasks: [] })).toEqual([])
  })
})
