
import { afterEach, describe, expect, it, vi } from 'vitest'
import { csrfRequest } from '../http/csrfRequest'
import { createTask } from './createTaskApi'
import { updateTask } from './updateTaskApi'
import { deleteTask } from './deleteTaskApi'

vi.mock('../http/csrfRequest', () => ({
  csrfRequest: vi.fn(),
}))

const mockedRequest = vi.mocked(csrfRequest)

const createData = {
  title: 'Nový úkol',
  description: 'Popis úkolu',
  assigneeId: '123',
  columnId: 2,
  priority: null,
  dueDate: null,
} as const

const updateData = {
  title: 'Upravený úkol',
  description: null,
  assigneeId: '123',
  priority: 'high',
  dueDate: '2027-01-15',
} as const

afterEach(() => {
  vi.resetAllMocks()
})

describe('createTask', () => {
  it('odešle POST s CSRF a vrátí ID vytvořeného úkolu', async () => {
    mockedRequest.mockResolvedValue(
      new Response(JSON.stringify({ id: 42 }), { status: 201 }),
    )

    await expect(createTask(1, createData)).resolves.toBe(42)

    expect(mockedRequest).toHaveBeenCalledWith(
      'POST',
      '/api/projects/1/tasks',
      createData,
    )
  })

  it('odmítne neplatné ID v odpovědi', async () => {
    mockedRequest.mockResolvedValue(
      new Response(JSON.stringify({ id: 0 }), { status: 201 }),
    )

    await expect(createTask(1, createData)).rejects.toThrow(
      'Server vrátil neplatnou odpověď.',
    )
  })

  it('zobrazí chybu oprávnění při 403', async () => {
    mockedRequest.mockResolvedValue(new Response(null, { status: 403 }))

    await expect(createTask(1, createData)).rejects.toThrow(
      'Nemáte oprávnění vytvořit tento úkol.',
    )
  })
})

describe('updateTask', () => {
  it('odešle PUT bez columnId a přijme 204', async () => {
    mockedRequest.mockResolvedValue(new Response(null, { status: 204 }))

    await expect(updateTask(1, 42, updateData)).resolves.toBeUndefined()

    expect(mockedRequest).toHaveBeenCalledWith(
      'PUT',
      '/api/projects/1/tasks/42',
      updateData,
    )
    expect(updateData).not.toHaveProperty('columnId')
  })

  it('ohlásí neexistující úkol při 404', async () => {
    mockedRequest.mockResolvedValue(new Response(null, { status: 404 }))

    await expect(updateTask(1, 42, updateData)).rejects.toThrow(
      'Úkol již neexistuje.',
    )
  })

  it('ohlásí chybná data při 400', async () => {
    mockedRequest.mockResolvedValue(new Response(null, { status: 400 }))

    await expect(updateTask(1, 42, updateData)).rejects.toThrow(
      'Zkontrolujte zadané údaje úkolu.',
    )
  })
})

describe('deleteTask', () => {
  it('odešle DELETE s CSRF a přijme 204', async () => {
    mockedRequest.mockResolvedValue(new Response(null, { status: 204 }))

    await expect(deleteTask(1, 42)).resolves.toBeUndefined()

    expect(mockedRequest).toHaveBeenCalledWith(
      'DELETE',
      '/api/projects/1/tasks/42',
    )
  })

  it('ohlásí nedostatečná oprávnění při 403', async () => {
    mockedRequest.mockResolvedValue(new Response(null, { status: 403 }))

    await expect(deleteTask(1, 42)).rejects.toThrow(
      'Nemáte oprávnění smazat tento úkol.',
    )
  })

  it('ohlásí neexistující úkol při 404', async () => {
    mockedRequest.mockResolvedValue(new Response(null, { status: 404 }))

    await expect(deleteTask(1, 42)).rejects.toThrow(
      'Úkol již neexistuje.',
    )
  })
})
