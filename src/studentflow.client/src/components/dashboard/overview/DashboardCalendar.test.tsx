// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DashboardData } from '../../../services/dashboard/dashboardApi'
import { DashboardCalendar } from './DashboardCalendar'

const data: DashboardData = {
  projects: [{ id: 7, name: 'Projekt A', team: 'Tým A', membersCount: 1, role: 'Člen', completed: 0, total: 1, openTasks: 1, overdueTasks: 0, milestone: '01. 01. 2027', dueDate: '2027-01-01', members: [] }],
  tasks: [{ id: 2, projectId: 7, name: 'Úkol A', project: 'Projekt A', deadline: '01. 01.', dueDate: '2027-01-01', priority: 'Střední', status: 'K řešení', overdue: false, completed: false }],
}
afterEach(cleanup)

describe('Komponenta kalendáře', () => {
  it('přepne rok, vybere den, filtruje a otevře nástěnku projektu', () => {
    const open = vi.fn()
    render(<DashboardCalendar data={data} today="2026-12-31" onOpenProject={open} />)
    expect(screen.getByRole('button', { name: /31\. prosince 2026/ }).getAttribute('aria-current')).toBe('date')
    fireEvent.click(screen.getByRole('button', { name: 'Následující měsíc' }))
    fireEvent.click(screen.getByRole('button', { name: /1\. ledna 2027, počet termínů: 2/ }))
    expect(screen.getByRole('button', { name: 'Úkol A' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Projekt A' })).toBeTruthy()
    const filters = screen.getByRole('group', { name: 'Filtr kalendáře' })
    fireEvent.click(within(filters).getByRole('button', { name: 'Projekty' }))
    expect(screen.queryByRole('button', { name: 'Úkol A' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Projekt A' }))
    expect(open).toHaveBeenCalledWith(7)
    fireEvent.click(screen.getByRole('button', { name: 'Dnes' }))
    expect(screen.getByRole('button', { name: /31\. prosince 2026/ }).getAttribute('aria-pressed')).toBe('true')
  })
})
