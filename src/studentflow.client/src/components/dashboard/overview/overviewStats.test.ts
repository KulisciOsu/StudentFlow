import { describe, expect, it } from 'vitest'
import type { DashboardData, DashboardProject, DashboardTask } from '../../../services/dashboard/dashboardApi'
import { buildOverview, projectProgress, projectDeadlineKey, projectDeadlines, pragueToday, chartSegments } from './overviewStats'

const project: DashboardProject = { id: 1, name: 'Projekt', team: 'Tým', membersCount: 2, role: 'Člen', completed: 2, total: 5, openTasks: 2, overdueTasks: 1, milestone: '', members: [] }
const task: DashboardTask = { id: 1, projectId: 1, name: 'Úkol', project: 'Projekt', deadline: '31. 12.', priority: 'Střední', status: 'Probíhá', overdue: false, completed: false }

describe('Úvodní dashboard', () => {
  it('počítá postup všech úkolů projektu včetně prázdného projektu', () => {
    expect(projectProgress(project)).toBe(40)
    expect(projectProgress({ ...project, completed: 0, total: 0 })).toBe(0)
    expect(projectProgress({ ...project, completed: 8 })).toBe(100)
  })
  it('počítá pouze vlastní úkoly a dokončené neoznačuje jako zpožděné', () => {
    const data: DashboardData = { projects: [project], tasks: [task, { ...task, id: 2, overdue: true }, { ...task, id: 3, completed: true, overdue: true, status: 'Hotovo' }] }
    expect(buildOverview(data)).toMatchObject({ projects: 1, open: 2, done: 1, overdue: 1, groups: [{ label: 'Probíhá', done: false, count: 2 }, { label: 'Hotovo', done: true, count: 1 }] })
  })
  it('zachovává chronologické pořadí API přes přelom roku a omezuje seznam na šest', () => {
    const tasks = [{ ...task, id: 9, deadline: '', overdue: false }, { ...task, id: 2, deadline: '31. 12.' }, { ...task, id: 3, deadline: '01. 01.' }, { ...task, id: 4, overdue: true }, ...Array.from({ length: 8 }, (_, i) => ({ ...task, id: 10 + i }))]
    expect(buildOverview({ projects: [project], tasks }).deadlines.map(t => t.id)).toEqual([4, 2, 3, 10, 11, 12])
  })
  it('vrací nulové hodnoty a prázdné seznamy bez dat', () => {
    expect(buildOverview({ projects: [], tasks: [] })).toEqual({ projects: 0, open: 0, done: 0, overdue: 0, groups: [], deadlines: [] })
  })
})


describe('Rozšíření dashboardu V2', () => {
  it('řadí termíny projektů včetně přelomu roku a vynechá neplatné údaje', () => {
    expect(projectDeadlines([
      { ...project, id: 2, milestone: '01. 01. 2027' },
      { ...project, id: 3, milestone: '31. 12. 2026' },
      { ...project, id: 4, milestone: '31. 02. 2026' }, project,
    ]).map(item => item.project.id)).toEqual([3, 2])
    expect(projectDeadlineKey('29. 02. 2028')).toBe('2028-02-29')
    expect(projectDeadlineKey('29. 02. 2027')).toBeNull()
  })
  it('používá pražské datum i kolem půlnoci', () => {
    expect(pragueToday(new Date('2026-11-28T23:30:00Z'))).toBe('2026-11-29')
  })
  it('počítá délky a posuny oblouků grafu včetně prázdného stavu', () => {
    expect(chartSegments([{ count: 2 }, { count: 3 }, { count: 5 }])).toEqual([
      { length: 20, offset: 0 }, { length: 30, offset: 20 }, { length: 50, offset: 50 },
    ])
    expect(chartSegments([])).toEqual([])
  })
})
