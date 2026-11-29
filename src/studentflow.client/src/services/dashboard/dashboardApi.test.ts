import { afterEach, describe, expect, it, vi } from 'vitest'
import { getDashboard } from './dashboardApi'
import type { DashboardData } from './dashboardApi'

const data: DashboardData = {
  projects: [{
    id: 1,
    name: 'Testovací projekt',
    team: 'Testovací tým',
    membersCount: 1,
    role: 'Člen',
    completed: 0,
    total: 1,
    openTasks: 1,
    overdueTasks: 0,
    milestone: '29. 02. 2028',
    dueDate: '2028-02-29',
    members: [],
  }],
  tasks: [{
    id: 1,
    projectId: 1,
    name: 'Testovací úkol',
    project: 'Testovací projekt',
    deadline: '29. 02.',
    dueDate: '2028-02-29',
    priority: 'Střední',
    status: 'K řešení',
    overdue: false,
    completed: false,
  }],
}

/** Nahradí HTTP odpověď řízenými testovacími daty. */
function mockResponse(payload: unknown) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true,
    json: async () => payload,
  }))
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Validace termínů v API dashboardu', () => {
  it('přijímá platné datum včetně přestupného dne', async () => {
    mockResponse(data)
    await expect(getDashboard()).resolves.toEqual(data)
  })

  it('přijímá null u projektu i úkolu bez termínu', async () => {
    const payload = {
      projects: [{ ...data.projects[0], dueDate: null }],
      tasks: [{ ...data.tasks[0], dueDate: null }],
    }

    mockResponse(payload)
    await expect(getDashboard()).resolves.toEqual(payload)
  })

  it('odmítá odpověď bez povinného dueDate projektu', async () => {
    mockResponse(JSON.parse(JSON.stringify({
      ...data,
      projects: [{ ...data.projects[0], dueDate: undefined }],
    })))
    await expect(getDashboard()).rejects.toThrow('API vrátilo neočekávaná data dashboardu.')
  })

  it('odmítá odpověď bez povinného dueDate úkolu', async () => {
    mockResponse(JSON.parse(JSON.stringify({
      ...data,
      tasks: [{ ...data.tasks[0], dueDate: undefined }],
    })))
    await expect(getDashboard()).rejects.toThrow('API vrátilo neočekávaná data dashboardu.')
  })

  for (const invalid of [
    '2027-02-29',
    '2026-04-31',
    '0000-01-01',
    '2026-01-01T00:00:00Z',
    '31. 12.',
    '',
    123,
  ]) {
    it(`odmítá neplatný termín projektu: ${invalid}`, async () => {
      mockResponse({
        ...data,
        projects: [{ ...data.projects[0], dueDate: invalid }],
      })

      await expect(getDashboard()).rejects.toThrow()
    })

    it(`odmítá neplatný termín úkolu: ${invalid}`, async () => {
      mockResponse({
        ...data,
        tasks: [{ ...data.tasks[0], dueDate: invalid }],
      })

      await expect(getDashboard()).rejects.toThrow()
    })
  }
})
