import { describe, expect, it } from 'vitest'
import type { DashboardData, DashboardProject, DashboardTask } from '../../../services/dashboard/dashboardApi'
import { buildOverview, projectProgress, projectDeadlines, pragueToday, chartSegments } from './overviewStats'

const project: DashboardProject = { id: 1, name: 'Projekt', team: 'Tým', membersCount: 2, role: 'Člen', completed: 2, total: 5, openTasks: 2, overdueTasks: 1, milestone: '', dueDate: null, members: [] }
const task: DashboardTask = { id: 1, projectId: 1, name: 'Úkol', project: 'Projekt', deadline: '31. 12.', dueDate: '2026-12-31', priority: 'Střední', status: 'Probíhá', overdue: false, completed: false }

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
    const tasks = [
      { ...task, id: 4, dueDate: '2026-12-30', overdue: true },
      { ...task, id: 2, deadline: '', dueDate: '2026-12-31' },
      { ...task, id: 3, deadline: '01. 01.', dueDate: '2027-01-01' },
      ...Array.from({ length: 8 }, (_, i) => ({ ...task, id: 10 + i, dueDate: '2027-01-02' })),
      { ...task, id: 9, dueDate: null },
    ]
    expect(buildOverview({ projects: [project], tasks }).deadlines.map(t => t.id)).toEqual([4, 2, 3, 10, 11, 12])
  })
  it('vrací nulové hodnoty a prázdné seznamy bez dat', () => {
    expect(buildOverview({ projects: [], tasks: [] })).toEqual({ projects: 0, open: 0, done: 0, overdue: 0, groups: [], deadlines: [] })
  })
})


describe('Termíny a graf přehledu', () => {
  it('řadí budoucí termíny včetně dneška a přelomu roku', () => {
    expect(projectDeadlines([
      { ...project, id: 2, dueDate: '2027-01-01' },
      { ...project, id: 3, dueDate: '2026-12-31' },
      { ...project, id: 4, dueDate: '2026-12-30' },
      { ...project, id: 5, dueDate: null, milestone: '01. 01. 2027' },
    ], '2026-12-31').map(item => item.project.id)).toEqual([3, 2])
  })
  it('staré projekty nevytlačí nadcházející termíny z prvních šesti', () => {
    const past = Array.from({ length: 10 }, (_, i) => ({ ...project, id: i + 1, dueDate: '2026-12-30' }))
    const upcoming = Array.from({ length: 8 }, (_, i) => ({ ...project, id: i + 20, dueDate: '2027-01-01' })).reverse()
    expect(projectDeadlines([...past, ...upcoming], '2026-12-31').map(item => item.project.id))
      .toEqual([20, 21, 22, 23, 24, 25])
    expect(projectDeadlines(past, '2026-12-31')).toEqual([])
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
